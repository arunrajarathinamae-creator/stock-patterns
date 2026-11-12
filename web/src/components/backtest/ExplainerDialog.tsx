import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, X } from "lucide-react";
import type { BacktestSettings } from "./SettingsRail";
import { EXITS } from "./SettingsRail";
import { inr0, pct } from "../../lib/api";
import type { BacktestResult } from "../../types";

const STEPS = [
  {
    k: "01",
    title: "One screen, replayed",
    body: "Every session is rebuilt from only the prices that existed that morning. A stock had to qualify for the screen that day — not as it looks today.",
  },
  {
    k: "02",
    title: "Entry, as it breaks out",
    body: "When a qualified stock clears its pivot on expanding volume, the account buys it on the next session. Position size comes from your risk, cap and turnover limits.",
  },
  {
    k: "03",
    title: "Exits, whichever comes first",
    body: "The stop and the trend rule race. The first close beyond either ends the trade. No averaging down, no second chances.",
  },
  {
    k: "04",
    title: "Costs, cash and compounding",
    body: "Every order pays brokerage and slippage. Money not in a position sits in cash, so the result includes the drag of waiting for setups.",
  },
  {
    k: "05",
    title: "What it cannot know",
    body: "This is real NSE daily history. It cannot model your discipline, taxes or the size you could actually trade.",
  },
];

export function ExplainerDialog({
  open,
  onClose,
  result,
  settings,
}: {
  open: boolean;
  onClose: () => void;
  result: BacktestResult | null;
  settings: BacktestSettings;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const exitLabel = EXITS.find((x) => x.key === settings.exit)?.label ?? "Your exit rule";

  return createPortal(
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div
        className="modal bt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bt-how-title"
        aria-describedby="bt-how-intro"
      >
        <div className="bt-modal-h">
          <div>
            <div className="eyebrow">The method</div>
            <h2 className="bt-modal-title" id="bt-how-title">
              How this backtest works
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Close explainer"
            ref={closeRef}
          >
            <X size={18} />
          </button>
        </div>
        <div className="bt-modal-body">
          <p className="bt-modal-intro" id="bt-how-intro">
            A backtest is a rule-following machine. It answers one question: if a person had run this
            screen every day, with these rules and this account, what would have happened?
          </p>
          <div className="bt-steps">
            {STEPS.map((s) => (
              <div className="bt-step" key={s.k}>
                <span className="bt-step-k num">{s.k}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              </div>
            ))}
          </div>
          {result && (
            <div className="bt-modal-current">
              <div>
                <span className="xsmall muted">This run</span>
                <b>
                  {result.label} · {settings.stop}% stop
                </b>
                <span className="xsmall muted">
                  {exitLabel.toLowerCase()} · {inr0(settings.capital)} start
                </span>
              </div>
              <div className="bt-modal-current-r">
                <b className="num">{result.multiple.toFixed(2)}×</b>
                <span className="xsmall muted">
                  {pct(result.cagr, 1)} a year over {result.trades} trades
                </span>
              </div>
            </div>
          )}
          <div className="bt-modal-note">
            Hypothetical results on historical NSE data. Not investment advice, and not a promise that a
            screen keeps working.
          </div>
        </div>
        <div className="bt-modal-foot">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
