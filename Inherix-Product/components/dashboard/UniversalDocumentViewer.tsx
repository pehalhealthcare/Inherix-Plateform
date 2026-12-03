"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  FileImage,
  FileCode,
  Download,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCw,
  AlertTriangle,
  FileCheck,
  FileSpreadsheet,
  Loader2,
  X,
  Share2,
} from "lucide-react";
import mammoth from "mammoth";
import { formatBytes } from "@/lib/records";

export type SupportedFileType = "pdf" | "image" | "word" | "excel" | "text" | "unsupported";

export function detectFileType(fileNameOrTitle?: string | null, mimeType?: string | null, activeUrl?: string | null): {
  type: SupportedFileType;
  extension: string;
  mime: string;
} {
  let mime = (mimeType || "").toLowerCase().trim();
  let name = (fileNameOrTitle || "").toLowerCase().trim();
  const url = (activeUrl || "").toLowerCase().trim();

  if (url.startsWith("data:image/")) {
    const match = url.match(/^data:(image\/[a-z0-9.+]+);/i);
    if (match?.[1]) mime = match[1];
  } else if (url.startsWith("data:application/pdf")) {
    mime = "application/pdf";
  }

  // Extension extraction from name or url
  const extMatch = name.match(/\.([a-z0-9]+)$/i) || url.match(/\.([a-z0-9]+)(\?|#|$)/i);
  const extension = extMatch ? extMatch[1].toLowerCase() : "";

  // 1. Images
  if (
    ["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "ico", "heic", "tiff", "jfif"].includes(extension) ||
    mime.startsWith("image/")
  ) {
    return { type: "image", extension: extension || "jpg", mime: mime || "image/jpeg" };
  }

  // 2. PDF
  if (mime.includes("pdf") || extension === "pdf") {
    return { type: "pdf", extension: "pdf", mime: mime || "application/pdf" };
  }

  // 3. Word Documents
  if (
    ["doc", "docx"].includes(extension) ||
    mime.includes("word") ||
    mime.includes("officedocument.wordprocessingml") ||
    mime.includes("msword")
  ) {
    return {
      type: "word",
      extension: extension || "docx",
      mime: mime || "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }

  // 4. Excel / Spreadsheet
  if (
    ["xls", "xlsx", "csv", "ods"].includes(extension) ||
    mime.includes("excel") ||
    mime.includes("spreadsheet") ||
    mime.includes("csv")
  ) {
    return {
      type: "excel",
      extension: extension || "xlsx",
      mime: mime || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  }

  // 5. Text / Code
  if (
    ["txt", "json", "log", "md", "xml", "html", "js", "ts"].includes(extension) ||
    mime.startsWith("text/") ||
    mime.includes("json")
  ) {
    return { type: "text", extension: extension || "txt", mime: mime || "text/plain" };
  }

  return { type: "unsupported", extension: extension || "bin", mime: mime || "application/octet-stream" };
}

export interface UniversalDocumentViewerProps {
  url?: string | null;
  blobUrl?: string | null;
  fileName?: string | null;
  title?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  categoryName?: string | null;
  loading?: boolean;
  onClose?: () => void;
  customAction?: React.ReactNode;
}

export function UniversalDocumentViewer({
  url,
  blobUrl,
  fileName,
  title,
  mimeType,
  fileSize,
  categoryName,
  loading = false,
  onClose,
  customAction,
}: UniversalDocumentViewerProps) {
  const displayTitle = title || fileName || "Document Preview";
  const displayFileName = fileName || title || "file";
  const activeUrl = blobUrl || url || "";

  const fileInfo = detectFileType(displayFileName, mimeType, activeUrl);

  // Image manipulation state
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Text content state for .txt / .json files
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);

  // Word docx rendered HTML state
  const [wordHtml, setWordHtml] = useState<string | null>(null);
  const [wordLoading, setWordLoading] = useState(false);

  // Office viewer iframe error fallback
  const [officeViewFailed, setOfficeViewFailed] = useState(false);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setOfficeViewFailed(false);
    setTextContent(null);
    setWordHtml(null);

    if (fileInfo.type === "word" && activeUrl) {
      setWordLoading(true);
      fetch(activeUrl)
        .then((res) => res.arrayBuffer())
        .then(async (arrayBuffer) => {
          try {
            const result = await mammoth.convertToHtml({ arrayBuffer });
            if (result?.value && result.value.trim().length > 0) {
              setWordHtml(result.value);
            } else {
              setWordHtml(null);
            }
          } catch {
            setWordHtml(null);
          }
          setWordLoading(false);
        })
        .catch(() => {
          setWordHtml(null);
          setWordLoading(false);
        });
    } else if ((fileInfo.type === "text" || fileInfo.extension === "csv") && activeUrl) {
      setTextLoading(true);
      fetch(activeUrl)
        .then((res) => res.text())
        .then((txt) => {
          setTextContent(txt.slice(0, 50000)); // Cap preview to 50KB text
          setTextLoading(false);
        })
        .catch(() => {
          setTextContent(null);
          setTextLoading(false);
        });
    }
  }, [activeUrl, fileInfo.type, fileInfo.extension]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);
  const handleResetZoom = () => {
    setZoom(1);
    setRotation(0);
  };

  // Determine Office embed URL for .doc / .docx if remote HTTP URL
  const isRemoteHttp = activeUrl.startsWith("http://") || activeUrl.startsWith("https://");
  const officeEmbedUrl = isRemoteHttp
    ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(activeUrl)}`
    : null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0B1329] text-white">
      {/* Viewer Header - Responsive Mobile Layout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 bg-[#0F172A] p-3 sm:px-5 sm:py-3.5 shadow-md shrink-0">
        {/* Top Header Row (Title & Close Button) */}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 overflow-hidden min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-blue-400 border border-slate-700">
              {fileInfo.type === "pdf" && <FileText className="h-5 w-5 text-red-400" />}
              {fileInfo.type === "image" && <FileImage className="h-5 w-5 text-blue-400" />}
              {fileInfo.type === "word" && <FileCheck className="h-5 w-5 text-indigo-400" />}
              {fileInfo.type === "excel" && <FileSpreadsheet className="h-5 w-5 text-emerald-400" />}
              {fileInfo.type === "text" && <FileCode className="h-5 w-5 text-emerald-400" />}
              {fileInfo.type === "unsupported" && <AlertTriangle className="h-5 w-5 text-amber-400" />}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[14px] sm:text-[15px] font-bold text-white leading-tight">{displayTitle}</h3>
              <p className="truncate text-[10.5px] sm:text-[11px] text-slate-400 mt-0.5">
                {categoryName ? `${categoryName} · ` : ""}
                <span className="uppercase font-semibold text-slate-300">{fileInfo.extension}</span>
                {fileSize ? ` · ${formatBytes(fileSize)}` : ""}
              </p>
            </div>
          </div>

          {/* Close Modal Button on Mobile Top Right */}
          {onClose && (
            <button
              onClick={onClose}
              title="Close Preview"
              className="flex h-8 w-8 sm:hidden items-center justify-center rounded-xl bg-slate-800 text-slate-400 hover:bg-red-500/20 hover:text-red-400 transition shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Toolbar & Actions Row */}
        <div className="flex items-center justify-between sm:justify-end gap-2 overflow-x-auto pb-1 sm:pb-0">
          {/* Image Toolbar */}
          {fileInfo.type === "image" && activeUrl && (
            <div className="flex items-center gap-1 rounded-xl bg-slate-800/80 p-1 border border-slate-700 shrink-0">
              <button
                onClick={handleZoomOut}
                title="Zoom Out"
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white transition"
              >
                <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <span className="px-1.5 text-[10px] sm:text-[11px] font-mono font-bold text-slate-300">{Math.round(zoom * 100)}%</span>
              <button
                onClick={handleZoomIn}
                title="Zoom In"
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white transition"
              >
                <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <button
                onClick={handleRotate}
                title="Rotate 90°"
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white transition"
              >
                <RotateCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <button
                onClick={handleResetZoom}
                title="Reset View"
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white transition"
              >
                <RefreshCw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 ml-auto sm:ml-0">
            {/* Custom Action (e.g. Upload Real File) */}
            {customAction}

            {/* Share Document */}
            {activeUrl && typeof navigator !== "undefined" && navigator.share && (
              <button
                onClick={async () => {
                  try {
                    let shared = false;
                    // Check if activeUrl is a blob or data URL
                    if (activeUrl.startsWith("blob:") || activeUrl.startsWith("data:")) {
                      const response = await fetch(activeUrl);
                      const blob = await response.blob();
                      
                      // For better cross-browser share compatibility, fallback to standard types if needed
                      let shareMime = blob.type || fileInfo.mime;
                      if (!shareMime || shareMime.includes("markdown") || shareMime.includes("document")) {
                         shareMime = "text/plain"; // Safe fallback for text-based files
                      }
                      
                      const file = new File([blob], displayFileName, { type: shareMime });
                      if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({
                          files: [file],
                          title: displayFileName,
                          text: `Document: ${displayFileName}`,
                        });
                        shared = true;
                      } else {
                        alert("Native file sharing is not supported on this device/browser for this file type. Please use the Download button instead.");
                        return;
                      }
                    }
                    
                    if (!shared) {
                      // Fallback to URL sharing if it's a regular HTTPS URL
                      await navigator.share({
                        title: displayFileName,
                        text: `View document: ${displayFileName}`,
                        url: activeUrl,
                      });
                    }
                  } catch (err: any) {
                    if (err.name !== "AbortError") {
                      console.error("Error sharing:", err);
                      alert("Sharing failed or is not supported on this device.");
                    }
                  }
                }}
                title="Share file"
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-2.5 sm:px-3 text-[11px] sm:text-[12px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition shrink-0"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Share</span>
              </button>
            )}

            {/* Open in New Tab */}
            {activeUrl && (
              <a
                href={activeUrl}
                target="_blank"
                rel="noreferrer"
                title="Open in new tab"
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-2.5 sm:px-3 text-[11px] sm:text-[12px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Full Window</span>
              </a>
            )}

            {/* Direct Download Button */}
            {activeUrl && (
              <a
                href={activeUrl}
                download={displayFileName}
                title="Download file"
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 sm:px-3.5 text-[11px] sm:text-[12px] font-bold text-white shadow-sm hover:bg-[#1D4ED8] transition shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            )}

            {/* Close Modal Button on Desktop */}
            {onClose && (
              <button
                onClick={onClose}
                title="Close Preview"
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-400 hover:bg-red-500/20 hover:text-red-400 transition shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Preview Area */}
      <div className="relative flex-1 overflow-auto bg-[#070D1E] p-2 sm:p-6 flex items-center justify-center min-h-[350px] sm:min-h-[480px]">
        {loading ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center text-slate-400">
            <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
            <p className="text-sm font-semibold text-slate-300">Decrypting & loading document preview...</p>
          </div>
        ) : !activeUrl ? (
          <div className="flex max-w-md flex-col items-center p-8 text-center bg-slate-900/80 rounded-3xl border border-slate-800 shadow-xl space-y-3">
            <FileText className="h-12 w-12 text-slate-500" />
            <h4 className="text-base font-bold text-white">{displayTitle}</h4>
            <p className="text-xs text-slate-400">Document data is missing or could not be loaded.</p>
          </div>
        ) : fileInfo.type === "pdf" ? (
          /* PDF Viewer - Mobile & Desktop Optimized Object/Iframe Hybrid with Card Fallback */
          <div className="h-full w-full max-w-5xl overflow-hidden rounded-2xl bg-[#0F172A] shadow-2xl border border-slate-800 min-h-[380px] sm:min-h-[580px] flex flex-col flex-1 relative">
            <object
              data={activeUrl.startsWith("data:") || activeUrl.startsWith("blob:") || activeUrl.startsWith("http") ? activeUrl : `data:application/pdf;base64,${activeUrl}`}
              type="application/pdf"
              className="h-full w-full flex-1 border-none min-h-[380px] sm:min-h-[580px] bg-[#0F172A]"
            >
              <iframe
                src={activeUrl.startsWith("data:") || activeUrl.startsWith("blob:") || activeUrl.startsWith("http") ? activeUrl : `data:application/pdf;base64,${activeUrl}`}
                title={displayTitle}
                className="h-full w-full flex-1 border-none min-h-[380px] sm:min-h-[580px] bg-[#0F172A]"
              >
                <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-4 m-6">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30">
                    <FileText className="h-8 w-8" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-white">{displayTitle}</h4>
                    <p className="text-xs text-red-300 font-medium mt-1">PDF Document Ready</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs pt-2">
                    <a
                      href={activeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-red-500 transition"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open Full Screen
                    </a>
                    <a
                      href={activeUrl}
                      download={displayFileName}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </a>
                  </div>
                </div>
              </iframe>
            </object>
          </div>
        ) : fileInfo.type === "image" ? (
          /* Image Viewer with Mobile Pinch/Zoom & Rotate */
          <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
            {/* eslint-disable-next-html-element-for-img */}
            <img
              src={activeUrl}
              alt={displayTitle}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transition: "transform 0.2s ease-out",
              }}
              className="max-h-[65vh] sm:max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl border-2 sm:border-4 border-slate-800 bg-black/40 cursor-grab active:cursor-grabbing"
            />
          </div>
        ) : fileInfo.type === "word" ? (
          /* Word Document Viewer (.doc, .docx) */
          <div className="h-full w-full max-w-5xl overflow-auto flex justify-center p-1 sm:p-6">
            {wordLoading ? (
              <div className="flex flex-col items-center justify-center p-12 space-y-3 bg-slate-900/80 rounded-2xl border border-slate-800 text-slate-300">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                <p className="text-sm font-semibold">Converting Word document for inline preview...</p>
              </div>
            ) : wordHtml ? (
              <div className="w-full max-w-4xl bg-white text-[#0F172A] rounded-2xl shadow-2xl p-4 sm:p-12 border border-slate-200 min-h-[400px] sm:min-h-[620px] font-sans leading-relaxed text-[13px] sm:text-[14px] overflow-auto">
                <div className="border-b border-slate-200 pb-3 mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck className="h-5 w-5 text-indigo-600" />
                    <span className="font-bold text-slate-900 text-sm sm:text-base truncate max-w-[200px] sm:max-w-none">{displayTitle}</span>
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100 uppercase tracking-wider">
                    Word (.{fileInfo.extension})
                  </span>
                </div>
                <div
                  className="prose max-w-none text-slate-800 font-sans space-y-3 [&>h1]:text-xl [&>h1]:font-bold [&>h1]:text-slate-900 [&>h2]:text-lg [&>h2]:font-bold [&>h2]:text-slate-900 [&>p]:leading-relaxed [&>table]:w-full [&>table]:border-collapse [&>table]:border [&>table]:border-slate-300 [&>table_td]:border [&>table_td]:border-slate-300 [&>table_td]:p-2 [&>table_th]:border [&>table_th]:border-slate-300 [&>table_th]:p-2 [&>table_th]:bg-slate-100"
                  dangerouslySetInnerHTML={{ __html: wordHtml }}
                />
              </div>
            ) : officeEmbedUrl && !officeViewFailed ? (
              <div className="h-full w-full min-h-[380px] sm:min-h-[580px] rounded-2xl bg-white shadow-2xl border border-slate-800 overflow-hidden flex flex-col">
                <iframe
                  src={officeEmbedUrl}
                  title={displayTitle}
                  onError={() => setOfficeViewFailed(true)}
                  className="h-full w-full flex-1 border-none min-h-[380px] sm:min-h-[580px]"
                />
              </div>
            ) : (
              <div className="flex max-w-md w-full flex-col items-center p-6 sm:p-8 text-center bg-slate-900/90 rounded-3xl border border-indigo-500/30 shadow-2xl space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <FileCheck className="h-7 w-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">{displayTitle}</h4>
                  <p className="text-xs text-indigo-300 font-medium mt-1 uppercase tracking-wider">
                    Word Document (.{fileInfo.extension})
                  </p>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                  Word documents (.docx / .doc) can be downloaded to view with full formatting on your mobile device.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
                  <a
                    href={activeUrl}
                    download={displayFileName}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-indigo-500 transition"
                  >
                    <Download className="h-4 w-4" />
                    Download Word Doc
                  </a>
                </div>
              </div>
            )}
          </div>
        ) : fileInfo.type === "excel" ? (
          /* Excel Spreadsheet (.xlsx, .xls, .csv) */
          <div className="h-full w-full max-w-4xl flex flex-col items-center justify-center p-2 sm:p-6">
            <div className="flex max-w-md w-full flex-col items-center p-6 sm:p-8 text-center bg-slate-900/90 rounded-3xl border border-emerald-500/30 shadow-2xl space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <FileSpreadsheet className="h-7 w-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white">{displayTitle}</h4>
                <p className="text-xs text-emerald-300 font-medium mt-1 uppercase tracking-wider">
                  Excel Spreadsheet (.{fileInfo.extension})
                </p>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                Excel files (.xlsx / .xls) can be safely downloaded to view formulas, sheets, and tables on your device.
              </p>
              <a
                href={activeUrl}
                download={displayFileName}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-lg hover:bg-emerald-500 transition"
              >
                <Download className="h-4 w-4" />
                Download Excel File
              </a>
            </div>
          </div>
        ) : fileInfo.type === "text" ? (
          /* Text / Code File Viewer */
          <div className="h-full w-full max-w-4xl flex flex-col rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl overflow-hidden min-h-[380px] sm:min-h-[500px]">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs text-slate-400 font-mono">
              <span className="truncate max-w-[200px]">{displayFileName}</span>
              <span>{textContent ? `${textContent.length} chars` : "Text file"}</span>
            </div>
            {textLoading ? (
              <div className="flex-1 flex items-center justify-center p-8 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400 mr-2" />
                <span className="text-xs">Reading text file...</span>
              </div>
            ) : textContent !== null ? (
              <pre className="flex-1 p-4 sm:p-5 text-xs font-mono text-emerald-300 overflow-auto whitespace-pre-wrap leading-relaxed select-text">
                {textContent}
              </pre>
            ) : (
              <iframe src={activeUrl} title={displayTitle} className="h-full w-full flex-1 border-none min-h-[380px] sm:min-h-[480px] bg-white" />
            )}
          </div>
        ) : (
          /* Unsupported File Type Warning Notice */
          <div className="flex max-w-md w-full flex-col items-center p-6 sm:p-8 text-center bg-slate-900/90 rounded-3xl border border-amber-500/40 shadow-2xl space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">Preview Not Available for .{fileInfo.extension.toUpperCase()}</h4>
              <p className="text-xs text-amber-300 font-medium mt-1">
                Unsupported File Format
              </p>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
              Files with extension <span className="font-mono text-amber-300 font-bold">.{fileInfo.extension}</span> cannot be rendered directly inside the browser viewer. You can safely download and open it using your system&apos;s default app.
            </p>
            <a
              href={activeUrl}
              download={displayFileName}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-xs font-bold text-white shadow-lg hover:bg-amber-500 transition"
            >
              <Download className="h-4 w-4" />
              Download {fileInfo.extension.toUpperCase()} File
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
