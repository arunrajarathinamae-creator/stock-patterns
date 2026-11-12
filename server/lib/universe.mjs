// The fictional Indian-equity universe: sectors, industries, companies and
// index definitions. Everything is invented; any resemblance to real listed
// companies is coincidental.

import { makeRng, shuffled } from "./rng.mjs";

export const UNIVERSE_SIZE = 320;

export const SECTORS = [
  { name: "Financial Services", key: "financial-services" },
  { name: "Information Technology", key: "information-technology" },
  { name: "Healthcare", key: "healthcare" },
  { name: "Consumer Discretionary", key: "consumer-discretionary" },
  { name: "Consumer Staples", key: "consumer-staples" },
  { name: "Industrials", key: "industrials" },
  { name: "Materials", key: "materials" },
  { name: "Energy", key: "energy" },
  { name: "Utilities", key: "utilities" },
  { name: "Communication Services", key: "communication-services" },
  { name: "Real Estate", key: "real-estate" },
  { name: "Infrastructure", key: "infrastructure" },
  { name: "Textiles", key: "textiles" },
  { name: "Diversified", key: "diversified" },
];

export function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// label, sector, quota, suffixes used when deriving extra company names.
export const INDUSTRIES = [
  { label: "Private Sector Bank", sector: "Financial Services", quota: 18, suffixes: ["Bank", "Banking"] },
  { label: "Public Sector Bank", sector: "Financial Services", quota: 10, suffixes: ["Bank", "National Bank"] },
  { label: "NBFC", sector: "Financial Services", quota: 14, suffixes: ["Finance", "Capital", "Finserv"] },
  { label: "Insurance", sector: "Financial Services", quota: 7, suffixes: ["Insurance", "Assurance"] },
  { label: "Capital Markets", sector: "Financial Services", quota: 7, suffixes: ["Securities", "Capital", "Broking"] },
  { label: "IT Services", sector: "Information Technology", quota: 14, suffixes: ["Technologies", "Infotech", "Solutions", "Systems"] },
  { label: "Software Products", sector: "Information Technology", quota: 9, suffixes: ["Software", "Labs", "Logic"] },
  { label: "IT Hardware", sector: "Information Technology", quota: 4, suffixes: ["Hardware", "Systems", "Devices"] },
  { label: "Pharmaceuticals", sector: "Healthcare", quota: 14, suffixes: ["Pharma", "Labs", "Remedies"] },
  { label: "Hospitals", sector: "Healthcare", quota: 7, suffixes: ["Hospitals", "Healthcare", "Care"] },
  { label: "Diagnostics", sector: "Healthcare", quota: 6, suffixes: ["Diagnostics", "Labs", "Pathology"] },
  { label: "Medical Devices", sector: "Healthcare", quota: 4, suffixes: ["Medtech", "Devices", "Surgicals"] },
  { label: "Automobiles", sector: "Consumer Discretionary", quota: 9, suffixes: ["Motors", "Auto", "Vehicles"] },
  { label: "Auto Components", sector: "Consumer Discretionary", quota: 10, suffixes: ["Auto Parts", "Components", "Forge"] },
  { label: "Retail", sector: "Consumer Discretionary", quota: 7, suffixes: ["Retail", "Mart", "Stores"] },
  { label: "Hotels & Leisure", sector: "Consumer Discretionary", quota: 5, suffixes: ["Hotels", "Resorts", "Hospitality"] },
  { label: "FMCG", sector: "Consumer Staples", quota: 7, suffixes: ["FMCG", "Consumer", "Products"] },
  { label: "Food & Beverages", sector: "Consumer Staples", quota: 8, suffixes: ["Foods", "Beverages", "Dairy", "Tea"] },
  { label: "Personal Care", sector: "Consumer Staples", quota: 6, suffixes: ["Personal Care", "Care", "Beauty"] },
  { label: "Capital Goods", sector: "Industrials", quota: 10, suffixes: ["Industries", "Engineering", "Machines", "Tools"] },
  { label: "Electrical Equipment", sector: "Industrials", quota: 8, suffixes: ["Electricals", "Electric", "Switchgear"] },
  { label: "Engineering Services", sector: "Industrials", quota: 7, suffixes: ["Engineering", "Consultants", "Projects"] },
  { label: "Defence", sector: "Industrials", quota: 8, suffixes: ["Defence", "Aerospace", "Systems"] },
  { label: "Chemicals", sector: "Materials", quota: 12, suffixes: ["Chemicals", "Specialty", "Organics"] },
  { label: "Cement", sector: "Materials", quota: 8, suffixes: ["Cement", "Concrete"] },
  { label: "Metals & Mining", sector: "Materials", quota: 10, suffixes: ["Steel", "Metals", "Mining"] },
  { label: "Oil & Gas", sector: "Energy", quota: 8, suffixes: ["Oil", "Gas", "Petro"] },
  { label: "Power", sector: "Energy", quota: 9, suffixes: ["Power", "Energy", "Electric"] },
  { label: "Renewables", sector: "Energy", quota: 6, suffixes: ["Renewables", "Solar", "Wind"] },
  { label: "Utilities", sector: "Utilities", quota: 5, suffixes: ["Utilities", "Water", "Infra"] },
  { label: "Telecom", sector: "Communication Services", quota: 5, suffixes: ["Telecom", "Communications", "Networks"] },
  { label: "Media & Entertainment", sector: "Communication Services", quota: 8, suffixes: ["Media", "Studios", "Entertainment"] },
  { label: "Real Estate Developers", sector: "Real Estate", quota: 9, suffixes: ["Realty", "Estates", "Developers"] },
  { label: "Real Estate Services", sector: "Real Estate", quota: 4, suffixes: ["Properties", "Realty Services", "Spaces"] },
  { label: "Construction", sector: "Infrastructure", quota: 9, suffixes: ["Infra", "Construction", "Builders"] },
  { label: "Roads & Ports", sector: "Infrastructure", quota: 6, suffixes: ["Ports", "Roads", "Infra"] },
  { label: "Logistics", sector: "Infrastructure", quota: 7, suffixes: ["Logistics", "Cargo", "Transport"] },
  { label: "Textile Mills", sector: "Textiles", quota: 8, suffixes: ["Textiles", "Fabrics", "Mills"] },
  { label: "Garments", sector: "Textiles", quota: 5, suffixes: ["Garments", "Apparels", "Fashions"] },
  { label: "Conglomerates", sector: "Diversified", quota: 2, suffixes: ["Group", "Holdings", "Ventures"] },
];

