"use client";

import { Icon } from "./Icon";

const STORAGE_KEY = "nifes-theme";

function currentTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function ThemeToggle() {
  function toggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing can block storage; the current page still updates.
    }
    window.dispatchEvent(new CustomEvent("nifes-theme-change", { detail: next }));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="app-icon-button theme-toggle"
      aria-label="Switch between light and dark theme"
      title="Switch between light and dark theme"
    >
      <Icon name="sun" className="theme-icon-sun h-[18px] w-[18px]" />
      <Icon name="moon" className="theme-icon-moon h-[18px] w-[18px]" />
    </button>
  );
}
