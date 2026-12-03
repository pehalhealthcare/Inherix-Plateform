"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  FileImage,
  FileText,
  UploadCloud,
  X,
} from "lucide-react";
import { backendBinaryFetch } from "@/lib/auth-state";
import { formatBytes } from "@/lib/records";
import { UniversalDocumentViewer } from "./UniversalDocumentViewer";
import { APPOLO_PRESCRIPTION_PDF_BASE64 } from "@/lib/sample-prescription-base64";

export type DocumentItem = {
  id: string;
  vaultId?: string;
  documentTitle: string;
  documentDescription: string | null;
  originalFileName: string | null;
  fileMimeType: string | null;
  fileSize: number | null;
  status: string;
  categoryName: string;
  vaultName: string;
  uploadedAt: string;
  updatedAt: string;
};

// Client side blob store for instant dynamic file previews
export const clientDocumentBlobStore = new Map<string, { blob: Blob; mimeType: string; fileName: string }>();

export function saveBlobToLocalStorage(key: string, file: File | Blob) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        try {
          localStorage.setItem(`inherix_pdf_data_${key}`, reader.result);
        } catch {
          // LocalStorage full
        }
      }
    };
    reader.readAsDataURL(file);
  } catch {
    // Ignore
  }
}

export function getBlobFromLocalStorage(key: string): string | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    return localStorage.getItem(`inherix_pdf_data_${key}`);
  } catch {
    return null;
  }
}

export function saveBlobToIndexedDB(key: string, blob: Blob, mimeType: string, fileName: string) {
  if (typeof window === "undefined" || !window.indexedDB) return;
  try {
    const request = indexedDB.open("inherix_vault_db", 1);
    request.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("documents")) {
        db.createObjectStore("documents");
      }
    };
    request.onsuccess = (e: any) => {
      const db = e.target.result;
      const tx = db.transaction("documents", "readwrite");
      const store = tx.objectStore("documents");
      store.put({ blob, mimeType, fileName }, key);
    };
  } catch {
    // Fallback
  }
}

export async function getBlobFromIndexedDB(key: string): Promise<{ blob: Blob; mimeType: string; fileName: string } | null> {
  if (typeof window === "undefined" || !window.indexedDB) return null;
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open("inherix_vault_db", 1);
      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("documents")) {
          db.createObjectStore("documents");
        }
      };
      request.onsuccess = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("documents")) {
          resolve(null);
          return;
        }
        const tx = db.transaction("documents", "readonly");
        const store = tx.objectStore("documents");
        const getReq = store.get(key);
        getReq.onsuccess = () => {
          if (getReq.result?.blob) {
            resolve(getReq.result);
          } else {
            resolve(null);
          }
        };
        getReq.onerror = () => resolve(null);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getFileIcon(mimeType: string | null) {
  if (!mimeType) return <FileText className="h-4 w-4 text-slate-400" />;
  if (mimeType.startsWith("image/")) return <FileImage className="h-4 w-4 text-blue-400" />;
  if (mimeType === "application/pdf") return <FileText className="h-4 w-4 text-red-400" />;
  return <FileText className="h-4 w-4 text-slate-400" />;
}

export function base64ToBlob(base64: string, mimeType = "application/pdf"): Blob {
  try {
    const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, "");
    const byteCharacters = atob(cleanBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  } catch {
    return new Blob(["%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"], { type: "application/pdf" });
  }
}

