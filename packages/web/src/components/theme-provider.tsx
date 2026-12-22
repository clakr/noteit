import * as React from "react";

export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "theme";
const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)";

export const isTheme = (value: string | null): value is Theme =>
  value === "light" || value === "dark" || value === "system";

function savedTheme(): Theme {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  return isTheme(saved) ? saved : "system";
}

function disableTransitionsTemporarily() {
  const style = document.createElement("style");
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;transition:none!important}",
    ),
  );
  document.head.appendChild(style);

  return () => {
    window.getComputedStyle(document.body);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove();
      });
    });
  };
}

function applyTheme(theme: Theme, systemPrefersDark: boolean) {
  const resolved = theme === "system" ? (systemPrefersDark ? "dark" : "light") : theme;
  const restoreTransitions = disableTransitionsTemporarily();
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  restoreTransitions();
}

const ThemeContext = React.createContext<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
} | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState(savedTheme);

  React.useEffect(() => {
    const query = window.matchMedia(COLOR_SCHEME_QUERY);
    const handleChange = () => applyTheme(theme, query.matches);
    handleChange();
    if (theme !== "system") return;
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [theme]);

  const value = React.useMemo(
    () => ({
      theme,
      setTheme: (next: Theme) => {
        localStorage.setItem(THEME_STORAGE_KEY, next);
        setThemeState(next);
      },
    }),
    [theme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const context = React.use(ThemeContext);
  if (context === null) throw new Error("useTheme must be used inside a ThemeProvider");
  return context;
}