const industryByLabel = new Map(INDUSTRIES.map((i) => [i.label, i]));
const sectorByName = new Map(SECTORS.map((s) => [s.name, s]));

// Hand-written seeds. mcap is deliberately not fixed here: it is assigned
// deterministically below so the market-cap distribution stays realistic.
const SEEDS = [
  ["Sahyadri Motors", "SAHYMOT", "Automobiles"],
  ["Bluepeak Bank", "BLUEPK", "Private Sector Bank"],
  ["Cauvery Chemicals", "CAUVCHM", "Chemicals"],
  ["Indus Robotics", "INDROB", "Capital Goods"],
  ["Zenith Labs", "ZENLAB", "Pharmaceuticals"],
  ["Deccan Steel", "DECSTE", "Metals & Mining"],
  ["Meridian Software", "MERISO", "Software Products"],
  ["Konark Cement", "KONCEM", "Cement"],
  ["Vaayu Renewables", "VAAYRN", "Renewables"],
  ["Suryoday Finance", "SURFIN", "NBFC"],
  ["Northstar Insurance", "NORINS", "Insurance"],
  ["Peninsular Bank", "PENBNK", "Private Sector Bank"],
  ["Ganga FMCG", "GANFMC", "FMCG"],
  ["Himalaya Foods", "HIMFOO", "Food & Beverages"],
  ["Astra Defence", "ASTDEF", "Defence"],
  ["Vindhya Power", "VINPWR", "Power"],
  ["Pallava Textiles", "PALTEX", "Textile Mills"],
  ["Coromandel Retail", "CORRET", "Retail"],
  ["Sahana Hotels", "SAHHOT", "Hotels & Leisure"],
  ["Nandi Auto Parts", "NANAUT", "Auto Components"],
  ["Trident Digital", "TRIDIG", "Media & Entertainment"],
  ["Sparsh Telecom", "SPATEL", "Telecom"],
  ["Arkavathi Hospitals", "ARKHOS", "Hospitals"],
  ["Medha Diagnostics", "MEDDIA", "Diagnostics"],
  ["Vajra Electricals", "VAJELE", "Electrical Equipment"],
  ["Shakti Engineering", "SHAENG", "Engineering Services"],
  ["Kalpataru Infra", "KALINF", "Construction"],
  ["Bluewave Logistics", "BLULOG", "Logistics"],
  ["Coastal Ports", "COAPOR", "Roads & Ports"],
  ["Anantha Realty", "ANAREA", "Real Estate Developers"],
  ["Skyline Estates", "SKYEST", "Real Estate Developers"],
  ["Prajna Software", "PRASOF", "Software Products"],
  ["Chitra IT Services", "CHTITS", "IT Services"],
  ["Nova IT Solutions", "NOVITS", "IT Services"],
  ["Vidyut Hardware", "VIDHAR", "IT Hardware"],
  ["Sahyadri Bank", "SAHBNK", "Private Sector Bank"],
  ["Amba Capital", "AMBCAP", "Capital Markets"],
  ["Kiran Securities", "KIRSEC", "Capital Markets"],
  ["Sahyadri Insurance", "SAHINS", "Insurance"],
  ["Sanjeevani Pharma", "SANPHA", "Pharmaceuticals"],
  ["Nirmal Medical", "NIRMED", "Medical Devices"],
  ["Vasant Personal Care", "VASPER", "Personal Care"],
  ["Sattvik Foods", "SATFOO", "Food & Beverages"],
  ["Paavan FMCG", "PAAFMC", "FMCG"],
  ["Uttara Utilities", "UTTUTL", "Utilities"],
  ["Dhruva Gas", "DHRGAS", "Oil & Gas"],
  ["Prakash Oil", "PRAOIL", "Oil & Gas"],
  ["Himagiri Media", "HIMMED", "Media & Entertainment"],
  ["Tarang Digital", "TARDIG", "Media & Entertainment"],
  ["Ratnakar Textiles", "RATTEX", "Textile Mills"],
  ["Mehra Garments", "MEHGAR", "Garments"],
  ["Bahubali Conglomerate", "BAHCON", "Conglomerates"],
  ["Sarvam Trading", "SARTRA", "Conglomerates"],
  ["Kanchan Cement", "KANCEM", "Cement"],
  ["Nilgiri Tea", "NILTEA", "Food & Beverages"],
  ["Mysore Machine Tools", "MYSMAC", "Capital Goods"],
  ["Coimbatore Motors", "COIMOT", "Automobiles"],
  ["Surya Auto Systems", "SURAUT", "Auto Components"],
  ["Vanashree Chemicals", "VANCHM", "Chemicals"],
  ["Arunodaya Bank", "ARUBNK", "Public Sector Bank"],
  ["Kaveri Bank", "KAVBNK", "Public Sector Bank"],
  ["Nakshatra Defence", "NAKDEF", "Defence"],
  ["Trishul Aerospace", "TRIAER", "Defence"],
  ["Sahyadri Pharma", "SAHPHA", "Pharmaceuticals"],
  ["Veda Chemicals", "VEDCHM", "Chemicals"],
  ["Omkar Electricals", "OMKELE", "Electrical Equipment"],
];

