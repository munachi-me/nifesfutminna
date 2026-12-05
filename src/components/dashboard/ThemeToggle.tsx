"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const STORAGE_KEY = "nifes-theme";

function currentTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const read = () => setTheme(currentTheme());
    read();
    const onTheme = () => read();
    window.addEventListener("nifes-theme-change", onTheme);
    return () => window.removeEventListener("nifes-theme-change", onTheme);
  }, []);

  function toggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing can block storage; the current page still updates.
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#0b1020" : "#17162e");
    window.dispatchEvent(new CustomEvent("nifes-theme-change", { detail: next }));
  }

  const nextLabel = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      className="app-icon-button theme-toggle"
      aria-label={`Switch to ${nextLabel} theme`}
      aria-pressed={theme === "dark"}
      title={`Switch to ${nextLabel} theme`}
    >
      <Icon name="sun" className="theme-icon-sun h-[18px] w-[18px]" />
      <Icon name="moon" className="theme-icon-moon h-[18px] w-[18px]" />
    </button>
  );
}
