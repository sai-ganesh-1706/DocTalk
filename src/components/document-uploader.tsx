"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadFiles } from "@/lib/uploadthing";

export function DocumentUploader({
  hasProcessing,
}: {
  hasProcessing: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasProcessing) return;

    const interval = window.setInterval(() => {
      router.refresh();
    }, 3000);

    return () => window.clearInterval(interval);
  }, [hasProcessing, router]);

  async function handleUpload(file: File | undefined) {
    if (!file) return;

    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      const uploaded = await uploadFiles("pdfUploader", {
        files: [file],
        onUploadProgress: ({ progress: nextProgress }) => {
          setProgress(nextProgress);
        },
      });

      const documentId = uploaded[0]?.serverData.documentId;

      if (documentId) {
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed"
      );
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section className="mb-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.01em] text-[#111]">
          Your documents
        </h1>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="rounded-[8px] bg-[#111] px-4 py-2 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#111] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Upload PDF
        </button>
      </div>

      <label className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-[#e5e5e3] bg-[#fff] px-6 py-8 text-center transition-colors duration-150 hover:bg-[#f5f5f4]">
        <span className="text-[14px] font-medium text-[#111]">
          Drop a PDF here or click to upload
        </span>
        <span className="mt-2 text-[12px] text-[#888]">PDF only · max 32MB</span>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          disabled={isUploading}
          className="sr-only"
          onChange={(event) => handleUpload(event.target.files?.[0])}
        />
      </label>

      {isUploading ? (
        <div className="mt-3 h-2 overflow-hidden rounded-[999px] bg-[#e5e5e3]">
          <div
            className="h-full rounded-[999px] bg-[#111] transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}

      {error ? <p className="mt-3 text-[13px] text-[#991b1b]">{error}</p> : null}
    </section>
  );
}
