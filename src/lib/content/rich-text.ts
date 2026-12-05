import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "a",
  "blockquote",
  "code",
  "pre",
];

function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

/** Writer-side sanitization. Stored content is safe to render with RichText. */
export function sanitizeRichText(value: string): string {
  const input = value.trim();
  if (!looksLikeHtml(input)) {
    return input
      .split(/\r?\n/)
      .map((line) => `<p>${escapeHtml(line) || "<br />"}</p>`)
      .join("");
  }
  return sanitizeHtml(input, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: "noopener noreferrer",
          ...(attribs.href && !attribs.href.startsWith("mailto:") ? { target: "_blank" } : {}),
        },
      }),
    },
  });
}

/** Rendering uses the same allow-list, so legacy rows cannot inject markup. */
export function safeRichText(value: string): string {
  return sanitizeRichText(value);
}

export function richTextToPlainText(value: string, maxLength?: number): string {
  const text = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();
  if (maxLength && text.length > maxLength) return `${text.slice(0, maxLength - 1)}…`;
  return text;
}

export function hasMeaningfulContent(value: string): boolean {
  return richTextToPlainText(value).length > 0;
}
