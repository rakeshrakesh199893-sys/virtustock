export const SECTOR_COLORS = {
  Technology: '#1D4ED8',
  Semiconductors: '#6D28D9',
  'Consumer & Retail': '#D97706',
  Financials: '#0E7C52',
  Healthcare: '#0891B2',
  Energy: '#B45309',
  'Index ETF': '#475467',
};

export const STOCK_CATALOG = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Technology',
    exchange: 'NASDAQ',
    basePrice: 228.45,
    prevClose: 225.90,
    volatility: 0.0022,
    peRatio: 34.2,
    marketCap: '$3.46T',
    dividendYield: '0.44%',
    driverNote: 'Moves on iPhone cycle demand, Services margin growth, and Fed rate expectations.',
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    sector: 'Semiconductors',
    exchange: 'NASDAQ',
    basePrice: 138.60,
    prevClose: 134.15,
    volatility: 0.0046,
    peRatio: 52.8,
    marketCap: '$3.39T',
    dividendYield: '0.03%',
    driverNote: 'High-beta AI infrastructure leader; sensitive to data-center capex and earnings guidance.',
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corp.',
    sector: 'Technology',
    exchange: 'NASDAQ',
    basePrice: 426.80,
    prevClose: 424.10,
    volatility: 0.0019,
    peRatio: 35.6,
    marketCap: '$3.17T',
    dividendYield: '0.78%',
    driverNote: 'Anchored by Azure cloud revenue, enterprise software contracts, and AI Copilot adoption.',
  },
  {
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    sector: 'Technology',
    exchange: 'NASDAQ',
    basePrice: 184.30,
    prevClose: 185.75,
    volatility: 0.0025,
    peRatio: 23.4,
    marketCap: '$2.26T',
    dividendYield: '0.43%',
    driverNote: 'Driven by Search ad spend, YouTube monetization, and Google Cloud operating margins.',
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com Inc.',
    sector: 'Consumer & Retail',
    exchange: 'NASDAQ',
    basePrice: 212.15,
    prevClose: 209.80,
    volatility: 0.0028,
    peRatio: 41.9,
    marketCap: '$2.23T',
    dividendYield: '0.00%',
    driverNote: 'Reacts to retail fulfillment margins, AWS cloud growth, and consumer spending reports.',
  },
  {
    symbol: 'TSLA',
    name: 'Tesla Inc.',
    sector: 'Consumer & Retail',
    exchange: 'NASDAQ',
    basePrice: 332.40,
    prevClose: 339.20,
    volatility: 0.0054,
    peRatio: 92.1,
    marketCap: '$1.06T',
    dividendYield: '0.00%',
    driverNote: 'High volatility; swings with quarterly delivery counts, auto margins, and autonomy milestones.',
  },
  {
    symbol: 'AMD',
    name: 'Advanced Micro Devices',
    sector: 'Semiconductors',
    exchange: 'NASDAQ',
    basePrice: 146.90,
    prevClose: 144.30,
    volatility: 0.0041,
    peRatio: 44.5,
    marketCap: '$238B',
    dividendYield: '0.00%',
    driverNote: 'Tracks server CPU market share gains and Instinct accelerator demand.',
  },
  {
    symbol: 'JPM',
    name: 'JPMorgan Chase & Co.',
    sector: 'Financials',
    exchange: 'NYSE',
    basePrice: 244.75,
    prevClose: 242.90,
    volatility: 0.0018,
    peRatio: 13.8,
    marketCap: '$688B',
    dividendYield: '2.04%',
    driverNote: 'Sensitive to Treasury yield curve steepness, net interest income, and credit quality.',
  },
  {
    symbol: 'V',
    name: 'Visa Inc.',
    sector: 'Financials',
    exchange: 'NYSE',
    basePrice: 311.20,
    prevClose: 309.85,
    volatility: 0.0016,
    peRatio: 30.9,
    marketCap: '$618B',
    dividendYield: '0.76%',
    driverNote: 'Reflects global payment volume, cross-border travel transactions, and consumer resilience.',
  },
  {
    symbol: 'JNJ',
    name: 'Johnson & Johnson',
    sector: 'Healthcare',
    exchange: 'NYSE',
    basePrice: 158.40,
    prevClose: 157.95,
    volatility: 0.0013,
    peRatio: 16.4,
    marketCap: '$381B',
    dividendYield: '3.13%',
    driverNote: 'Defensive healthcare anchor; lower volatility with steady dividend and medtech growth.',
  },
  {
    symbol: 'LLY',
    name: 'Eli Lilly and Co.',
    sector: 'Healthcare',
    exchange: 'NYSE',
    basePrice: 814.50,
    prevClose: 806.10,
    volatility: 0.0029,
    peRatio: 74.2,
    marketCap: '$772B',
    dividendYield: '0.64%',
    driverNote: 'Moves on clinical trial readouts, metabolic therapy supply capacity, and FDA approvals.',
  },
  {
    symbol: 'XOM',
    name: 'Exxon Mobil Corp.',
    sector: 'Energy',
    exchange: 'NYSE',
    basePrice: 118.25,
    prevClose: 119.40,
    volatility: 0.0021,
    peRatio: 14.2,
    marketCap: '$522B',
    dividendYield: '3.35%',
    driverNote: 'Tracks WTI/Brent crude oil prices, refining spreads, and capital discipline.',
  },
  {
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    sector: 'Index ETF',
    exchange: 'NYSE Arca',
    basePrice: 598.40,
    prevClose: 595.10,
    volatility: 0.0012,
    peRatio: 24.8,
    marketCap: '$615B',
    dividendYield: '1.22%',
    driverNote: 'Tracks 500 large-cap US companies; a core benchmark for diversified market exposure.',
  },
];

