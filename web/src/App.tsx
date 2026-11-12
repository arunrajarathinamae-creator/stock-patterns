import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "./components/AppShell";

const Home = lazy(() => import("./pages/Home"));
const Screens = lazy(() => import("./pages/Screens"));
const Stock = lazy(() => import("./pages/Stock"));
const MarketBreadth = lazy(() => import("./pages/MarketBreadth"));
const MarketRotation = lazy(() => import("./pages/MarketRotation"));
const MarketSectors = lazy(() => import("./pages/MarketSectors"));
const MarketCompare = lazy(() => import("./pages/MarketCompare"));
const Indices = lazy(() => import("./pages/Indices"));
const Industry = lazy(() => import("./pages/Industry"));
const IndustryDetail = lazy(() => import("./pages/IndustryDetail"));
const Backtest = lazy(() => import("./pages/Backtest"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Watchlist = lazy(() => import("./pages/Watchlist"));
const About = lazy(() => import("./pages/About"));
const Legal = lazy(() => import("./pages/Legal"));
const NotFound = lazy(() => import("./pages/NotFound"));

const TITLES: [string, string][] = [
  ["/screens", "Screens"],
  ["/market/breadth", "Market breadth"],
  ["/market/rotation", "Sector rotation"],
  ["/market/sectors", "Sectors"],
  ["/market/compare", "Compare"],
  ["/indices", "Indices"],
  ["/industry", "Industries"],
  ["/backtest", "Backtest"],
  ["/how-it-works", "How it works"],
  ["/pricing", "Pricing"],
  ["/watchlist", "Watchlist"],
  ["/about", "About"],
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/refund-policy", "Refunds"],
];

function ScrollToTop() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) {
      target.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior });
    } else {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
    const match = TITLES.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
    document.title = match
      ? `${match[1]} · Stock Patterns`
      : pathname.startsWith("/stock/")
        ? "Stock detail · Stock Patterns"
        : "Stock Patterns — Screen the market, respect the risk";
  }, [pathname, search, hash]);
  return null;
}

function PageLoader() {
  return (
    <div className="page wrap" aria-busy="true" aria-label="Loading page">
      <div className="skel" style={{ height: 18, width: 110, marginBottom: 12 }} />
      <div className="skel" style={{ height: 34, width: "46%", marginBottom: 20 }} />
      <div className="cards-grid">
        <div className="skel" style={{ height: 330 }} />
        <div className="skel" style={{ height: 330 }} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppShell>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/screens" element={<Screens />} />
          <Route path="/stock/:isin" element={<Stock />} />
          <Route path="/market/breadth" element={<MarketBreadth />} />
          <Route path="/market/rotation" element={<MarketRotation />} />
          <Route path="/market/sectors" element={<MarketSectors />} />
          <Route path="/market/compare" element={<MarketCompare />} />
          <Route path="/indices" element={<Indices />} />
          <Route path="/industry" element={<Industry />} />
          <Route path="/industry/:key" element={<IndustryDetail />} />
          <Route path="/backtest" element={<Backtest />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/watchlist" element={<Watchlist />} />
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<Legal kind="terms" />} />
          <Route path="/privacy" element={<Legal kind="privacy" />} />
          <Route path="/refund-policy" element={<Legal kind="refunds" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
