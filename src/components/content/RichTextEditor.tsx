"use client";

import { useRef, useState } from "react";

const PREVIEW_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "h2", "h3", "h4",
  "ul", "ol", "li", "a", "blockquote", "code", "pre",
]);
const PREVIEW_DROP = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "textarea", "button"]);
const PREVIEW_ATTRIBUTES: Record<string, string[]> = { a: ["href", "target", "rel"] };

const TOOLS = [
  { command: "bold", label: "B", title: "Bold", className: "font-bold" },
  { command: "italic", label: "I", title: "Italic", className: "italic" },
  { command: "underline", label: "U", title: "Underline", className: "underline" },
  { command: "insertUnorderedList", label: "• List", title: "Bulleted list" },
  { command: "insertOrderedList", label: "1. List", title: "Numbered list" },
  { command: "formatBlock", value: "h3", label: "H", title: "Heading", className: "font-bold" },
  { command: "formatBlock", value: "p", label: "¶", title: "Paragraph" },
] as const;

export function sanitizePreviewHtml(value: string): string {
  if (typeof window === "undefined") return value;
  const doc = new DOMParser().parseFromString(value, "text/html");
  const root = doc.body;
  root.querySelectorAll("*").forEach((node) => {
    const tag = node.tagName.toLowerCase();
    if (PREVIEW_DROP.has(tag)) {
      node.remove();
      return;
    }
    if (!PREVIEW_TAGS.has(tag)) {
      node.replaceWith(...node.childNodes);
      return;
    }
    const allowed = PREVIEW_ATTRIBUTES[tag] ?? [];
    [...node.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const href = attribute.value.trim().toLowerCase();
      if (!allowed.includes(name) || href.startsWith("javascript:") || href.startsWith("data:")) {
        node.removeAttribute(attribute.name);
      }
    });
  });
  return root.innerHTML;
}

export function RichTextEditor({
  name,
  initialValue = "",
  label = "Content",
  required = true,
  onChange,
}: {
  name: string;
  initialValue?: string;
  label?: string;
  required?: boolean;
  onChange?: (html: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const [html, setHtml] = useState(initialValue);
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");

  function attachEditor(node: HTMLDivElement | null) {
    editorRef.current = node;
    if (node && !initialized.current) {
      node.innerHTML = sanitizePreviewHtml(initialValue);
      initialized.current = true;
    }
  }

  function sync() {
    const next = editorRef.current?.innerHTML ?? "";
    setHtml(next);
    onChange?.(next);
  }

  function run(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    sync();
  }

  function applyLink() {
    if (!linkUrl.trim()) return;
    run("createLink", linkUrl.trim());
    setLinkOpen(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="field-label">{label}{required ? <span className="text-[var(--app-accent-text)]"> *</span> : null}</span>
        <button
          type="button"
          onClick={() => setPreview((value) => !value)}
          className="rounded-lg border border-[var(--app-border)] px-2.5 py-1 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
        >
          {preview ? "Edit" : "Preview"}
        </button>
      </div>

      {preview ? (
        <div
          className="rich-text min-h-40 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 text-sm leading-7 text-[var(--app-text-secondary)]"
          dangerouslySetInnerHTML={{ __html: sanitizePreviewHtml(html) || "<p class='text-[var(--app-text-subtle)]'>Nothing to preview yet.</p>" }}
        />
      ) : null}

      <div className={preview ? "hidden" : undefined}>
        <>
          <div className="flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-[var(--app-border)] bg-[var(--app-surface-muted)] p-1.5" role="toolbar" aria-label="Text formatting">
            {TOOLS.map((tool) => (
              <button
                key={`${tool.command}-${tool.label}`}
                type="button"
                title={tool.title}
                onClick={() => run(tool.command, "value" in tool ? tool.value : undefined)}
                className={`rounded-md px-2 py-1 text-xs text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--app-brand-solid)] ${"className" in tool ? tool.className : ""}`}
              >
                {tool.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setLinkOpen((value) => !value)}
              className="rounded-md px-2 py-1 text-xs text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--app-brand-solid)]"
              title="Add link"
            >
              Link
            </button>
          </div>
          {linkOpen ? (
            <div className="flex gap-2">
              <input
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                className="field min-w-0"
                placeholder="https://example.com"
                aria-label="Link URL"
              />
              <button type="button" onClick={applyLink} className="btn-secondary">Apply</button>
            </div>
          ) : null}
          <div
            ref={attachEditor}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            onInput={sync}
            onBlur={sync}
            className="rich-text min-h-40 rounded-b-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 text-sm leading-7 text-[var(--app-text-secondary)] outline-none focus:ring-2 focus:ring-[var(--app-brand-solid)]/30"
          />
        </>
      </div>
      <input type="hidden" name={name} value={html} readOnly />
      <p className="text-xs text-[var(--app-text-muted)]">Formatting is sanitized on the server before publication.</p>
    </div>
  );
}
