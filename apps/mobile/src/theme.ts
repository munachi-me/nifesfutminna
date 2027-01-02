export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export interface ThemeColors {
  ink: string;
  inkSoft: string;
  muted: string;
  paper: string;
  sand: string;
  white: string;
  line: string;
  pink: string;
  pinkBright: string;
  pinkWash: string;
  green: string;
  greenWash: string;
  amber: string;
  amberWash: string;
  red: string;
  redWash: string;
  brand: string;
  brandStrong: string;
  brandSoft: string;
  onBrand: string;
  input: string;
  placeholder: string;
  hero: string;
  heroText: string;
  heroMuted: string;
  heroAccent: string;
  overlay: string;
}

const shared = {
  brand: "#3b3b98",
  brandStrong: "#2a2a72",
  brandSoft: "#eef0ff",
  pink: "#d91a7c",
  pinkBright: "#e91e8c",
  pinkWash: "#fdf2f8",
  green: "#047857",
  greenWash: "#ecfdf5",
  amber: "#b45309",
  amberWash: "#fffbeb",
  red: "#b91c1c",
  redWash: "#fef2f2",
  onBrand: "#ffffff",
} as const;

export const lightColors: ThemeColors = {
  ...shared,
  ink: "#111827",
  inkSoft: "#374151",
  muted: "#6b7280",
  paper: "#f7f8fa",
  sand: "#eef0f3",
  white: "#ffffff",
  line: "#e5e7eb",
  input: "#ffffff",
  placeholder: "#9ca3af",
  hero: "#111827",
  heroText: "#f9fafb",
  heroMuted: "#cbd5e1",
  heroAccent: "#ff9bce",
  overlay: "#111827",
};

export const darkColors: ThemeColors = {
  ...shared,
  ink: "#f1f5fb",
  inkSoft: "#cbd5e2",
  muted: "#8b97a8",
  paper: "#0b0f17",
  sand: "#151e2d",
  white: "#111827",
  line: "#263244",
  brand: "#8f8fff",
  brandStrong: "#b3b3ff",
  brandSoft: "#1a1b3a",
  pink: "#f472b8",
  pinkBright: "#ff8ac7",
  pinkWash: "#2a1220",
  green: "#6ee7b8",
  greenWash: "#0f2a22",
  amber: "#f4c95f",
  amberWash: "#2a210f",
  red: "#ff8a80",
  redWash: "#2d1414",
  input: "#0f1724",
  placeholder: "#64748b",
  hero: "#151e2d",
  heroText: "#f8fafc",
  heroMuted: "#a8b5c8",
  heroAccent: "#ff9bce",
  overlay: "#000000",
};

/** @deprecated Prefer useTheme().colors. Kept for non-visual helpers during migration. */
export const colors = lightColors;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
