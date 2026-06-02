"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { Upload, BookOpen, MessageSquare, Send, Lock, LogOut } from "lucide-react";

export default function Home() {
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [selectedText, setSelectedText] = useState("");
  const [userNote, setUserNote] = useState("");
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // 1. 初始化时检查本地缓存是否有账密
  useEffect(() => {
    const savedAuth = localStorage.getItem("paper_reader_auth");
    if (savedAuth) {
      setCredentials(JSON.parse(savedAuth));
      setIsLoggedIn(true);
    }
  }, []);

  // 2. 登录状态变化时，拉取文档列表
  useEffect(() => {
    if (isLoggedIn) {
      fetchDocuments();
    }
  }, [isLoggedIn]);

  const getAuthHeaders = () => ({
    Authorization: "Basic " + btoa(`${credentials.username}:${credentials.password}`),
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // 通过获取列表接口来验证账号密码是否正确
      const headers = { Authorization: "Basic " + btoa(`${credentials.username}:${credentials.password}`) };
      await axios.get(`${apiBase}/api/documents/`, { headers });
      
      localStorage.setItem("paper_reader_auth", JSON.stringify(credentials));
      setIsLoggedIn(true);
    } catch (error: any) {
      if (error.response?.status === 401) {
        alert("账号或密码错误！请检查启动时的环境变量配置。");
      } else {
        alert("无法连接到后端服务器，请检查后端是否已经正常启动。");
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("paper_reader_auth");
    setCredentials({ username: "", password: "" });
    setIsLoggedIn(false);
    setDocuments([]);
    setSelectedDoc(null);
  };

  const fetchDocuments = async () => {
    try {
      const res = await axios.get(`${apiBase}/api/documents/`, { headers: getAuthHeaders() });
      setDocuments(res.data);
    } catch (error: any) {
      console.error("Failed to fetch documents", error);
      if (error.response?.status === 401) {
        handleLogout(); // 如果 token 失效或账密变动，自动退出
      }
    }
  };

  const handleUpload = async () => {
    if (!file) {
      alert("请先选择一个 PDF 文件");
      return;
    }
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      await axios.post(`${apiBase}/api/documents/upload`, formData, {
        headers: {
          ...getAuthHeaders(),
          "Content-Type": "multipart/form-data",
        },
      });
      setFile(null);
      // 清空文件选择框
      const fileInput = document.getElementById("file-upload") as HTMLInputElement;
      if (fileInput) fileInput.value = "";
      alert("上传成功！");
      fetchDocuments();
    } catch (error: any) {
      alert("上传失败: " + (error.response?.data?.detail || error.message));
    } finally {
      setIsUploading(false);
    }
  };

  const loadDocument = async (doc: any) => {
    setSelectedDoc(doc);
    try {
      const res = await axios.get(`${apiBase}/api/chat/notes/${doc.id}`, { headers: getAuthHeaders() });
      setChatHistory(res.data);
    } catch (error) {
      console.error("Failed to load notes", error);
    }
  };

  const handleTranslate = async () => {
    if (!selectedText) return;
    setIsTranslating(true);
    try {
      const res = await axios.post(
        `${apiBase}/api/chat/translate`,
        { text: selectedText },
        { headers: getAuthHeaders() }
      );
      alert("DeepSeek 翻译结果: \n\n" + res.data.translation);
    } catch (error: any) {
      alert("翻译失败: " + (error.response?.data?.detail || error.message));
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSendNote = async () => {
    if (!selectedText || !userNote) return;
    try {
      const res = await axios.post(
        `${apiBase}/api/chat/note`,
        {
          document_id: selectedDoc.id,
          page_number: 1,
          block_id: "block_mock_1",
          block_text: selectedText,
          user_note: userNote,
        },
        { headers: getAuthHeaders() }
      );
      setChatHistory([...chatHistory, res.data]);
      setUserNote("");
    } catch (error: any) {
      alert("发送请求失败: " + (error.response?.data?.detail || error.message));
    }
  };

  // --- 登录界面 ---
  if (!isLoggedIn) {
    return (
      <div className="flex h-screen w-full bg-slate-100 items-center justify-center">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-2xl shadow-xl w-[400px]">
          <div className="flex justify-center mb-6">
            <div className="bg-blue-100 p-4 rounded-full">
              <Lock className="text-blue-600 w-8 h-8" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-center text-slate-800 mb-6">AI Paper Reader</h2>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
            <input
              type="text"
              className="w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              value={credentials.username}
              onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              className="w-full border rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              value={credentials.password}
              onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
              required
            />
          </div>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white font-semibold rounded-lg py-2.5 hover:bg-blue-700 transition-colors shadow-md"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  // --- 主界面 ---
  return (
    <div className="flex h-screen w-full bg-slate-50 text-slate-900">
      {/* 左侧文档列表 */}
      <div className="w-1/4 min-w-[250px] border-r bg-white p-4 flex flex-col shadow-sm z-10">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="text-blue-600" /> Paper Library
          </h1>
          <button onClick={handleLogout} className="text-slate-400 hover:text-red-500 transition-colors" title="Logout">
            <LogOut size={18} />
          </button>
        </div>

        <div className="mb-6 p-4 border rounded-xl bg-slate-50">
          <h2 className="text-sm font-semibold mb-2">Upload New PDF</h2>
          <input
            type="file"
            id="file-upload"
            accept=".pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer mb-2"
          />
          <button
            onClick={handleUpload}
            disabled={!file || isUploading}
            className="w-full bg-blue-600 text-white rounded-lg py-2 flex justify-center items-center gap-2 hover:bg-blue-700 disabled:bg-blue-300 transition-colors shadow-sm"
          >
            <Upload size={16} /> {isUploading ? "Uploading..." : "Upload"}
          </button>
        </div>

        <h2 className="text-sm font-semibold mb-2 uppercase tracking-wider text-slate-500">My Documents</h2>
        <div className="flex-1 overflow-y-auto space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => loadDocument(doc)}
              className={`p-3 border rounded-xl cursor-pointer transition-all ${
                selectedDoc?.id === doc.id ? "bg-blue-50 border-blue-200" : "hover:bg-slate-50"
              }`}
            >
              <h3 className="font-medium truncate" title={doc.title}>{doc.title}</h3>
              <p className="text-xs text-slate-500">{new Date(doc.upload_date).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 中间阅读区 */}
      <div className="flex-1 flex flex-col relative bg-slate-200">
        {selectedDoc ? (
          <>
            <div className="h-14 bg-white border-b px-4 flex items-center justify-between shadow-sm z-10">
              <h2 className="font-semibold text-lg">{selectedDoc.title}</h2>
            </div>
            <div className="flex-1 p-8 overflow-y-auto flex justify-center items-start">
              <div className="bg-white shadow-lg p-10 w-full max-w-3xl min-h-[800px] border relative">
                <h3 className="text-center text-slate-400 mb-8 font-mono">PDF Viewer Area</h3>
                
                {/* Mock selectable text for demonstration */}
                <div 
                  className="p-4 border-2 border-dashed border-blue-200 hover:border-blue-400 cursor-text bg-blue-50/50 rounded-lg transition-colors"
                  onMouseUp={() => {
                    const text = window.getSelection()?.toString() || "";
                    if(text) setSelectedText(text);
                  }}
                >
                  <p className="mb-4">
                    In this paper, we introduce a novel architecture based on deep learning...
                    (Select this text to simulate block extraction)
                  </p>
                  <p>
                    Large Language Models (LLMs) have demonstrated emergent abilities...
                    (Select this text to interact with the sidebar)
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex justify-center items-center text-slate-400 flex-col gap-4">
            <BookOpen size={48} className="text-slate-300" />
            <p>Select a document from the library to start reading</p>
          </div>
        )}
      </div>

      {/* 右侧边栏 AI 交互区 */}
      <div className="w-[350px] bg-white border-l flex flex-col shadow-xl z-20">
        <div className="h-14 border-b flex items-center px-4 bg-slate-50">
          <MessageSquare className="mr-2 text-blue-600" size={18} />
          <h2 className="font-semibold text-slate-700">DeepSeek Assistant</h2>
        </div>

        <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-4">
          {selectedText ? (
            <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl shadow-sm">
              <p className="text-xs font-semibold text-amber-800 mb-1 uppercase tracking-wider">Selected Block</p>
              <p className="text-sm italic text-slate-700 line-clamp-3">"{selectedText}"</p>
              <button 
                onClick={handleTranslate}
                disabled={isTranslating}
                className="mt-2 text-xs bg-amber-200 hover:bg-amber-300 text-amber-900 py-1.5 px-3 rounded-full transition-colors font-medium disabled:opacity-50"
              >
                {isTranslating ? "Translating..." : "Translate Block"}
              </button>
            </div>
          ) : (
            <div className="text-center text-sm text-slate-400 my-4">
              Select text in the document to translate or chat.
            </div>
          )}

          <div className="flex-1">
            {chatHistory.map((note, idx) => (
              <div key={idx} className="mb-4 bg-slate-50 border rounded-xl p-3 shadow-sm">
                <div className="mb-2">
                  <span className="text-xs font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded mr-2">Block</span>
                  <span className="text-xs text-slate-600 italic line-clamp-1">{note.block_text}</span>
                </div>
                <div className="mb-2 bg-blue-50 p-2 rounded-lg text-sm text-blue-900 border border-blue-100">
                  <span className="font-bold block text-xs mb-1">My Note</span>
                  {note.content}
                </div>
                <div className="bg-white p-2 rounded-lg text-sm text-slate-800 border">
                  <span className="font-bold text-xs text-purple-600 mb-1 flex items-center gap-1">
                     DeepSeek AI
                  </span>
                  {note.ai_response}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t bg-slate-50">
          <textarea
            className="w-full border rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none shadow-inner"
            rows={3}
            placeholder="Write your thoughts here..."
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            disabled={!selectedText}
          ></textarea>
          <button
            onClick={handleSendNote}
            disabled={!selectedText || !userNote}
            className="mt-2 w-full bg-slate-900 text-white rounded-xl py-2.5 flex justify-center items-center gap-2 hover:bg-slate-800 disabled:bg-slate-300 transition-colors shadow-md"
          >
            <Send size={16} /> Send to AI
          </button>
        </div>
      </div>
    </div>
  );
}
