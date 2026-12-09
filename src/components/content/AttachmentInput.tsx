/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { optimizeImageFile } from "@/lib/images/optimize-image.client";

export function AttachmentInput({
  name = "attachments",
  onChange,
}: {
  name?: string;
  onChange?: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [optimizing, setOptimizing] = useState(false);

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  function sync(next: File[]) {
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    if (inputRef.current) inputRef.current.files = transfer.files;
    setFiles(next);
    onChange?.(next);
    setPreviews((current) => {
      const updated = { ...current };
      Object.keys(updated).forEach((key) => {
        if (!next.some((file) => fileKey(file) === key)) {
          URL.revokeObjectURL(updated[key]!);
          delete updated[key];
        }
      });
      next.forEach((file) => {
        const key = fileKey(file);
        if (file.type.startsWith("image/") && !updated[key]) updated[key] = URL.createObjectURL(file);
      });
      return updated;
    });
  }

  async function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const allowed = [...incoming].filter((file) => {
      if (file.type.startsWith("audio/") || file.type.startsWith("video/")) return false;
      return (
        ["image/jpeg", "image/png", "image/webp", "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.type)
      );
    });
    setOptimizing(true);
    try {
      const optimized = await Promise.all(
        allowed.map((file) => (file.type.startsWith("image/") ? optimizeImageFile(file, "ATTACHMENT_IMAGE") : file)),
      );
      const merged = [...files, ...optimized].slice(0, 8);
      sync(merged);
    } finally {
      setOptimizing(false);
    }
  }

  function remove(key: string) {
    sync(files.filter((file) => fileKey(file) !== key));
  }

  function move(key: string, direction: -1 | 1) {
    const index = files.findIndex((file) => fileKey(file) === key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= files.length) return;
    const next = [...files];
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    sync(next);
  }

  return (
    <div className="space-y-2">
      <span className="field-label">Images and documents</span>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-border-strong)] bg-[var(--app-surface-muted)]/60 px-4 py-6 text-center transition hover:border-[var(--app-brand-solid)]/50 hover:bg-[var(--app-brand-soft)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--app-brand-solid)]">
        <span className="text-sm font-semibold text-[var(--app-text-secondary)]">Add images or PDFs</span>
        <span className="mt-1 text-xs text-[var(--app-text-muted)]">Multiple files up to the configured image/PDF limits. Audio and video are blocked.</span>
        <input
          ref={inputRef}
          type="file"
          name={name}
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf,.doc,.docx"
          className="sr-only"
          onChange={(event) => void addFiles(event.target.files)}
        />
      </label>
      {optimizing ? <p className="text-xs text-[var(--app-text-muted)]" role="status">Optimising images…</p> : null}

      {files.length === 0 ? (
        <p className="text-xs text-[var(--app-text-subtle)]">No attachments selected.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {files.map((file, index) => {
            const key = fileKey(file);
            const preview = previews[key];
            return (
              <li key={key} className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-2">
                {preview ? (
                  <img src={preview} alt="" className="h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--app-surface-muted)] text-[10px] font-bold uppercase text-[var(--app-text-muted)]">
                    {file.name.split(".").pop()?.slice(0, 4) ?? "FILE"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[var(--app-text-secondary)]">{file.name}</p>
                  <p className="text-[10px] text-[var(--app-text-muted)]">{(file.size / 1024).toFixed(0)} KB · {file.type || "unknown"}</p>
                </div>
                <div className="flex items-center gap-0.5">
                  <button type="button" onClick={() => move(key, -1)} disabled={index === 0} className="rounded p-1 text-xs text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-muted)] disabled:opacity-30" aria-label={`Move ${file.name} up`}>↑</button>
                  <button type="button" onClick={() => move(key, 1)} disabled={index === files.length - 1} className="rounded p-1 text-xs text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-muted)] disabled:opacity-30" aria-label={`Move ${file.name} down`}>↓</button>
                  <button type="button" onClick={() => remove(key)} className="rounded p-1 text-xs font-bold text-[var(--app-accent-text)] transition hover:bg-[var(--app-accent-soft)]" aria-label={`Remove ${file.name}`}>×</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}
