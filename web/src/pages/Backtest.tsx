import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Info, RotateCw } from "lucide-react";
import { PageHead } from "../components/ui";
import { getJSON, postJSON } from "../lib/api";
import { useFetch } from "../lib/hooks";
import type { BacktestResult, ScreenInfo } from "../types";
import {
  BENCHMARKS,
  DEFAULT_SETTINGS,
  SettingsRail,
  periodRange,
  settingsSignature,
  validateSettings,
  type BacktestSettings,
} from "../components/backtest/SettingsRail";
import { ResultSummary, monthYear } from "../components/backtest/ResultSummary";
import { EquityPanel } from "../components/backtest/EquityPanel";
import { TradesTable } from "../components/backtest/TradesTable";
import { ExplainerDialog } from "../components/backtest/ExplainerDialog";
import "../styles/backtest.css";

interface ScreensResponse {
  ok: boolean;
  screens: ScreenInfo[];
  house?: { screen: string; label: string; trades: number };
}

function isResult(x: unknown): x is BacktestResult {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.final === "number" && Array.isArray(o.curve) && Array.isArray(o.tradeRows);
}

function extractResult(payload: unknown): BacktestResult | null {
  if (isResult(payload)) return payload;
  if (payload && typeof payload === "object") {
    const o = payload as Record<string, unknown>;
    for (const key of ["result", "house", "baseline", "default"]) {
      if (isResult(o[key])) return o[key] as BacktestResult;
    }
  }
  return null;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

async function requestRun(s: BacktestSettings, toISO: string): Promise<BacktestResult> {
  const range = periodRange(s.period, toISO);
  const body = {
    screen: s.screen,
    stop: s.stop,
    exit: s.exit,
    cost: s.cost,
    capital: Math.round(s.capital),
    positions: s.positions,
    risk: s.risk,
    sizing: s.sizing,
    cap: s.cap,
    turnover: s.turnover,
    benchmark: s.benchmark,
    ...range,
  };
  const payload = await postJSON<unknown>("/api/backtest/run", body);
  const result = extractResult(payload);
  if (!result) throw new Error("The backtest service returned an empty result.");
  return result;
}

function sameSettings(a: BacktestSettings, b: BacktestSettings): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function ResultsSkeleton() {
  return (
    <div className="bt-skeletons" aria-hidden="true">
      <div className="card bt-skel-sum">
        <div className="skel" style={{ height: 12, width: 180 }} />
        <div className="skel" style={{ height: 46, width: "52%", margin: "14px 0" }} />
        <div className="skel" style={{ height: 14, width: 220 }} />
        <div className="bt-skel-row">
          {Array.from({ length: 4 }).map((_, i) => (
            <div className="skel" key={i} style={{ height: 74 }} />
          ))}
        </div>
        <div className="bt-skel-row seven">
          {Array.from({ length: 7 }).map((_, i) => (
            <div className="skel" key={i} style={{ height: 46 }} />
          ))}
        </div>
      </div>
      <div className="card bt-skel-chart">
        <div className="skel" style={{ height: 16, width: 150 }} />
        <div className="skel" style={{ height: 290, marginTop: 16 }} />
      </div>
      <div className="card bt-skel-table">
        {Array.from({ length: 6 }).map((_, i) => (
          <div className="skel" key={i} style={{ height: 38, marginBottom: 8 }} />
        ))}
      </div>
    </div>
  );
}

export default function Backtest() {
  const screens = useFetch<ScreensResponse>("/api/screens");
  const [settings, setSettings] = useState<BacktestSettings>(DEFAULT_SETTINGS);
  const [applied, setApplied] = useState<BacktestSettings>(DEFAULT_SETTINGS);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [explain, setExplain] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [bootKey, setBootKey] = useState(0);

  const reqId = useRef(0);
  const booted = useRef(false);
  const lastSig = useRef<string | null>(null);
  const resultRef = useRef<BacktestResult | null>(null);
  resultRef.current = result;
  const howRef = useRef<HTMLButtonElement>(null);

  const closeExplain = useCallback(() => {
    setExplain(false);
    howRef.current?.focus();
  }, []);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const errors = validateSettings(settings);
  const dirty = !sameSettings(settings, applied);
  const benchmarkLabel =
    BENCHMARKS.find((b) => b.key === settings.benchmark)?.label ?? "Nifty 500";

  const runWith = useCallback(async (next: BacktestSettings) => {
    if (Object.keys(validateSettings(next)).length) return;
    const id = ++reqId.current;
    setRunning(true);
    setRunError(null);
    try {
      const r = await requestRun(next, resultRef.current?.to ?? todayISO());
      if (id !== reqId.current) return;
      setResult(r);
      setApplied(next);
      lastSig.current = settingsSignature(next);
      setLoading(false);
    } catch (e) {
      if (id === reqId.current) setRunError(errMsg(e));
    } finally {
      if (id === reqId.current) setRunning(false);
    }
  }, []);

  const runRef = useRef(runWith);
  runRef.current = runWith;

  /* initial load: house result first, then a fresh run */
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    booted.current = false;

    (async () => {
      let r: BacktestResult | null = null;
      try {
        r = extractResult(await getJSON<unknown>("/api/backtest/house"));
      } catch {
        /* house endpoint may not exist yet — fall through to a run */
      }
      if (r && r.screen && r.screen !== DEFAULT_SETTINGS.screen) r = null;
      if (!r) {
        try {
          r = await requestRun(DEFAULT_SETTINGS, todayISO());
        } catch (e) {
          if (alive) {
            setError(errMsg(e));
            setLoading(false);
          }
          return;
        }
      }
      if (!alive) return;
      const initial = {
        ...DEFAULT_SETTINGS,
        screen: r.screen || DEFAULT_SETTINGS.screen,
        capital: typeof r.capital === "number" && r.capital > 0 ? r.capital : DEFAULT_SETTINGS.capital,
      };
      setSettings(initial);
      setApplied(initial);
      setResult(r);
      lastSig.current = settingsSignature(initial);
      booted.current = true;
      setLoading(false);
    })();

    return () => {
      alive = false;
    };
  }, [bootKey]);

  /* select changes re-run automatically; numeric edits wait for the button */
  const sig = settingsSignature(settings);
  useEffect(() => {
    if (!booted.current) return;
    if (sig === lastSig.current) return;
    const t = setTimeout(() => {
      void runRef.current(settingsRef.current);
    }, 420);
    return () => clearTimeout(t);
  }, [sig]);

  const windowLabel = result ? `${monthYear(result.from)} – ${monthYear(result.to)}` : null;

  return (
    <div className="page wrap bt-page">
      <PageHead
        eyebrow="Research"
        title="Backtest"
        lead="Any screen, replayed across the record the way a real person would have traded it."
        right={
          <button type="button" className="btn bt-how" onClick={() => setExplain(true)} ref={howRef}>
            How this backtest works <ArrowRight size={14} />
          </button>
        }
      />

      <div className="bt-layout">
        <SettingsRail
          settings={settings}
          onChange={setSettings}
          onRun={() => void runWith(settings)}
          running={running}
          screens={screens.data?.screens ?? []}
          screensLoading={screens.loading}
          errors={errors}
          windowLabel={windowLabel}
          railOpen={railOpen}
          onToggleRail={() => setRailOpen((v) => !v)}
          dirty={dirty}
        />

        <div className="bt-results" aria-busy={running || loading}>
          {loading ? (
            <ResultsSkeleton />
          ) : error && !result ? (
            <div className="card bt-error" role="alert">
              <AlertTriangle size={22} className="bt-error-icon" />
              <h2>The replay could not run</h2>
              <p className="sub">
                The backtest service did not answer. {error}. Your settings are safe — try again.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setBootKey((k) => k + 1)}>
                <RotateCw size={14} /> Try again
              </button>
            </div>
          ) : result ? (
            <>
              <div className="bt-results-head">
                <div className="bt-results-meta">
                  <span className="eyebrow">Results</span>
                  <span>
                    <b>{result.label}</b> · {windowLabel}
                  </span>
                </div>
                <span
                  className={`bt-status${running ? " running" : dirty ? " dirty" : ""}`}
                  role="status"
                >
                  {running
                    ? "Replaying the record…"
                    : dirty
                      ? "Settings changed"
                      : "Rules applied"}
                </span>
              </div>

              {runError && (
                <div className="notice bt-run-error" role="alert">
                  <AlertTriangle size={15} />
                  <span>
                    The last run failed: {runError}. The results below are from the previous run.{" "}
                    <button type="button" className="link" onClick={() => void runWith(settings)}>
                      Retry
                    </button>
                  </span>
                </div>
              )}

              <ResultSummary result={result} />

              <EquityPanel
                result={result}
                benchmark={settings.benchmark}
                benchmarkLabel={benchmarkLabel}
                onBenchmark={(key) => setSettings((s) => ({ ...s, benchmark: key }))}
                benchmarks={BENCHMARKS}
              />

              <TradesTable result={result} stop={settings.stop} />

              <div className="bt-notes">
                <div className="notice">
                  <Info size={14} />
                  <span>
                    <b>Hypothetical, not advice.</b> The engine applies fixed rules to historical NSE
                    prices. It does not know about taxes, liquidity shocks, corporate actions or your
                    own discipline, so a real account would rarely match this exactly.
                  </span>
                </div>
                <div className="notice">
                  <Info size={14} />
                  <span>
                    <b>Public data, demo analysis.</b> Names, symbols, ISINs and prices come from the
                    Nifty 500 list and NSE end-of-day bars. The screens, stages and backtests are this
                    demo&rsquo;s own work, not an exchange product.{" "}
                    <Link to="/how-it-works" className="link">
                      Read the full method
                    </Link>
                    .
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <ExplainerDialog
        open={explain}
        onClose={closeExplain}
        result={result}
        settings={settings}
      />
    </div>
  );
}
