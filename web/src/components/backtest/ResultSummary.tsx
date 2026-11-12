import { ArrowDownRight, ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react";
import type { BacktestResult } from "../../types";
import { inr0, pct } from "../../lib/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthYear(iso: string): string {
  const y = iso.slice(0, 4);
  const m = Number(iso.slice(5, 7));
  return `${MONTHS[m - 1] ?? ""} ${y}`;
}

function toneClass(n: number): "up" | "down" | "" {
  if (n > 0) return "up";
  if (n < 0) return "down";
  return "";
}

export function ResultSummary({ result }: { result: BacktestResult }) {
  const cashDrag = Math.max(0, 100 - result.exposure);
  const benchEnd = result.curve.length ? result.curve[result.curve.length - 1].bench : 0;
  const benchMultiple = result.curve.length ? benchEnd / (result.curve[0].bench || 1) : 0;

  return (
    <section className="card bt-sum" aria-labelledby="bt-sum-title">
      <div className="bt-sum-top">
        <div className="bt-sum-main">
          <div className="bt-sum-kicker num">
            {inr0(result.capital)} invested · {monthYear(result.from)}
          </div>
          <h2 className="bt-final" id="bt-sum-title">
            {inr0(result.final)}
          </h2>
          <div className="bt-sum-sub">
            <span className="bt-multiple num">{result.multiple.toFixed(2)}×</span>
            <span className="muted">
              on the {result.label} screen · through {monthYear(result.to)}
            </span>
          </div>
        </div>
        <div className="bt-sum-side">
          <div className="bt-sum-side-label">Benchmark, same money</div>
          <div className="bt-sum-side-val num">
            {benchMultiple ? `${benchMultiple.toFixed(2)}×` : "—"}
          </div>
          <div className="bt-sum-side-note">
            {benchMultiple ? `${pct((benchMultiple - 1) * 100, 1)} over the window` : "Not available"}
          </div>
        </div>
      </div>

      <div className="bt-stats4">
        <div className="bt-stat4">
          <div className="bt-stat4-k">
            CAGR <TrendingUp size={12} />
          </div>
          <div className={`bt-stat4-v num ${toneClass(result.cagr)}`}>{pct(result.cagr, 1)}</div>
          <div className="bt-stat4-s">per year, compounded</div>
        </div>
        <div className="bt-stat4">
          <div className="bt-stat4-k">
            Best year <ArrowUpRight size={12} />
          </div>
          <div className={`bt-stat4-v num ${toneClass(result.bestYear.pct)}`}>
            {pct(result.bestYear.pct, 1)}
          </div>
          <div className="bt-stat4-s">{result.bestYear.year}</div>
        </div>
        <div className="bt-stat4">
          <div className="bt-stat4-k">
            Worst year <ArrowDownRight size={12} />
          </div>
          <div className={`bt-stat4-v num ${toneClass(result.worstYear.pct)}`}>
            {pct(result.worstYear.pct, 1)}
          </div>
          <div className="bt-stat4-s">{result.worstYear.year}</div>
        </div>
        <div className="bt-stat4">
          <div className="bt-stat4-k">
            Worst fall <TrendingDown size={12} />
          </div>
          <div className="bt-stat4-v num down">−{result.maxDD.toFixed(1)}%</div>
          <div className="bt-stat4-s">peak to trough</div>
        </div>
      </div>

      <div className="bt-strip">
        <div className="bt-strip-item">
          <span className="bt-strip-k">Trades</span>
          <b className="num">{result.trades.toLocaleString("en-IN")}</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Win rate</span>
          <b className="num">{result.winRate.toFixed(1)}%</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Avg win</span>
          <b className={`num ${toneClass(result.avgWin)}`}>{pct(result.avgWin, 1)}</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Avg loss</span>
          <b className={`num ${toneClass(result.avgLoss)}`}>{pct(result.avgLoss, 1)}</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Avg trade</span>
          <b className={`num ${toneClass(result.avgTrade)}`}>{pct(result.avgTrade, 2)}</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Profit factor</span>
          <b className="num">{result.profitFactor.toFixed(2)}×</b>
        </div>
        <div className="bt-strip-item">
          <span className="bt-strip-k">Time invested</span>
          <b className="num">{result.exposure.toFixed(1)}%</b>
        </div>
      </div>

      <p className="bt-explain">
        From <b>{monthYear(result.from)}</b> to <b>{monthYear(result.to)}</b> the screen put on{" "}
        <b>{result.trades.toLocaleString("en-IN")} trades</b>. {inr0(result.capital)} compounded into{" "}
        <b>{inr0(result.final)}</b> — {result.multiple.toFixed(2)}× the starting pot, or{" "}
        {result.cagr.toFixed(1)}% a year. The account was in cash {cashDrag.toFixed(1)}% of the time;
        that cash drag, plus the {result.winRate.toFixed(0)}% win rate, is why the result depends on a
        small number of large winners, not on being right every time.
      </p>
    </section>
  );
}
