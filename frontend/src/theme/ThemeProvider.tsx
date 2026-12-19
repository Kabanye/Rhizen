import { createContext, useContext, useEffect, useState } from "react";

type Mode = "light" | "dark" | "system";
type Ctx = { mode: Mode; setMode: (m: Mode) => void; resolved: "light" | "dark" };

const ThemeContext = createContext<Ctx | null>(null);

function resolve(mode: Mode): "light" | "dark" {
  if (mode === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>(() => {
    const stored = localStorage.getItem("rhizen-theme") as Mode | null;
    return stored ?? "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => root.setAttribute("data-theme", resolve(mode));
    apply();
    localStorage.setItem("rhizen-theme", mode);

    if (mode === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [mode]);

  return (
    <ThemeContext.Provider value={{ mode, setMode, resolved: resolve(mode) }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be inside ThemeProvider");
  return ctx;
}

export function ThemeToggle() {
  const { mode, setMode } = useTheme();
  const next = mode === "light" ? "dark" : mode === "dark" ? "system" : "light";
  const label = mode === "light" ? "Light" : mode === "dark" ? "Dark" : "System";
  return (
    <button
      onClick={() => setMode(next)}
      className="px-2.5 py-1 rounded-md text-xs border border-border text-text-muted hover:text-text hover:border-primary transition-colors"
      title={`Theme: ${label} — click for ${next}`}
    >
      {label}
    </button>
  );
}