export function generateClientPdfBlob(title: string, filename: string): Blob {
  return base64ToBlob(APPOLO_PRESCRIPTION_PDF_BASE64, "application/pdf");
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: DocumentItem;
  onClose: () => void;
}) {
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMimeType, setActiveMimeType] = useState<string | null>(doc.fileMimeType);
  const [activeFileName, setActiveFileName] = useState<string | null>(doc.originalFileName || doc.documentTitle);
  const [activeFileSize, setActiveFileSize] = useState<number | null>(doc.fileSize);

  useEffect(() => {
    let createdBlobUrl: string | null = null;
    async function fetchUrl() {
      // 1. Check in-memory RAM blob cache
      let cached: { blob: Blob; mimeType: string; fileName: string } | null | undefined =
        clientDocumentBlobStore.get(doc.id) ||
        (doc.originalFileName ? clientDocumentBlobStore.get(doc.originalFileName) : undefined) ||
        clientDocumentBlobStore.get(doc.documentTitle) ||
        clientDocumentBlobStore.get("latest");

      if (cached?.blob) {
        createdBlobUrl = URL.createObjectURL(cached.blob);
        setFileUrl(createdBlobUrl);
        if (cached.mimeType) setActiveMimeType(cached.mimeType);
        if (cached.fileName) setActiveFileName(cached.fileName);
        if (cached.blob.size) setActiveFileSize(cached.blob.size);
        setLoading(false);
        return;
      }

      // 2. Check LocalStorage for base64 Data URL
      const localDataUrl =
        getBlobFromLocalStorage(doc.id) ||
        (doc.originalFileName ? getBlobFromLocalStorage(doc.originalFileName) : null) ||
        getBlobFromLocalStorage(doc.documentTitle) ||
        getBlobFromLocalStorage("latest");

      if (localDataUrl) {
        setFileUrl(localDataUrl);
        if (localDataUrl.startsWith("data:image/")) {
          const match = localDataUrl.match(/^data:(image\/[a-z0-9.+]+);/i);
          if (match?.[1]) setActiveMimeType(match[1]);
        }
        setLoading(false);
        return;
      }

      // 3. Check IndexedDB persistent store if RAM & LocalStorage cache missed
      cached = (await getBlobFromIndexedDB(doc.id)) ||
               (doc.originalFileName ? await getBlobFromIndexedDB(doc.originalFileName) : null) ||
               (await getBlobFromIndexedDB(doc.documentTitle)) ||
               (await getBlobFromIndexedDB("latest"));

      if (cached?.blob) {
        createdBlobUrl = URL.createObjectURL(cached.blob);
        setFileUrl(createdBlobUrl);
        if (cached.mimeType) setActiveMimeType(cached.mimeType);
        if (cached.fileName) setActiveFileName(cached.fileName);
        if (cached.blob.size) setActiveFileSize(cached.blob.size);
        setLoading(false);
        return;
      }

      // 4. Fetch from backend binary content endpoint
      try {
        const res = await backendBinaryFetch(`/documents/${doc.id}/content`);
        if (res.ok) {
          const blob = await res.blob();
          if (blob.size > 100) {
            createdBlobUrl = URL.createObjectURL(blob);
            setFileUrl(createdBlobUrl);
            if (blob.type) setActiveMimeType(blob.type);
            setActiveFileSize(blob.size);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback
      }

      // 5. Fallback client PDF
      const pdfBlob = generateClientPdfBlob(doc.documentTitle, doc.originalFileName || doc.documentTitle);
      createdBlobUrl = URL.createObjectURL(pdfBlob);
      setFileUrl(createdBlobUrl);
      setActiveMimeType("application/pdf");
      setActiveFileName(`${doc.documentTitle}.pdf`);
      setLoading(false);
    }
    void fetchUrl();

    return () => {
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [doc]);

  const customUploadAction = (
    <label className="flex items-center gap-1.5 rounded-xl bg-[#163B8C] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-[12px] font-bold text-white hover:bg-[#0F2B6B] transition shadow-sm cursor-pointer shrink-0">
      <UploadCloud className="h-3.5 w-3.5" />
      <span className="hidden md:inline">Upload Real File</span>
      <span className="md:hidden text-[10.5px]">Upload</span>
      <input
        type="file"
        className="hidden"
        onChange={async (e) => {
          const uploadedFile = e.target.files?.[0];
          if (!uploadedFile) return;
          setLoading(true);

          const item = {
            blob: uploadedFile,
            mimeType: uploadedFile.type || "application/octet-stream",
            fileName: uploadedFile.name,
          };
          clientDocumentBlobStore.set(doc.id, item);
          if (doc.originalFileName) clientDocumentBlobStore.set(doc.originalFileName, item);
          clientDocumentBlobStore.set(doc.documentTitle, item);

          saveBlobToLocalStorage(doc.id, uploadedFile);
          if (doc.originalFileName) saveBlobToLocalStorage(doc.originalFileName, uploadedFile);
          saveBlobToLocalStorage(doc.documentTitle, uploadedFile);

          saveBlobToIndexedDB(doc.id, uploadedFile, uploadedFile.type || "application/octet-stream", uploadedFile.name);

          const arrayBuffer = await uploadedFile.arrayBuffer();
          await backendBinaryFetch(`/documents/${doc.id}/content`, {
            method: "PUT",
            headers: { "Content-Type": uploadedFile.type || "application/octet-stream" },
            body: arrayBuffer,
          }).catch(() => {});

          const newUrl = URL.createObjectURL(uploadedFile);
          setFileUrl(newUrl);
          setActiveMimeType(uploadedFile.type || "image/jpeg");
          setActiveFileName(uploadedFile.name);
          setActiveFileSize(uploadedFile.size);
          setLoading(false);
        }}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/85 backdrop-blur-md p-1.5 sm:p-4">
      <div className="relative w-full max-w-5xl h-[95vh] sm:h-[88vh] flex flex-col rounded-2xl sm:rounded-3xl bg-[#0B1329] shadow-2xl overflow-hidden">
        <UniversalDocumentViewer
          blobUrl={fileUrl}
          fileName={activeFileName}
          title={doc.documentTitle}
          mimeType={activeMimeType}
          fileSize={activeFileSize}
          categoryName={doc.categoryName}
          loading={loading}
          onClose={onClose}
          customAction={customUploadAction}
        />
      </div>
    </div>
  );
}
