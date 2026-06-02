"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { Upload, BookOpen, MessageSquare, Send } from "lucide-react";

export default function Home() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [selectedText, setSelectedText] = useState("");
  const [userNote, setUserNote] = useState("");
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // Using a mock auth for demonstration during dev, Docker will handle it via proxy/env
  const authHeaders = {
    Authorization: "Basic " + btoa("admin:admin"), // Default fallback
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const res = await axios.get(`${apiBase}/api/documents/`, {
        headers: authHeaders,
      });
      setDocuments(res.data);
    } catch (error) {
      console.error("Failed to fetch documents", error);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);

    try {
      await axios.post(`${apiBase}/api/documents/upload`, formData, {
        headers: {
          ...authHeaders,
          "Content-Type": "multipart/form-data",
        },
      });
      setFile(null);
      fetchDocuments();
    } catch (error) {
      console.error("Upload failed", error);
    }
  };

  const loadDocument = async (doc: any) => {
    setSelectedDoc(doc);
    try {
      const res = await axios.get(`${apiBase}/api/chat/notes/${doc.id}`, {
        headers: authHeaders,
      });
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
        { headers: authHeaders }
      );
      alert("Translation: \n" + res.data.translation);
    } catch (error) {
      console.error("Translation error", error);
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
          page_number: 1, // Mock page
          block_id: "block_mock_1", // Mock block ID
          block_text: selectedText,
          user_note: userNote,
        },
        { headers: authHeaders }
      );
      setChatHistory([...chatHistory, res.data]);
      setUserNote("");
    } catch (error) {
      console.error("Chat error", error);
    }
  };

  return (
    <div className="flex h-screen w-full bg-slate-50 text-slate-900">
      {/* Left Panel: Document List */}
      <div className="w-1/4 min-w-[250px] border-r bg-white p-4 flex flex-col shadow-sm z-10">
        <h1 className="text-xl font-bold mb-6 flex items-center gap-2">
          <BookOpen className="text-blue-600" /> Paper Library
        </h1>

        <div className="mb-6 p-4 border rounded-xl bg-slate-50">
          <h2 className="text-sm font-semibold mb-2">Upload New PDF</h2>
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer mb-2"
          />
          <button
            onClick={handleUpload}
            disabled={!file}
            className="w-full bg-blue-600 text-white rounded-lg py-2 flex justify-center items-center gap-2 disabled:bg-blue-300 transition-colors"
          >
            <Upload size={16} /> Upload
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

      {/* Middle Panel: PDF Reader Placeholder */}
      <div className="flex-1 flex flex-col relative bg-slate-200">
        {selectedDoc ? (
          <>
            <div className="h-14 bg-white border-b px-4 flex items-center justify-between shadow-sm z-10">
              <h2 className="font-semibold text-lg">{selectedDoc.title}</h2>
            </div>
            <div className="flex-1 p-8 overflow-y-auto flex justify-center items-start">
              <div className="bg-white shadow-lg p-10 w-full max-w-3xl min-h-[800px] border relative">
                {/* PDF rendering will go here */}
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

      {/* Right Panel: Sidebar (Translate & Chat) */}
      <div className="w-[350px] bg-white border-l flex flex-col shadow-xl z-20">
        <div className="h-14 border-b flex items-center px-4 bg-slate-50">
          <MessageSquare className="mr-2 text-blue-600" size={18} />
          <h2 className="font-semibold text-slate-700">AI Assistant</h2>
        </div>

        <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-4">
          {selectedText ? (
            <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl shadow-sm">
              <p className="text-xs font-semibold text-amber-800 mb-1 uppercase tracking-wider">Selected Block</p>
              <p className="text-sm italic text-slate-700 line-clamp-3">"{selectedText}"</p>
              <button 
                onClick={handleTranslate}
                className="mt-2 text-xs bg-amber-200 hover:bg-amber-300 text-amber-900 py-1 px-3 rounded-full transition-colors"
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
