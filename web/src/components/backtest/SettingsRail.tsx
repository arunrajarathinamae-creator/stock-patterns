import { useEffect, useRef, useState } from "react";
import { ChevronDown, HelpCircle, Loader2, Play } from "lucide-react";
import type { ScreenInfo } from "../../types";
import { inr0 } from "../../lib/api";

/* ------------------------------------------------------------------ */
/* Model                                                              */
/* ------------------------------------------------------------------ */

export type Period = "all" | "3y" | "5y" | "10y";
export type ExitKey = "dma20" | "dma50" | "fixed20" | "trail";
export type SizingKey = "risk" | "equal";

export interface BacktestSettings {
  screen: string;
  period: Period;
  stop: number;
  exit: ExitKey;
  cost: number;
  capital: number;
  positions: number;
  risk: number;
  sizing: SizingKey;
  cap: number;
  turnover: number;
  benchmark: string;
}

export const DEFAULT_SETTINGS: BacktestSettings = {
  screen: "vcp",
  period: "all",
  stop: 8,
  exit: "dma50",
  cost: 0.25,
  capital: 1000000,
  positions: 10,
  risk: 1,
  sizing: "risk",
  cap: 30,
  turnover: 10,
  benchmark: "nifty500",
};

export const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "All history" },
  { key: "3y", label: "Last 3 years" },
  { key: "5y", label: "Last 5 years" },
  { key: "10y", label: "Last 10 years" },
];

export const EXITS: { key: ExitKey; label: string }[] = [
  { key: "dma20", label: "Close below the 20-day average" },
  { key: "dma50", label: "Close below the 50-day average" },
  { key: "fixed20", label: "Fixed 20% gain, then out" },
  { key: "trail", label: "Trailing stop from the high" },
];

export const BENCHMARKS: { key: string; label: string }[] = [
  { key: "nifty500", label: "Nifty 500" },
  { key: "nifty50", label: "Nifty 50" },
  { key: "sensex", label: "Sensex" },
];

export function defaultSizingLabel(sizing: SizingKey): string {
  return sizing === "risk" ? "By risk" : "Equal weight";
}

export function validateSettings(s: BacktestSettings): Record<string, string> {
  const e: Record<string, string> = {};
  if (!(s.stop >= 3 && s.stop <= 15)) e.stop = "Stop must be between 3% and 15%.";
  if (!(s.cost >= 0 && s.cost <= 2)) e.cost = "Costs must be between 0% and 2% per order.";
  if (!(s.capital >= 50000)) e.capital = "Start with at least ₹50,000.";
  if (!(s.positions >= 1 && s.positions <= 20)) e.positions = "Choose between 1 and 20 positions.";
  if (s.sizing === "risk" && !(s.risk >= 0.25 && s.risk <= 3))
    e.risk = "Risk must be between 0.25% and 3%.";
  if (!(s.cap >= 5 && s.cap <= 100)) e.cap = "Cap must be between 5% and 100%.";
  if (!(s.turnover >= 1 && s.turnover <= 100))
    e.turnover = "Turnover must be between 1% and 100%.";
  return e;
}

export function periodRange(
  period: Period,
  toISO: string,
): { from?: string; to?: string } {
  if (period === "all") return {};
  const years = period === "3y" ? 3 : period === "5y" ? 5 : 10;
  const year = Number(toISO.slice(0, 4)) - years;
  if (!Number.isFinite(year)) return {};
  return { from: `${year}${toISO.slice(4)}`, to: toISO };
}

export function settingsSignature(s: BacktestSettings): string {
  return [s.screen, s.period, s.exit, s.sizing, s.benchmark].join("|");
}

/* ------------------------------------------------------------------ */
/* Small field pieces                                                 */
/* ------------------------------------------------------------------ */

