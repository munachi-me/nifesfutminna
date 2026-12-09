"use client";

import { useRef, useState, type ChangeEvent, type InputHTMLAttributes } from "react";
import { optimizeImageFile, type ClientImageProfile } from "@/lib/images/optimize-image.client";

export function OptimizedFileInput({
  profile = "CONTENT_IMAGE",
  onChange,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { profile?: ClientImageProfile }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "optimizing" | "ready">("idle");

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = [...(event.target.files ?? [])];
    if (selected.length === 0) {
      setStatus("idle");
      onChange?.(event);
      return;
    }

    setStatus("optimizing");
    const optimized = await Promise.all(selected.map((file) => optimizeImageFile(file, profile)));
    if (inputRef.current) {
      const transfer = new DataTransfer();
      optimized.forEach((file) => transfer.items.add(file));
      inputRef.current.files = transfer.files;
    }
    setStatus("ready");
    onChange?.(event);
  }

  return (
    <>
      <input {...props} ref={inputRef} type="file" onChange={handleChange} />
      {status === "optimizing" ? (
        <span className="block text-[11px] text-[var(--app-text-muted)]" role="status">Optimising image…</span>
      ) : null}
      {status === "ready" ? (
        <span className="block text-[11px] text-[var(--app-text-muted)]" role="status">Image optimised before upload.</span>
      ) : null}
    </>
  );
}
