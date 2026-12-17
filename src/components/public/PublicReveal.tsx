"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export function PublicReveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // The content is visible by default. The class only adds a short entrance
    // animation once the section enters the viewport, so failed observers,
    // print styles or missing JavaScript never hide content.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const style = { "--public-reveal-delay": `${delay}ms` } as CSSProperties;

  return (
    <div
      ref={ref}
      className={`public-reveal ${revealed ? "is-revealed" : ""} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}
