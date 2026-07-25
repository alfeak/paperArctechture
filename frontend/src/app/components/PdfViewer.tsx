"use client";

import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  file: any;
  pageNumber: number;
  onLoadSuccess: (data: { numPages: number }) => void;
}

export default function PdfViewer({ file, pageNumber, onLoadSuccess }: PdfViewerProps) {
  return (
    <Document
      file={file}
      onLoadSuccess={onLoadSuccess}
      loading={<div className="p-20 text-slate-400">Loading PDF document...</div>}
      error={<div className="p-20 text-red-500">Failed to load PDF file.</div>}
    >
      <Page 
        pageNumber={pageNumber} 
        renderTextLayer={true}
        renderAnnotationLayer={true}
        className="max-w-full"
        scale={1.2}
      />
    </Document>
  );
}