function HelpTip({ id, label, children }: { id: string; label: string; children: string }) {
  return (
    <span className="bt-help">
      <button
        type="button"
        className="bt-help-btn"
        aria-label={`About ${label}`}
        aria-describedby={id}
      >
        <HelpCircle size={12} />
      </button>
      <span className="bt-help-pop" id={id} role="tooltip">
        {children}
      </span>
    </span>
  );
}

interface NumProps {
  id: string;
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  prefix?: string;
  help: string;
  error?: string;
}

function NumField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  prefix,
  help,
  error,
}: NumProps) {
  const describedBy = [`${id}-help`, error ? `${id}-err` : ""].filter(Boolean).join(" ");
  return (
    <div className="bt-field">
      <div className="bt-field-top">
        <label htmlFor={id}>{label}</label>
        <HelpTip id={`${id}-help`} label={label}>
          {help}
        </HelpTip>
      </div>
      <div className={`bt-inputwrap${error ? " bad" : ""}`}>
        {prefix && <span className="bt-affix">{prefix}</span>}
        <input
          id={id}
          className="input bt-input"
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : ""}
          min={min}
          max={max}
          step={step}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {suffix && <span className="bt-affix bt-affix-r">{suffix}</span>}
      </div>
      {error ? (
        <p className="bt-err" id={`${id}-err`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function MoneyField({
  id,
  value,
  onChange,
  help,
  error,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  help: string;
  error?: string;
}) {
  const fmt = (n: number) => (Number.isFinite(n) && n > 0 ? n.toLocaleString("en-IN") : "");
  const [text, setText] = useState(() => fmt(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(fmt(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const describedBy = [`${id}-help`, error ? `${id}-err` : ""].filter(Boolean).join(" ");
  return (
    <div className="bt-field">
      <div className="bt-field-top">
        <label htmlFor={id}>Capital</label>
        <HelpTip id={`${id}-help`} label="capital">
          {help}
        </HelpTip>
      </div>
      <div className={`bt-inputwrap${error ? " bad" : ""}`}>
        <span className="bt-affix">₹</span>
        <input
          id={id}
          className="input bt-input num"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(e) => {
            const digits = e.target.value.replace(/[^\d]/g, "");
            const n = digits ? Number(digits) : 0;
            last.current = n;
            setText(digits);
            onChange(n);
          }}
          onBlur={() => setText(fmt(value))}
        />
      </div>
      <div className="bt-field-note num">{inr0(value)}</div>
      {error ? (
        <p className="bt-err" id={`${id}-err`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rail                                                               */
/* ------------------------------------------------------------------ */

interface Props {
  settings: BacktestSettings;
  onChange: (next: BacktestSettings) => void;
  onRun: () => void;
  running: boolean;
  screens: ScreenInfo[];
  screensLoading: boolean;
  errors: Record<string, string>;
  windowLabel: string | null;
  railOpen: boolean;
  onToggleRail: () => void;
  dirty: boolean;
}

export function SettingsRail({
  settings,
  onChange,
  onRun,
  running,
  screens,
  screensLoading,
  errors,
  windowLabel,
  railOpen,
  onToggleRail,
  dirty,
}: Props) {
  const [glossary, setGlossary] = useState(false);
  const set = <K extends keyof BacktestSettings>(key: K, value: BacktestSettings[K]) =>
    onChange({ ...settings, [key]: value });

  const screenList = screens.length
    ? screens.some((s) => s.key === settings.screen)
      ? screens
      : [
          {
            key: settings.screen,
            label: settings.screen.toUpperCase(),
            count: 0,
            desc: "",
            rule: "",
          },
          ...screens,
        ]
    : [{ key: "vcp", label: "VCP", count: 0, desc: "", rule: "" }];
  const activeScreen = screenList.find((s) => s.key === settings.screen);

  return (
    <aside className={`bt-rail${railOpen ? " open" : ""}`} aria-label="Backtest settings">
      <button
        type="button"
        className="bt-rail-toggle"
        aria-expanded={railOpen}
        aria-controls="bt-settings-body"
        onClick={onToggleRail}
      >
        <span className="bt-rail-toggle-l">
          <span className="eyebrow">Settings</span>
          <b>
            {activeScreen?.label ?? "Screen"} · {settings.positions} positions · {settings.stop}% stop
          </b>
        </span>
        <ChevronDown size={18} className="bt-rail-chev" />
      </button>

      <div className="bt-rail-body" id="bt-settings-body">
        <section className="bt-block">
          <div className="bt-block-h">
            <h2 className="bt-block-title">The screen</h2>
          </div>
          <div className="bt-field">
            <div className="bt-field-top">
              <label htmlFor="bt-screen">Screen</label>
            </div>
            <select
              id="bt-screen"
              className="select"
              value={settings.screen}
              disabled={screensLoading}
              aria-describedby="bt-screen-meta"
              onChange={(e) => set("screen", e.target.value)}
            >
              {screensLoading && <option value={settings.screen}>Loading screens…</option>}
              {screenList.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                  {s.count ? ` · ${s.count} names today` : ""}
                </option>
              ))}
            </select>
            <p className="bt-screen-meta" id="bt-screen-meta">
              {activeScreen?.desc || "Replays the screen's own rules over the whole record."}
            </p>
          </div>

          <div className="bt-field">
            <div className="bt-field-top">
              <label htmlFor="bt-period">Period</label>
            </div>
            <select
              id="bt-period"
              className="select"
              value={settings.period}
              aria-describedby="bt-period-meta"
              onChange={(e) => set("period", e.target.value as Period)}
            >
              {PERIODS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="bt-field-note" id="bt-period-meta">
              {windowLabel ? `Replays ${windowLabel}.` : "Replays the full record."}
            </p>
          </div>

          <div className="bt-meta-line">
            <span className="bt-meta-dot" aria-hidden="true" />
            Using 9 of this screen&rsquo;s settings
          </div>
        </section>

        <section className="bt-block">
          <div className="bt-block-h">
            <h2 className="bt-block-title">Your rules</h2>
          </div>

          <div className="bt-static-rule">
            <span className="bt-static-k">Entry</span>
            <span className="bt-static-v">
              As it breaks out
              <small>Buy the pivot on expanding volume.</small>
            </span>
            <span className="badge badge-accent">Fixed</span>
          </div>

          <NumField
            id="bt-stop"
            label="Stop"
            value={settings.stop}
            onChange={(n) => set("stop", n)}
            min={3}
            max={15}
            step={0.5}
            suffix="% below entry"
            help="Sell when price closes this far below your entry. Tighter stops cut losses but shake you out of good trades more often."
            error={errors.stop}
          />

          <div className="bt-field">
            <div className="bt-field-top">
              <label htmlFor="bt-exit">Exit</label>
            </div>
            <select
              id="bt-exit"
              className="select"
              value={settings.exit}
              onChange={(e) => set("exit", e.target.value as ExitKey)}
            >
              {EXITS.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label}
                </option>
              ))}
            </select>
            <p className="bt-field-note">
              Whichever comes first — the stop or the exit rule.
            </p>
          </div>

          <NumField
            id="bt-cost"
            label="Costs"
            value={settings.cost}
            onChange={(n) => set("cost", n)}
            min={0}
            max={2}
            step={0.05}
            suffix="% per order"
            help="Brokerage, slippage and taxes, charged on both the buy and the sell. The round trip costs twice this."
            error={errors.cost}
          />
        </section>

        <section className="bt-block">
          <div className="bt-block-h">
            <h2 className="bt-block-title">Your account</h2>
          </div>

          <MoneyField
            id="bt-capital"
            value={settings.capital}
            onChange={(n) => set("capital", n)}
            help="The starting pot. Every position is sized from this account value as it compounds."
            error={errors.capital}
          />

          <NumField
            id="bt-positions"
            label="Positions"
            value={settings.positions}
            onChange={(n) => set("positions", n)}
            min={1}
            max={20}
            suffix="max"
            help="The most stocks the account will hold at once. Fewer names means bigger single bets."
            error={errors.positions}
          />

          <div className="bt-field">
            <div className="bt-field-top">
              <span className="bt-label" id="bt-sizing-label">
                Sizing
              </span>
              <HelpTip id="bt-sizing-help" label="sizing">
                By risk divides your risk budget by the distance to the stop. Equal weight splits the
                account evenly across the maximum number of positions.
              </HelpTip>
            </div>
            <div
              className="bt-choices"
              role="radiogroup"
              aria-labelledby="bt-sizing-label"
              aria-describedby="bt-sizing-help"
            >
              <button
                type="button"
                role="radio"
                aria-checked={settings.sizing === "risk"}
                className={settings.sizing === "risk" ? "on" : ""}
                onClick={() => set("sizing", "risk")}
              >
                By risk {settings.sizing === "risk" ? `${settings.risk}%` : ""}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={settings.sizing === "equal"}
                className={settings.sizing === "equal" ? "on" : ""}
                onClick={() => set("sizing", "equal")}
              >
                Equal weight
              </button>
            </div>
          </div>

          {settings.sizing === "risk" && (
            <NumField
              id="bt-risk"
              label="Risk per trade"
              value={settings.risk}
              onChange={(n) => set("risk", n)}
              min={0.25}
              max={3}
              step={0.25}
              suffix="% of account"
              help="The most you will lose if the stop is hit. Position size = risk budget ÷ stop distance."
              error={errors.risk}
            />
          )}

          <NumField
            id="bt-cap"
            label="Cap"
            value={settings.cap}
            onChange={(n) => set("cap", n)}
            min={5}
            max={100}
            suffix="% in one name"
            help="No single stock may take more than this share of account value at entry."
            error={errors.cap}
          />

          <NumField
            id="bt-turnover"
            label="Turnover"
            value={settings.turnover}
            onChange={(n) => set("turnover", n)}
            min={1}
            max={100}
            suffix="% of daily turnover"
            help="A position cannot exceed this share of the stock's median daily traded value, so the test never assumes you can buy size the market never traded."
            error={errors.turnover}
          />
        </section>

        <div className="bt-run-wrap">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={onRun}
            disabled={running || Object.keys(errors).length > 0}
          >
            {running ? (
              <>
                <Loader2 size={16} className="bt-spin" /> Running…
              </>
            ) : (
              <>
                <Play size={15} /> Run again
              </>
            )}
          </button>
          {dirty && !running && (
            <p className="bt-dirty" role="status">
              Settings changed — run again to apply.
            </p>
          )}
          <button
            type="button"
            className="bt-glossary-toggle"
            aria-expanded={glossary}
            aria-controls="bt-glossary"
            onClick={() => setGlossary((g) => !g)}
          >
            {glossary ? "Hide the glossary" : "What do these settings mean?"}
            <ChevronDown size={13} className={glossary ? "flip" : ""} />
          </button>
          {glossary && (
            <dl className="bt-glossary" id="bt-glossary">
              <dt>Breakout</dt>
              <dd>The first close above the base&rsquo;s pivot, with volume confirming demand.</dd>
              <dt>Stop</dt>
              <dd>A hard exit below your entry. It caps the loss on any one trade.</dd>
              <dt>Exit</dt>
              <dd>The trend rule that ends a winner when the move stops working.</dd>
              <dt>Risk</dt>
              <dd>The share of the account you accept losing between entry and stop.</dd>
              <dt>Cash drag</dt>
              <dd>Return lost by sitting in cash while no valid setup is present.</dd>
              <dt>Profit factor</dt>
              <dd>Every rupee won divided by every rupee lost. Above 1 is profitable.</dd>
            </dl>
          )}
        </div>
      </div>
    </aside>
  );
}
