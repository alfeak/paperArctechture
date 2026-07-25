"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { Upload, BookOpen, MessageSquare, Send, Lock, LogOut, Link2 } from "lucide-react";
import dynamic from "next/dynamic";

const MarkdownReader = dynamic(() => import("./components/MarkdownReader"), {
  ssr: false,
  loading: () => <div className="p-20 text-slate-400 text-center font-medium">Loading document reader...</div>,
});

export default function Home() {
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [importUrl, setImportUrl] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [userNote, setUserNote] = useState("");
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  useEffect(() => {
    const savedAuth = localStorage.getItem("paper_reader_auth");
    if (savedAuth) {
      setCredentials(JSON.parse(savedAuth));
      setIsLoggedIn(true);
    }
  }, []);

  useEffect(() => {
    if (isLoggedIn) {
      fetchDocuments();
    }
  }, [isLoggedIn]);

  // Status Polling Effect
  useEffect(() => {
    let interval: any = null;
    if (selectedDoc && selectedDoc.parse_status === "parsing") {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(`${apiBase}/api/documents/${selectedDoc.id}`, { headers: getAuthHeaders() });
          if (res.data.parse_status !== "parsing") {
            // Update active document state
            setSelectedDoc(res.data);
            // Also refresh sidebar lists
            setDocuments((prev) =>
              prev.map((d) => (d.id === selectedDoc.id ? res.data : d))
            );
          }
        } catch (error) {
          console.error("Error polling document status", error);
        }
      }, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [selectedDoc?.id, selectedDoc?.parse_status]);

  const getAuthHeaders = () => ({
    Authorization: "Basic " + btoa(`${credentials.username}:${credentials.password}`),
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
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
        handleLogout();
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
      const res = await axios.post(`${apiBase}/api/documents/upload`, formData, {
        headers: {
          ...getAuthHeaders(),
          "Content-Type": "multipart/form-data",
        },
      });
      setFile(null);
      const fileInput = document.getElementById("file-upload") as HTMLInputElement;
      if (fileInput) fileInput.value = "";
      alert("上传成功！可在列表点击后开始解析。");
      fetchDocuments();
      // Auto select the uploaded doc
      loadDocument(res.data);
    } catch (error: any) {
      alert("上传失败: " + (error.response?.data?.detail || error.message));
    } finally {
      setIsUploading(false);
    }
  };

  const handleImportLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim()) return;
    setIsImporting(true);

    try {
      const res = await axios.post(
        `${apiBase}/api/documents/import-link`,
        { url: importUrl.trim() },
        { headers: getAuthHeaders() }
      );
      setImportUrl("");
      alert("链接导入成功！可在列表点击后开始解析。");
      fetchDocuments();
      // Auto select the imported doc
      loadDocument(res.data);
    } catch (error: any) {
      alert("导入失败: " + (error.response?.data?.detail || error.message));
    } finally {
      setIsImporting(false);
    }
  };

  const handleStartParse = async (docId: number) => {
    try {
      await axios.post(`${apiBase}/api/documents/${docId}/parse`, {}, { headers: getAuthHeaders() });
      
      // Update selected doc status to parsing locally
      setSelectedDoc((prev: any) => prev ? { ...prev, parse_status: "parsing", parse_error: null } : null);
      
      // Update sidebar state
      setDocuments((prev) =>
        prev.map((d) => (d.id === docId ? { ...d, parse_status: "parsing", parse_error: null } : d))
      );
    } catch (error: any) {
      alert("启动解析失败: " + (error.response?.data?.detail || error.message));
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
          page_number: 1, // Markdown doesn't have page numbers
          block_id: "user_selection",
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

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      setSelectedText(selection.toString().trim());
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
    <div className="flex h-screen w-full bg-slate-50 text-slate-900 overflow-hidden">
      {/* 左侧文档列表 */}
      <div className="w-1/4 min-w-[280px] max-w-[340px] border-r bg-white p-4 flex flex-col shadow-sm z-10">
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-lg font-black flex items-center gap-2 text-slate-800">
            <BookOpen className="text-blue-600 w-5 h-5" /> Paper Library
          </h1>
          <button onClick={handleLogout} className="text-slate-400 hover:text-red-500 transition-colors" title="Logout">
            <LogOut size={16} />
          </button>
        </div>

        {/* 资源导入区块 */}
        <div className="mb-5 p-4 border rounded-xl bg-slate-50 space-y-4">
          {/* 本地上传 */}
          <div>
            <h2 className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Upload Local PDF</h2>
            <input
              type="file"
              id="file-upload"
              accept=".pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-full file:border-0 file:text-[11px] file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer mb-2"
            />
            <button
              onClick={handleUpload}
              disabled={!file || isUploading}
              className="w-full bg-blue-600 text-white text-xs font-semibold rounded-lg py-2 flex justify-center items-center gap-1.5 hover:bg-blue-700 disabled:bg-blue-300 transition-all shadow-sm"
            >
              <Upload size={12} /> {isUploading ? "Uploading..." : "Upload File"}
            </button>
          </div>
          
          {/* 链接导入 */}
          <div className="border-t border-slate-200/60 pt-3">
            <h2 className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Import arXiv / URL</h2>
            <form onSubmit={handleImportLink} className="space-y-2">
              <div className="relative">
                <input
                  type="url"
                  placeholder="https://arxiv.org/abs/..."
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg pl-7 pr-2.5 py-1.5 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
                <Link2 className="absolute left-2.5 top-2 text-slate-400 w-3.5 h-3.5" />
              </div>
              <button
                type="submit"
                disabled={isImporting || !importUrl.trim()}
                className="w-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg py-2 transition-all shadow-sm disabled:bg-slate-300"
              >
                {isImporting ? "Importing..." : "Import Link"}
              </button>
            </form>
          </div>
        </div>

        {/* 文档库列表 */}
        <h2 className="text-xs font-bold mb-2 uppercase tracking-wider text-slate-400">My Documents</h2>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {documents.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-6 border border-dashed rounded-xl">
              No papers found
            </div>
          ) : (
            documents.map((doc) => (
              <div
                key={doc.id}
                onClick={() => loadDocument(doc)}
                className={`p-3 border rounded-xl cursor-pointer transition-all duration-150 ${
                  selectedDoc?.id === doc.id ? "bg-blue-50/70 border-blue-200 shadow-sm" : "hover:bg-slate-50"
                }`}
              >
                <h3 className="font-semibold text-slate-800 text-xs truncate" title={doc.title}>{doc.title}</h3>
                <div className="flex justify-between items-center mt-2">
                  <p className="text-[10px] text-slate-400">{new Date(doc.upload_date).toLocaleDateString()}</p>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                    doc.parse_status === "parsed" ? "bg-green-100 text-green-700" :
                    doc.parse_status === "parsing" ? "bg-blue-100 text-blue-700 animate-pulse" :
                    doc.parse_status === "failed" ? "bg-red-100 text-red-700" :
                    "bg-slate-100 text-slate-600"
                  }`}>
                    {doc.parse_status === "parsed" ? "已解析" :
                     doc.parse_status === "parsing" ? "解析中" :
                     doc.parse_status === "failed" ? "解析失败" : "未解析"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 中间阅读区 */}
      <div className="flex-1 flex flex-col bg-slate-100 min-w-0 relative">
        {selectedDoc ? (
          <>
            {/* 未解析状态 */}
            {selectedDoc.parse_status === "not_parsed" && (
              <div className="flex-1 flex flex-col justify-center items-center p-8 text-center bg-slate-50">
                <div className="bg-white p-8 rounded-2xl border shadow-md max-w-md w-full flex flex-col items-center">
                  <div className="bg-amber-100 p-4 rounded-full mb-4">
                    <BookOpen className="text-amber-600 w-8 h-8" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-800 mb-2 truncate max-w-full" title={selectedDoc.title}>
                    {selectedDoc.title}
                  </h2>
                  <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                    该文档尚未经过智能解析，无法直接阅读。请点击下方按钮，使用 MinerU / MagicPDF API 进行超高精度排版与公式解析。
                  </p>
                  <button
                    onClick={() => handleStartParse(selectedDoc.id)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-6 rounded-xl transition-all shadow-md flex justify-center items-center gap-2"
                  >
                    开始解析 (MinerU)
                  </button>
                </div>
              </div>
            )}

            {/* 解析中状态 */}
            {selectedDoc.parse_status === "parsing" && (
              <div className="flex-1 flex flex-col justify-center items-center p-8 text-center bg-slate-50">
                <div className="bg-white p-8 rounded-2xl border shadow-md max-w-md w-full flex flex-col items-center">
                  <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-6"></div>
                  <h2 className="text-lg font-bold text-slate-800 mb-2">正在解析文档...</h2>
                  <p className="text-sm text-slate-500 leading-relaxed">
                    MinerU 正在云端对您的论文进行多模态公式和版面解析。
                  </p>
                  <p className="text-[11px] text-slate-400 mt-3 bg-slate-50 border px-3 py-1.5 rounded-lg w-full">
                    系统已开启自动轮询，通常需要 15 - 60 秒。
                  </p>
                </div>
              </div>
            )}

            {/* 解析失败状态 */}
            {selectedDoc.parse_status === "failed" && (
              <div className="flex-1 flex flex-col justify-center items-center p-8 text-center bg-slate-50">
                <div className="bg-white p-8 rounded-2xl border shadow-md max-w-md w-full flex flex-col items-center">
                  <div className="bg-red-100 p-4 rounded-full mb-4">
                    <span className="text-red-600 text-2xl font-black">!</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-800 mb-2">文档解析失败</h2>
                  <p className="text-xs text-slate-500 mb-4">MinerU 解析过程中遇到异常：</p>
                  <div className="text-xs text-red-500 bg-red-50 border border-red-100 rounded-xl p-3.5 w-full text-left leading-relaxed max-h-36 overflow-y-auto font-mono mb-6 break-words shadow-inner">
                    {selectedDoc.parse_error || "未返回错误原因。"}
                  </div>
                  <button
                    onClick={() => handleStartParse(selectedDoc.id)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-6 rounded-xl transition-all shadow-md"
                  >
                    重新尝试解析
                  </button>
                </div>
              </div>
            )}

            {/* 解析成功 - 阅读 Markdown 状态 */}
            {selectedDoc.parse_status === "parsed" && (
              <>
                <div className="h-14 bg-white border-b px-6 flex items-center justify-between shadow-sm z-10 shrink-0">
                  <h2 className="font-bold text-slate-800 text-base truncate max-w-[70%]" title={selectedDoc.title}>
                    {selectedDoc.title}
                  </h2>
                  <span className="bg-green-50 text-green-700 text-[11px] px-2.5 py-1 rounded-full font-bold border border-green-200">
                    已解析 (Markdown)
                  </span>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-100 select-text">
                  <MarkdownReader
                    content={selectedDoc.markdown_content || ""}
                    onMouseUp={handleTextSelection}
                  />
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex-1 flex justify-center items-center text-slate-400 flex-col gap-4 bg-slate-50">
            <BookOpen size={48} className="text-slate-300 animate-bounce" />
            <p className="font-medium text-sm">Select a document from the library to start reading</p>
          </div>
        )}
      </div>

      {/* 右侧边栏 AI 交互区 */}
      <div className="w-[350px] min-w-[300px] bg-white border-l flex flex-col shadow-xl z-20 shrink-0">
        <div className="h-14 border-b flex items-center px-4 bg-slate-50 shrink-0">
          <MessageSquare className="mr-2 text-blue-600" size={18} />
          <h2 className="font-bold text-slate-700 text-sm">DeepSeek Assistant</h2>
        </div>

        <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-4">
          {selectedText ? (
            <div className="bg-amber-50 border border-amber-100 p-3.5 rounded-xl shadow-sm">
              <div className="flex justify-between items-center mb-1">
                <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Selected Block</p>
                <button 
                  onClick={() => setSelectedText("")}
                  className="text-[11px] text-amber-600 hover:text-amber-800 font-semibold"
                >
                  Clear
                </button>
              </div>
              <p className="text-xs italic text-slate-700 line-clamp-3 leading-relaxed">"{selectedText}"</p>
              <button 
                onClick={handleTranslate}
                disabled={isTranslating}
                className="mt-3 w-full text-xs bg-amber-200 hover:bg-amber-300 text-amber-900 py-1.5 px-3 rounded-lg transition-colors font-bold disabled:opacity-50"
              >
                {isTranslating ? "Translating..." : "Translate Block"}
              </button>
            </div>
          ) : (
            <div className="text-center text-xs text-slate-400 my-4 bg-slate-50 p-4 rounded-xl border border-dashed border-slate-200 leading-relaxed">
              Select any text in the reading panel to translate or chat about it.
            </div>
          )}

          <div className="flex-1 space-y-4">
            {chatHistory.length === 0 ? (
              <div className="text-center text-xs text-slate-350 py-12">
                No notes or chat history
              </div>
            ) : (
              chatHistory.map((note, idx) => (
                <div key={idx} className="bg-slate-50 border rounded-xl p-3 shadow-sm">
                  <div className="mb-2">
                    <span className="text-[9px] font-bold text-slate-500 bg-slate-200/80 px-2 py-0.5 rounded italic">Parsed Text</span>
                    <span className="text-xs text-slate-600 italic line-clamp-1 block mt-1 border-l-2 pl-2 border-slate-300">{note.block_text}</span>
                  </div>
                  <div className="mb-2 bg-blue-50 p-2.5 rounded-lg text-xs text-blue-900 border border-blue-100 shadow-inner">
                    <span className="font-bold block text-[10px] mb-1 text-blue-700">My Note</span>
                    {note.content}
                  </div>
                  <div className="bg-white p-2.5 rounded-lg text-xs text-slate-800 border shadow-sm">
                    <span className="font-bold text-[10px] text-purple-600 mb-1 block">
                       DeepSeek AI
                    </span>
                    <div className="whitespace-pre-wrap leading-relaxed">{note.ai_response}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-4 border-t bg-slate-50 shrink-0">
          <textarea
            className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none shadow-inner bg-white leading-relaxed"
            rows={3}
            placeholder={selectedText ? "Write your thoughts here..." : "Select text first..."}
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            disabled={!selectedText}
          ></textarea>
          <button
            onClick={handleSendNote}
            disabled={!selectedText || !userNote}
            className="mt-2 w-full bg-slate-900 text-white rounded-xl py-2.5 flex justify-center items-center gap-1.5 hover:bg-slate-800 disabled:bg-slate-300 transition-colors shadow-md text-xs font-semibold"
          >
            <Send size={12} /> Send to AI
          </button>
        </div>
      </div>
    </div>
  );
}