const PREFIXES = [
  "Aadya", "Aarohi", "Abhaya", "Advika", "Akanksha", "Ameya", "Anandi", "Anvaya",
  "Aranya", "Arjun", "Ashoka", "Avani", "Bhavya", "Chandan", "Chetak", "Daksha",
  "Damodar", "Devika", "Ekaa", "Gaurika", "Girija", "Hari", "Isha", "Jaya",
  "Kalyani", "Kavya", "Kirti", "Lalit", "Madhav", "Maitri", "Manasa", "Naina",
  "Nandini", "Navya", "Neelam", "Ojas", "Pallavi", "Parth", "Prisha", "Raghav",
  "Rohan", "Rudra", "Saanvi", "Samarth", "Sarayu", "Shaan", "Shivam", "Siddhi",
  "Sparsh", "Tanvi", "Tara", "Tejas", "Udai", "Uma", "Varun", "Vedant", "Vihaan",
  "Vinay", "Yash", "Zara", "Aarav", "Ishaan", "Kabir", "Kiara", "Myra", "Nevaan",
];

const LARGE_CAP_INDUSTRIES = new Set([
  "Private Sector Bank", "IT Services", "FMCG", "Oil & Gas", "Telecom",
  "Insurance", "Metals & Mining", "Power", "Automobiles", "Pharmaceuticals",
  "NBFC", "Capital Goods",
]);

