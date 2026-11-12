import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "./AppProvider";
import { Logo } from "./Logo";

export function AuthDialog() {
  const { authOpen, setAuthOpen, signIn } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!authOpen) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => nameRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAuthOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      restoreRef.current?.focus?.();
    };
  }, [authOpen, setAuthOpen]);

  if (!authOpen) return null;
  return (
    <>
      <div className="scrim" aria-hidden="true" onClick={() => setAuthOpen(false)} />
      <div
        className="modal"
        style={{ top: "16vh", maxWidth: 430 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        aria-describedby="auth-desc"
      >
        <div className="search-top">
          <Logo size={28} />
          <b id="auth-title" style={{ fontSize: 14 }}>Sign in to Stock Patterns</b>
          <button className="btn btn-ghost btn-icon" onClick={() => setAuthOpen(false)} aria-label="Close" style={{ marginLeft: "auto" }}>
            <X size={16} />
          </button>
        </div>
        <form
          style={{ padding: 20, display: "grid", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.includes("@")) return;
            signIn(name, email);
          }}
        >
          <p id="auth-desc" className="sub" style={{ marginTop: -2 }}>
            This is a demo build. No password, no servers, no data leaves your browser — a local name is
            used to personalise your watchlist.
          </p>
          <div className="field">
            <label htmlFor="auth-name">Your name</label>
            <input ref={nameRef} id="auth-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Arun" autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input id="auth-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <button className="btn btn-primary btn-lg btn-block" type="submit">
            Continue
          </button>
          <p className="xsmall faint" style={{ textAlign: "center" }}>
            Demo only · not investment advice
          </p>
        </form>
      </div>
    </>
  );
}
