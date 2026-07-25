"use client";

import React, { useMemo } from "react";

interface MarkdownReaderProps {
  content: string;
  onMouseUp: () => void;
}

export default function MarkdownReader({ content, onMouseUp }: MarkdownReaderProps) {
  // A lightweight, highly robust and fully self-contained Markdown-to-HTML parser
  // designed for direct, dependency-free compilation in Next.js.
  const renderedHtml = useMemo(() => {
    if (!content) return "";

    // Escape basic HTML tags to prevent XSS
    let html = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Standardize newlines
    html = html.replace(/\r\n/g, "\n");

    // Pre-process code blocks: escape and protect from formatting
    const codeBlocks: string[] = [];
    html = html.replace(/```([\s\S]*?)```/g, (_, codeContent) => {
      const id = `__CODE_BLOCK_${codeBlocks.length}__`;
      // Clean up leading/trailing empty lines
      const cleanCode = codeContent.replace(/^\n+|\n+$/g, "");
      codeBlocks.push(
        `<pre class="bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto my-6 border border-slate-800 font-mono text-sm leading-relaxed shadow-md">${cleanCode}</pre>`
      );
      return id;
    });

    // Protect inline code
    const inlineCodes: string[] = [];
    html = html.replace(/`([^`\n]+?)`/g, (_, code) => {
      const id = `__INLINE_CODE_${inlineCodes.length}__`;
      inlineCodes.push(
        `<code class="bg-slate-100 border text-slate-800 px-1.5 py-0.5 rounded-md font-mono text-xs font-semibold">${code}</code>`
      );
      return id;
    });

    // Protect math equations (MinerU inline block formulas $...$ and $$...$$)
    const mathBlocks: string[] = [];
    // 1. Block formulas $$...$$
    html = html.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) => {
      const id = `__MATH_BLOCK_${mathBlocks.length}__`;
      mathBlocks.push(
        `<div class="bg-blue-50/50 border border-blue-100 text-blue-900 py-3 px-4 rounded-xl my-4 text-center overflow-x-auto font-mono text-sm italic shadow-inner">
          ${math.trim()}
        </div>`
      );
      return id;
    });
    // 2. Inline formulas $...$
    html = html.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
      const id = `__MATH_BLOCK_${mathBlocks.length}__`;
      mathBlocks.push(
        `<code class="text-blue-700 bg-blue-50 px-1 py-0.5 rounded font-mono text-xs italic">${math.trim()}</code>`
      );
      return id;
    });

    // Tables parsing (MinerU extracts tables using markdown layout)
    // Simple table parser
    const tableBlocks: string[] = [];
    html = html.replace(/(\|[^\n]+\|\r?\n\|[ \-\|]+\|\r?\n(?:\|[^\n]+\|\r?\n?)+)/g, (tableText) => {
      const id = `__TABLE_BLOCK_${tableBlocks.length}__`;
      const lines = tableText.trim().split("\n");
      const headers = lines[0].split("|").map(h => h.trim()).filter((_, i) => i > 0 && i < lines[0].split("|").length - 1);
      const rows = lines.slice(2).map(line => {
        return line.split("|").map(c => c.trim()).filter((_, i) => i > 0 && i < line.split("|").length - 1);
      });

      let tableHtml = `
      <div class="overflow-x-auto my-6 border border-slate-200 rounded-xl shadow-sm bg-white">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              ${headers.map(h => `<th class="px-4 py-2.5 text-left font-semibold text-slate-800">${h}</th>`).join("")}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(row => `
              <tr class="hover:bg-slate-50/50 transition-colors">
                ${row.map(cell => `<td class="px-4 py-2.5 text-slate-700">${cell}</td>`).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>`;
      tableBlocks.push(tableHtml);
      return id;
    });

    // Formatting Headings
    html = html.replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold mt-6 mb-2.5 text-slate-800 leading-tight">$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-8 mb-4 text-slate-800 border-b pb-2 leading-tight">$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1 class="text-2xl font-black mt-10 mb-6 text-slate-900 border-b-2 pb-3 leading-tight">$1</h1>');

    // Bold & Italic
    html = html.replace(/\*\*\*(.*?)\*\*\*/g, "<strong><em>$1</em></strong>");
    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
    html = html.replace(/__(.*?)__/g, "<strong>$1</strong>");
    html = html.replace(/_(.*?)_/g, "<em>$1</em>");

    // Horizontal Rule
    html = html.replace(/^---$/gim, '<hr class="my-8 border-t border-slate-200" />');

    // Lists formatting
    html = html.replace(/^\s*-\s+(.*$)/gim, '<li class="ml-6 list-disc mt-1.5 text-slate-700">$1</li>');
    html = html.replace(/^\s*\*\s+(.*$)/gim, '<li class="ml-6 list-disc mt-1.5 text-slate-700">$1</li>');
    html = html.replace(/^\s*\d+\.\s+(.*$)/gim, '<li class="ml-6 list-decimal mt-1.5 text-slate-700">$1</li>');

    // Restore protected elements
    codeBlocks.forEach((code, idx) => {
      html = html.replace(new RegExp(`__CODE_BLOCK_${idx}__`, "g"), () => code);
    });
    inlineCodes.forEach((code, idx) => {
      html = html.replace(new RegExp(`__INLINE_CODE_${idx}__`, "g"), () => code);
    });
    mathBlocks.forEach((math, idx) => {
      html = html.replace(new RegExp(`__MATH_BLOCK_${idx}__`, "g"), () => math);
    });
    tableBlocks.forEach((table, idx) => {
      html = html.replace(new RegExp(`__TABLE_BLOCK_${idx}__`, "g"), () => table);
    });

    // Format remaining free-text lines as paragraphs
    const lines = html.split("\n");
    const parsedLines = lines.map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      
      // Skip wrapping block-level/rendered elements in paragraphs
      if (
        trimmed.startsWith("<h") ||
        trimmed.startsWith("<l") ||
        trimmed.startsWith("<p") ||
        trimmed.startsWith("<d") ||
        trimmed.startsWith("<t") ||
        trimmed.startsWith("<p") ||
        trimmed.startsWith("<h") ||
        trimmed.startsWith("<b") ||
        trimmed.startsWith("<s") ||
        trimmed.startsWith("<f") ||
        trimmed.startsWith("<c") ||
        trimmed.startsWith("<e") ||
        trimmed.startsWith("</") ||
        trimmed.startsWith("<pre") ||
        trimmed.startsWith("<hr") ||
        trimmed.includes("__MATH_BLOCK_") ||
        trimmed.includes("__TABLE_BLOCK_")
      ) {
        return line;
      }
      return `<p class="my-4 leading-relaxed text-slate-700 text-[15px] text-justify font-normal">${line}</p>`;
    });

    return parsedLines.join("\n");
  }, [content]);

  return (
    <div 
      className="w-full max-w-3xl mx-auto px-6 py-8 md:px-12 md:py-12 bg-white rounded-2xl border shadow-sm select-text selection:bg-amber-100 selection:text-amber-900"
      onMouseUp={onMouseUp}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}