function makeSymbol(name, used) {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  let base = ((words[0] || "IND").slice(0, 4) + (words[1] || "LTD").slice(0, 3)).replace(/[^A-Z0-9]/g, "");
  if (base.length < 4) base = (base + "XIND").slice(0, 4);
  base = base.slice(0, 10);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  for (let k = 0; k < 26; k++) {
    const candidate = (base.slice(0, 9) + String.fromCharCode(65 + k)).slice(0, 10);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  for (let k = 0; k < 999; k++) {
    const candidate = (base.slice(0, 7) + String(k).padStart(3, "0")).slice(0, 10);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  throw new Error("Could not create a unique symbol");
}

function makeIsin(sym, used) {
  const rng = makeRng(`isin:${sym}`);
  for (let attempt = 0; attempt < 40; attempt++) {
    let body = "";
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    for (let i = 0; i < 9; i++) body += alphabet[Math.floor(rng() * alphabet.length)];
    const isin = `INE${body}`;
    if (!used.has(isin)) {
      used.add(isin);
      return isin;
    }
  }
  throw new Error("Could not create a unique ISIN");
}

function assignMarketCaps(stocks) {
  for (const s of stocks) {
    const rng = makeRng(`mcap:${s.isin}`);
    const big = LARGE_CAP_INDUSTRIES.has(s.industry);
    const pLarge = big ? 0.3 : 0.09;
    const roll = rng();
    let mcap;
    if (roll < pLarge) {
      mcap = 60000 * Math.exp(rng() * Math.log(900000 / 60000));
    } else if (roll < pLarge + 0.33) {
      mcap = 8000 * Math.exp(rng() * Math.log(60000 / 8000));
    } else {
      mcap = 420 * Math.exp(rng() * Math.log(8200 / 420));
    }
    s.mcap = Math.round(mcap);
  }
  const ranked = stocks.slice().sort((a, b) => b.mcap - a.mcap);
  ranked.forEach((s, i) => {
    s.mcapRank = i + 1;
    s.band = i < 180 ? "fo" : i < 270 ? "20% band" : "5% band";
  });
}

function assignStages(stocks) {
  const targets = [];
  const counts = { forming: 69, fresh: 12, climbing: 18, played: 35, base: 186 };
  for (const [stage, n] of Object.entries(counts)) {
    for (let i = 0; i < n; i++) targets.push(stage);
  }
  const rng = makeRng("stage-assignment-v1");
  const shuffledTargets = shuffled(rng, targets);
  stocks.forEach((s, i) => {
    s.stage = shuffledTargets[i] || "base";
  });
}

export function buildUniverse() {
  const usedSyms = new Set();
  const usedNames = new Set();
  const usedIsins = new Set();
  const stocks = [];

  for (const [name, sym, industryLabel] of SEEDS) {
    const industry = industryByLabel.get(industryLabel);
    if (!industry) throw new Error(`Unknown seed industry: ${industryLabel}`);
    const sector = sectorByName.get(industry.sector);
    usedSyms.add(sym);
    usedNames.add(name.toLowerCase());
    stocks.push({
      isin: makeIsin(sym, usedIsins),
      sym,
      name,
      sector: sector.name,
      sectorKey: sector.key,
      industry: industry.label,
      industryKey: slug(industry.label),
      mcap: 0,
      band: "fo",
      mcapRank: 0,
      stage: "base",
    });
  }

  // Fill each industry up to its quota with derived, plausible names.
  for (const industry of INDUSTRIES) {
    const existing = stocks.filter((s) => s.industry === industry.label).length;
    const needed = Math.max(0, industry.quota - existing);
    let prefixPos = Math.floor(makeRng(`prefix:${industry.label}`)() * PREFIXES.length);
    let suffixPos = 0;
    let added = 0;
    let guard = 0;
    while (added < needed && guard < 4000) {
      guard++;
      const prefix = PREFIXES[prefixPos % PREFIXES.length];
      const suffix = industry.suffixes[suffixPos % industry.suffixes.length];
      prefixPos++;
      if (prefixPos % PREFIXES.length === 0) suffixPos++;
      const name = `${prefix} ${suffix}`;
      if (usedNames.has(name.toLowerCase())) continue;
      const sym = makeSymbol(name, usedSyms);
      usedNames.add(name.toLowerCase());
      const sector = sectorByName.get(industry.sector);
      stocks.push({
        isin: makeIsin(sym, usedIsins),
        sym,
        name,
        sector: sector.name,
        sectorKey: sector.key,
        industry: industry.label,
        industryKey: slug(industry.label),
        mcap: 0,
        band: "fo",
        mcapRank: 0,
        stage: "base",
      });
      added++;
    }
    if (added < needed) throw new Error(`Could not fill industry ${industry.label}`);
  }

  if (stocks.length !== UNIVERSE_SIZE) {
    throw new Error(`Universe size ${stocks.length} != ${UNIVERSE_SIZE}`);
  }

  assignMarketCaps(stocks);
  assignStages(stocks);
  return stocks;
}

/* ------------------------------------------------------------------ */
/* Index definitions                                                   */
/* ------------------------------------------------------------------ */

const BROAD = [
  { code: "NIFTY50", name: "Nifty 50", kind: "broad", level: 26180, pick: "top", from: 1, to: 50 },
  { code: "NIFTYNEXT50", name: "Nifty Next 50", kind: "broad", level: 71400, pick: "top", from: 51, to: 100 },
  { code: "NIFTY100", name: "Nifty 100", kind: "broad", level: 27350, pick: "top", from: 1, to: 100 },
  { code: "NIFTY200", name: "Nifty 200", kind: "broad", level: 16900, pick: "top", from: 1, to: 200 },
  { code: "NIFTY500", name: "Nifty 500", kind: "broad", level: 23600, pick: "all" },
  { code: "NIFTYMIDCAP100", name: "Nifty Midcap 100", kind: "broad", level: 58200, pick: "top", from: 101, to: 200 },
  { code: "NIFTYMIDCAP150", name: "Nifty Midcap 150", kind: "broad", level: 21400, pick: "top", from: 101, to: 250 },
  { code: "NIFTYSMLCAP100", name: "Nifty Smallcap 100", kind: "broad", level: 17600, pick: "top", from: 201, to: 300 },
  { code: "NIFTYSMLCAP250", name: "Nifty Smallcap 250", kind: "broad", level: 18300, pick: "top", from: 251, to: 320 },
  { code: "SENSEX", name: "BSE Sensex", kind: "broad", level: 85600, pick: "top", from: 1, to: 30 },
  { code: "BSE100", name: "BSE 100", kind: "broad", level: 28600, pick: "top", from: 1, to: 100 },
  { code: "BSE200", name: "BSE 200", kind: "broad", level: 12400, pick: "top", from: 1, to: 200 },
  { code: "BSE500", name: "BSE 500", kind: "broad", level: 38900, pick: "all" },
  { code: "BSEMIDCAP", name: "BSE MidCap", kind: "broad", level: 46200, pick: "top", from: 101, to: 200 },
  { code: "BSESMLCAP", name: "BSE SmallCap", kind: "broad", level: 53500, pick: "top", from: 201, to: 320 },
  { code: "BSELARGECAP", name: "BSE LargeCap", kind: "broad", level: 25800, pick: "top", from: 1, to: 100 },
];

const SECTOR_INDICES = [
  { code: "NIFTYBANK", name: "Nifty Bank", kind: "sector", level: 59400, industries: ["Private Sector Bank", "Public Sector Bank"] },
  { code: "BSEBANKEX", name: "BSE Bankex", kind: "sector", level: 58100, industries: ["Private Sector Bank", "Public Sector Bank"] },
  { code: "NIFTYPVTBANK", name: "Nifty Private Bank", kind: "sector", level: 38700, industries: ["Private Sector Bank"] },
  { code: "NIFTYPSUBANK", name: "Nifty PSU Bank", kind: "sector", level: 7800, industries: ["Public Sector Bank"] },
  { code: "NIFTYFINSERV", name: "Nifty Financial Services", kind: "sector", level: 30600, sectors: ["Financial Services"] },
  { code: "NIFTYIT", name: "Nifty IT", kind: "sector", level: 38200, sectors: ["Information Technology"] },
  { code: "NIFTYPHARMA", name: "Nifty Pharma", kind: "sector", level: 22400, industries: ["Pharmaceuticals"] },
  { code: "NIFTYHEALTHCARE", name: "Nifty Healthcare", kind: "sector", level: 41100, sectors: ["Healthcare"] },
  { code: "NIFTYAUTO", name: "Nifty Auto", kind: "sector", level: 26700, industries: ["Automobiles", "Auto Components"] },
  { code: "NIFTYFMCG", name: "Nifty FMCG", kind: "sector", level: 62800, industries: ["FMCG"] },
  { code: "NIFTYCONSDUR", name: "Nifty Consumer Durables", kind: "sector", level: 15600, industries: ["Retail", "Hotels & Leisure"] },
  { code: "NIFTYMETAL", name: "Nifty Metal", kind: "sector", level: 11800, industries: ["Metals & Mining"] },
  { code: "NIFTYENERGY", name: "Nifty Energy", kind: "sector", level: 39700, sectors: ["Energy"] },
  { code: "NIFTYOILGAS", name: "Nifty Oil & Gas", kind: "sector", level: 12900, industries: ["Oil & Gas"] },
  { code: "NIFTYINFRA", name: "Nifty Infrastructure", kind: "thematic", level: 9300, industries: ["Construction", "Roads & Ports"] },
  { code: "NIFTYCPSE", name: "Nifty Capital Goods", kind: "thematic", level: 24800, industries: ["Capital Goods", "Electrical Equipment"] },
  { code: "NIFTYDEFENCE", name: "Nifty Defence", kind: "thematic", level: 8900, industries: ["Defence"] },
  { code: "NIFTYCHEM", name: "Nifty Chemicals", kind: "thematic", level: 12300, industries: ["Chemicals"] },
  { code: "NIFTYCEMENT", name: "Nifty Cement", kind: "thematic", level: 9700, industries: ["Cement"] },
  { code: "NIFTYTEXTILES", name: "Nifty Textiles", kind: "thematic", level: 3200, sectors: ["Textiles"] },
  { code: "NIFTYREALTY", name: "Nifty Realty", kind: "sector", level: 1120, sectors: ["Real Estate"] },
  { code: "NIFTYMEDIA", name: "Nifty Media", kind: "sector", level: 2050, industries: ["Media & Entertainment"] },
  { code: "NIFTYTELECOM", name: "Nifty Telecom", kind: "sector", level: 4300, industries: ["Telecom"] },
  { code: "NIFTYPOWER", name: "Nifty Power", kind: "sector", level: 8400, industries: ["Power", "Renewables"] },
];

export const INDEX_DEFS = [...BROAD, ...SECTOR_INDICES];

export function indexMembers(def, stocks) {
  if (def.pick === "all") return stocks.slice();
  if (def.pick === "top") {
    const ranked = stocks.slice().sort((a, b) => a.mcapRank - b.mcapRank);
    return ranked.filter((s) => s.mcapRank >= def.from && s.mcapRank <= def.to);
  }
  let members = stocks;
  if (def.industries) {
    const set = new Set(def.industries);
    members = stocks.filter((s) => set.has(s.industry));
  } else if (def.sectors) {
    const set = new Set(def.sectors);
    members = stocks.filter((s) => set.has(s.sector));
  }
  if (members.length === 0) {
    // Never leave an index without a series; a tiny basket is otherwise left
    // exactly as classified (no invented members).
    members = stocks.slice().sort((a, b) => a.mcapRank - b.mcapRank).slice(0, 5);
  }
  return members;
}

export function industryLabelByKey(key) {
  return INDUSTRIES.find((i) => slug(i.label) === key) || null;
}
