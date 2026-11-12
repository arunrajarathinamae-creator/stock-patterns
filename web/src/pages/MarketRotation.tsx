import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import { PageHead } from "../components/ui";
import { RotationScatter, QUADRANT_META, quadrantOf, type RotationPoint, type Quadrant } from "../components/market/RotationScatter";
import {
  ErrorState,
  MomArrow,
  NoteStrip,
  PeriodTabs,
  Sparkline,
  TableSkeleton,
  readParam,
  writeParams,
} from "../components/market/shared";
import type { RotationResponse, SectorsResponse } from "../components/market/types";
import { RsMeter } from "../components/StockCard";
import { useFetch } from "../lib/hooks";
import { signed, slug } from "../lib/api";
import "../styles/market.css";

const WINDOWS = ["1W", "1M", "3M", "6M"] as const;
type Win = (typeof WINDOWS)[number];

function validWindow(v: string | null): Win {
  return v && (WINDOWS as readonly string[]).includes(v) ? (v as Win) : "1M";
}

export default function MarketRotation() {
  const [win, setWin] = useState<Win>(() => validWindow(readParam("window")));

  const rotation = useFetch<RotationResponse>(`/api/rotation?window=${encodeURIComponent(win)}`);
  const sectors = useFetch<SectorsResponse>(`/api/sectors?window=${encodeURIComponent(win)}`);

  function changeWindow(w: Win) {
    setWin(w);
    writeParams({ window: w === "1M" ? null : w });
  }

  const points: RotationPoint[] = useMemo(() => {
    const groups = sectors.data?.groups ?? [];
    if (groups.length) {
      return groups.map((g) => ({
        group: g.group,
        key: g.key,
        rs: g.rs,
        mom: g.mom,
        n: g.n,
      }));
    }
    return (rotation.data?.quadrants ?? []).map((g) => ({
      group: g.group,
      key: g.key,
      rs: g.rs,
      mom: g.mom,
      n: g.n,
    }));
  }, [rotation.data, sectors.data]);

  const tableRows = useMemo(() => {
    const groups = sectors.data?.groups ?? [];
    if (groups.length) return [...groups].sort((a, b) => b.rs - a.rs);
    return [...(rotation.data?.quadrants ?? [])]
      .map((g) => ({
        key: g.key,
        group: g.group,
        n: g.n,
        rs: g.rs,
        mom: g.mom,
        leaders: g.leaders ?? 0,
        breakouts: g.breakouts ?? 0,
        pctUp: g.pctUp ?? 0,
        trail: g.trail ?? [],
      }))
      .sort((a, b) => b.rs - a.rs);
  }, [sectors.data, rotation.data]);

  const loading = sectors.loading && !sectors.data;
  const bothFailed = Boolean(rotation.error && sectors.error);
  const counts = points.reduce(
    (acc, p) => {
      acc[quadrantOf(p)] += 1;
      return acc;
    },
    { leading: 0, improving: 0, weakening: 0, lagging: 0 } as Record<Quadrant, number>,
  );

  return (
    <div className="page wrap">
      <PageHead
        eyebrow="Market"
        title="Sector rotation"
        lead="Where money is moving. Every industry group is plotted by relative strength and momentum, so leadership changes show up before the headlines."
      />

      <div className="mkt-toolbar">
        <span className="mkt-toolbar-label">Window</span>
        <PeriodTabs
          ariaLabel="Rotation window"
          value={win}
          onChange={changeWindow}
          items={WINDOWS.map((w) => ({ value: w, label: w }))}
        />
        <span className="grow" />
        <span className="xsmall muted">RS and momentum are measured over the selected window</span>
      </div>

      {loading && (
        <>
          <div className="card" style={{ padding: 16 }} aria-hidden="true">
            <div className="skel" style={{ height: 430 }} />
          </div>
          <div style={{ marginTop: 14 }}>
            <TableSkeleton rows={9} cols={7} />
          </div>
        </>
      )}

      {!loading && bothFailed && (
        <ErrorState
          title="Rotation data is unavailable"
          message={rotation.error || sectors.error}
          onRetry={() => {
            rotation.reload();
            sectors.reload();
          }}
        />
      )}

      {!loading && !bothFailed && (
        <>
          {sectors.error && (
            <div className="notice mkt-note" style={{ marginBottom: 14 }}>
              <span>
                The sector feed did not respond, so this view is built from the rotation endpoint.{" "}
                <button
                  type="button"
                  className="link"
                  style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}
                  onClick={() => {
                    rotation.reload();
                    sectors.reload();
                  }}
                >
                  Retry both
                </button>
                .
              </span>
            </div>
          )}

          <div className="mkt-quad-summary" aria-label="Groups by quadrant">
            {(Object.keys(QUADRANT_META) as Quadrant[]).map((q) => (
              <div key={q} className="mkt-quad-chip card">
                <i style={{ background: QUADRANT_META[q].color }} />
                <span>
                  <b className="num">{counts[q]}</b> {QUADRANT_META[q].label.toLowerCase()}
                </span>
                <span className="xsmall muted">{QUADRANT_META[q].blurb}</span>
              </div>
            ))}
          </div>

          <div className="card mkt-rot-card">
            <div className="mkt-card-head">
              <div>
                <div className="card-title">The rotation map</div>
                <p className="xsmall muted" style={{ marginTop: 3 }}>
                  {win} window · x = relative strength rating (0–100), y = momentum · bubble size = number of stocks
                </p>
              </div>
              <span className="badge badge-muted">{points.length} groups</span>
            </div>
            <div className="mkt-rot-chart">
              {points.length ? (
                <RotationScatter points={points} />
              ) : (
                <div className="empty">
                  <div className="empty-title">No groups in this window</div>
                  <div className="sub">Try a different window as the data fills in.</div>
                </div>
              )}
            </div>
          </div>

          <div className="mkt-rot-bottom">
            <div className="card mkt-table-card">
              <div className="mkt-card-head">
                <div>
                  <div className="card-title">Ranked groups</div>
                  <p className="xsmall muted" style={{ marginTop: 3 }}>
                    Sorted by relative strength · click a group to filter its stocks
                  </p>
                </div>
                <Link to="/market/sectors" className="xsmall link">
                  Open sectors →
                </Link>
              </div>
              {tableRows.length === 0 ? (
                <div className="empty">
                  <div className="empty-title">No ranked groups yet</div>
                  <div className="sub">The API returned no group aggregates for this window.</div>
                </div>
              ) : (
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th scope="col">Group</th>
                        <th scope="col">RS</th>
                        <th scope="col">Momentum</th>
                        <th className="r" scope="col">Leaders</th>
                        <th className="r" scope="col">Breakouts</th>
                        <th className="r" scope="col">% up</th>
                        <th scope="col">Trend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((g) => {
                        const key = g.key ?? slug(g.group);
                        return (
                          <tr key={g.group}>
                            <td>
                              <Link to={`/market/sectors?sector=${encodeURIComponent(key)}`} className="mkt-ind-link">
                                <b>{g.group}</b>
                                <span className="xsmall muted">{g.n} stocks</span>
                              </Link>
                            </td>
                            <td>
                              <RsMeter rs={g.rs} />
                            </td>
                            <td>
                              <MomArrow mom={g.mom} />
                            </td>
                            <td className="r num">{g.leaders ?? "—"}</td>
                            <td className="r num">{g.breakouts ?? "—"}</td>
                            <td className={`r num ${g.pctUp >= 50 ? "up" : "down"}`}>
                              {typeof g.pctUp === "number" ? `${Math.round(g.pctUp)}%` : "—"}
                            </td>
                            <td style={{ minWidth: 92 }}>
                              <Sparkline
                                values={g.trail ?? []}
                                height={26}
                                fill={false}
                                label={`${g.group} relative strength trend`}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <aside className="card card-pad mkt-howto">
              <div className="card-title">
                <Info size={14} style={{ display: "inline", marginRight: 5, verticalAlign: "-2px" }} />
                How to read this
              </div>
              <ul className="mkt-howto-list">
                <li>
                  <b>Relative strength (x-axis)</b> is the 1–99 rating of a group’s price performance
                  versus the liquid universe.
                </li>
                <li>
                  <b>Momentum (y-axis)</b> is the change in that rating over the window. Above zero means
                  RS is improving, not just high.
                </li>
                <li>
                  <b>Leading</b> groups sit top-right: strong and getting stronger. The other three
                  quadrants describe fading strength, early improvement and outright weakness.
                </li>
                <li>
                  <b>Bubble size</b> is the number of stocks in the group. A big leader matters more than a
                  three-stock blip.
                </li>
              </ul>
              <NoteStrip>
                Rotation is descriptive, not a signal to trade. Groups can sit in a quadrant for months,
                and this demo uses NSE end-of-day prices.
              </NoteStrip>
            </aside>
          </div>

          <div className="mkt-after-grid">
            <NoteStrip>
              {points.length} groups mapped for the {win} window. Use the keyboard list under the chart to
              step through every bubble, including ones hidden under their labels.
            </NoteStrip>
            <div className="card card-pad mkt-rot-foot">
              <div className="xsmall muted">
                Strongest group:{" "}
                <b style={{ color: "var(--ink)" }}>
                  {tableRows.length ? `${tableRows[0].group} · RS ${tableRows[0].rs}` : "—"}
                </b>
                {" · "}
                weakest:{" "}
                <b style={{ color: "var(--ink)" }}>
                  {tableRows.length
                    ? `${tableRows[tableRows.length - 1].group} · RS ${tableRows[tableRows.length - 1].rs}`
                    : "—"}
                </b>
                {tableRows.length ? ` · ${signed(tableRows[0].mom, 1)} momentum` : ""}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
