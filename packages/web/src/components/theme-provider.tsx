import * as React from "react";

const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)";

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

function applySystemTheme(query: MediaQueryList) {
  const restoreTransitions = disableTransitionsTemporarily();
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(query.matches ? "dark" : "light");
  restoreTransitions();
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    const query = window.matchMedia(COLOR_SCHEME_QUERY);
    const handleChange = () => applySystemTheme(query);
    handleChange();
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  return children;
}