export const CATALOG_BY_SYMBOL = Object.fromEntries(
  STOCK_CATALOG.map((item) => [item.symbol, item])
);

// Deterministic PRNG for consistent fallback chart generation
function seededRandom(seed) {
  let x = Math.sin(seed) * 10000;
  return () => {
    x = Math.sin(x + 1.2345) * 10000;
    return x - Math.floor(x);
  };
}

export function buildFallbackSeries(symbol, timeframe = '1D', anchorPrice) {
  const stock = CATALOG_BY_SYMBOL[symbol] || STOCK_CATALOG[0];
  const endPrice = anchorPrice || stock.basePrice;
  const counts = { '1D': 48, '1W': 42, '1M': 30, '3M': 60, '1Y': 52 };
  const stepMs = {
    '1D': 5 * 60_000,
    '1W': 30 * 60_000,
    '1M': 24 * 3600_000,
    '3M': 24 * 3600_000,
    '1Y': 7 * 24 * 3600_000,
  };
  const n = counts[timeframe] || 48;
  const dt = stepMs[timeframe] || 5 * 60_000;
  const volScale = { '1D': 1, '1W': 2.2, '1M': 4.5, '3M': 8, '1Y': 14 }[timeframe] || 1;
  const seed = symbol.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 0) + timeframe.length * 97;
  const rand = seededRandom(seed);

  // Build backwards from endPrice so the chart always terminates smoothly at the current quote
  const closes = new Array(n);
  closes[n - 1] = endPrice;
  for (let i = n - 2; i >= 0; i -= 1) {
    const shock = (rand() - 0.495) * stock.volatility * volScale;
    closes[i] = Math.max(1, Number((closes[i + 1] / (1 + shock)).toFixed(2)));
  }

  const now = Date.now();
  const points = closes.map((c, idx) => {
    const prev = idx > 0 ? closes[idx - 1] : stock.prevClose;
    const spread = Math.max(0.05, c * stock.volatility * 0.65);
    const high = Number((Math.max(prev, c) + rand() * spread).toFixed(2));
    const low = Number((Math.min(prev, c) - rand() * spread).toFixed(2));
    return {
      t: now - (n - 1 - idx) * dt,
      o: Number(prev.toFixed(2)),
      h: high,
      l: Math.max(0.5, low),
      c,
      v: Math.round((120_000 + rand() * 480_000) * (timeframe === '1D' ? 1 : 8)),
    };
  });

  return {
    symbol,
    timeframe,
    prevClose: timeframe === '1D' ? stock.prevClose : points[0].o,
    points,
    source: 'simulated',
  };
}
