import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";

export function NotesPanel({ isin }: { isin: string }) {
  const key = `btNote:${isin}`;
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      setNote(localStorage.getItem(key) ?? "");
    } catch {
      setNote("");
    }
    setSaved(false);
  }, [key]);

  useEffect(() => {
    let stored = "";
    try {
      stored = localStorage.getItem(key) ?? "";
    } catch {
      /* storage unavailable */
    }
    if (note === stored) {
      setSaved(false);
      return;
    }
    setSaved(false);
    const t = setTimeout(() => {
      try {
        if (note.trim()) localStorage.setItem(key, note);
        else localStorage.removeItem(key);
        setSaved(true);
      } catch {
        /* storage unavailable */
      }
    }, 550);
    return () => clearTimeout(t);
  }, [note, key]);

  return (
    <section className="card stk-notes" id="stock-notes" aria-labelledby="notes-title">
      <div className="card-h">
        <h2 id="notes-title" className="card-title">
          Your notes
        </h2>
        <span className="row xsmall muted" aria-live="polite">
          {saved ? (
            <>
              <Check size={13} className="green" /> Saved
            </>
          ) : (
            "Autosaved on this device"
          )}
        </span>
      </div>
      <div className="card-pad">
        <label className="sr-only" htmlFor="stock-note-input">
          Notes for this stock
        </label>
        <textarea
          id="stock-note-input"
          className="input stk-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why is this setup on your radar? Write the base, the pivot and what would make you wrong…"
          aria-describedby="stock-note-hint"
        />
        <div className="spread stk-note-foot">
          <span id="stock-note-hint" className="xsmall faint">
            Private to this browser. Not synced, not shared.
          </span>
          {note ? (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setNote("")}>
              <Trash2 size={12} /> Clear
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
