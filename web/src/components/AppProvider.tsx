import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocalStorage } from "../lib/hooks";

export interface AuthUser {
  name: string;
  email: string;
}

interface AppCtx {
  theme: "light" | "dark";
  toggleTheme: () => void;
  watchlist: string[];
  inWatchlist: (isin: string) => boolean;
  toggleWatch: (isin: string) => void;
  user: AuthUser | null;
  signIn: (name: string, email: string) => void;
  signOut: () => void;
  authOpen: boolean;
  setAuthOpen: (v: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  toast: string | null;
  notify: (msg: string) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useLocalStorage<"light" | "dark">(
    "btTheme",
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light",
  );
  const [watchlist, setWatchlist] = useLocalStorage<string[]>("btWatchlist", []);
  const [user, setUser] = useLocalStorage<AuthUser | null>("btUser", null);
  const [authOpen, setAuthOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((msg: string) => setToast(msg), []);
  const toggleTheme = useCallback(
    () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    [setTheme],
  );
  const inWatchlist = useCallback((isin: string) => watchlist.includes(isin), [watchlist]);
  const toggleWatch = useCallback(
    (isin: string) => {
      setWatchlist((list) =>
        list.includes(isin) ? list.filter((x) => x !== isin) : [...list, isin],
      );
      notify(watchlist.includes(isin) ? "Removed from watchlist" : "Added to watchlist");
    },
    [setWatchlist, notify, watchlist],
  );
  const signIn = useCallback(
    (name: string, email: string) => {
      setUser({ name: name || email.split("@")[0], email });
      setAuthOpen(false);
      notify("Signed in — welcome to Stock Patterns");
    },
    [setUser, notify],
  );
  const signOut = useCallback(() => {
    setUser(null);
    notify("Signed out");
  }, [setUser, notify]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (e.key === "/" && !(e.target as HTMLElement)?.closest("input, textarea")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      watchlist,
      inWatchlist,
      toggleWatch,
      user,
      signIn,
      signOut,
      authOpen,
      setAuthOpen,
      searchOpen,
      setSearchOpen,
      toast,
      notify,
    }),
    [
      theme,
      toggleTheme,
      watchlist,
      inWatchlist,
      toggleWatch,
      user,
      signIn,
      signOut,
      authOpen,
      searchOpen,
      toast,
      notify,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
