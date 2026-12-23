import { useSyncExternalStore } from "react";

/**
 * Light / dark / follow-the-device colour theme.
 *
 * The choice lives in localStorage (per browser, like the sidebar state). The `dark` class on
 * <html> switches the CSS tokens in index.css. index.html runs the same logic in a tiny inline
 * script before first paint, so a dark-mode user never sees a white flash; keep the two in sync.
 */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "planner.theme";
const THEME_COLOR = { light: "#eef5ff", dark: "#0a1222" } as const; // = --page

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export function readChoice(): ThemeChoice {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === "light" || raw === "dark" ? raw : "system";
  } catch {
    return "system";
  }
}

export function resolve(choice: ThemeChoice): "light" | "dark" {
  return choice === "system" ? (media().matches ? "dark" : "light") : choice;
}

function apply(choice: ThemeChoice, animate: boolean) {
  const root = document.documentElement;
  const mode = resolve(choice);
  // Ease the colours only on a deliberate switch, never on load.
  if (animate) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 300);
  }
  root.classList.toggle("dark", mode === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[mode]);
}

const listeners = new Set<() => void>();
let current: ThemeChoice = typeof window === "undefined" ? "system" : readChoice();

export function setTheme(choice: ThemeChoice) {
  current = choice;
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // ignore: the choice just won't persist
  }
  apply(choice, true);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // While on "system", follow the device switching between light and dark.
  const mq = media();
  const onDeviceChange = () => {
    if (current === "system") {
      apply("system", true);
      listeners.forEach((l) => l());
    }
  };
  mq.addEventListener("change", onDeviceChange);
  return () => {
    listeners.delete(listener);
    mq.removeEventListener("change", onDeviceChange);
  };
}

/** The saved choice and what it resolves to right now. */
export function useTheme(): { choice: ThemeChoice; mode: "light" | "dark" } {
  const choice = useSyncExternalStore(subscribe, () => current);
  const mode = useSyncExternalStore(subscribe, () => resolve(current));
  return { choice, mode };
}
