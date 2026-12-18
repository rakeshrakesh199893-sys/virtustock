// Shared real-market quote and historical chart fetcher (Yahoo Finance public chart endpoint)
// Includes short-lived in-memory caching and graceful fallback when offline or rate-limited.

const CACHE_TTL_MS = 15_000;
const quoteCache = new Map();
const chartCache = new Map();

const RANGE_MAP = {
  '1D': { range: '1d', interval: '5m' },
  '1W': { range: '5d', interval: '30m' },
  '1M': { range: '1mo', interval: '1d' },
  '3M': { range: '3mo', interval: '1d' },
  '1Y': { range: '1y', interval: '1wk' },
};

async function fetchYahooChart(symbol, range = '1d', interval = '5m') {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=${range}&interval=${interval}&includePrePost=false`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VirtuStock/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) {
      throw new Error('Empty chart result');
    }
    return result;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getQuoteForSymbol(symbol) {
  const now = Date.now();
  const cached = quoteCache.get(symbol);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const result = await fetchYahooChart(symbol, '1d', '5m');
  const meta = result.meta || {};
  const closes = result.indicators?.quote?.[0]?.close || [];
  const highs = result.indicators?.quote?.[0]?.high || [];
  const lows = result.indicators?.quote?.[0]?.low || [];
  const volumes = result.indicators?.quote?.[0]?.volume || [];
  const timestamps = result.timestamp || [];

  const validPoints = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    if (typeof closes[i] === 'number' && Number.isFinite(closes[i])) {
      validPoints.push({
        t: timestamps[i] * 1000,
        c: Number(closes[i].toFixed(2)),
        h: typeof highs[i] === 'number' ? Number(highs[i].toFixed(2)) : Number(closes[i].toFixed(2)),
        l: typeof lows[i] === 'number' ? Number(lows[i].toFixed(2)) : Number(closes[i].toFixed(2)),
        v: typeof volumes[i] === 'number' ? volumes[i] : 0,
      });
    }
  }

  const lastPrice =
    typeof meta.regularMarketPrice === 'number'
      ? Number(meta.regularMarketPrice.toFixed(2))
      : validPoints.at(-1)?.c ?? null;
  const prevClose =
    typeof meta.chartPreviousClose === 'number'
      ? Number(meta.chartPreviousClose.toFixed(2))
      : typeof meta.previousClose === 'number'
      ? Number(meta.previousClose.toFixed(2))
      : lastPrice;

  if (lastPrice === null) {
    throw new Error(`No price for ${symbol}`);
  }

  const data = {
    symbol,
    longName: meta.longName || meta.shortName || symbol,
    exchangeName: meta.exchangeName || meta.fullExchangeName || 'NASDAQ',
    currency: meta.currency || 'USD',
    price: lastPrice,
    prevClose,
    dayHigh: typeof meta.regularMarketDayHigh === 'number' ? Number(meta.regularMarketDayHigh.toFixed(2)) : lastPrice,
    dayLow: typeof meta.regularMarketDayLow === 'number' ? Number(meta.regularMarketDayLow.toFixed(2)) : lastPrice,
    volume: typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : 0,
    fiftyTwoWeekHigh: typeof meta.fiftyTwoWeekHigh === 'number' ? Number(meta.fiftyTwoWeekHigh.toFixed(2)) : null,
    fiftyTwoWeekLow: typeof meta.fiftyTwoWeekLow === 'number' ? Number(meta.fiftyTwoWeekLow.toFixed(2)) : null,
    marketState: meta.marketState || 'REGULAR',
    sparkline: validPoints.slice(-24).map((p) => p.c),
    source: 'live',
  };

  quoteCache.set(symbol, { timestamp: now, data });
  return data;
}

export async function getChartForSymbol(symbol, timeframe = '1D') {
  const key = `${symbol}:${timeframe}`;
  const now = Date.now();
  const cached = chartCache.get(key);
  if (cached && now - cached.timestamp < 30_000) {
    return cached.data;
  }

  const cfg = RANGE_MAP[timeframe] || RANGE_MAP['1D'];
  const result = await fetchYahooChart(symbol, cfg.range, cfg.interval);
  const meta = result.meta || {};
  const quote = result.indicators?.quote?.[0] || {};
  const timestamps = result.timestamp || [];

  const points = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = quote.close?.[i];
    if (typeof close !== 'number' || !Number.isFinite(close)) continue;
    const open = typeof quote.open?.[i] === 'number' ? quote.open[i] : close;
    const high = typeof quote.high?.[i] === 'number' ? quote.high[i] : close;
    const low = typeof quote.low?.[i] === 'number' ? quote.low[i] : close;
    const volume = typeof quote.volume?.[i] === 'number' ? quote.volume[i] : 0;
    points.push({
      t: timestamps[i] * 1000,
      o: Number(open.toFixed(2)),
      h: Number(high.toFixed(2)),
      l: Number(low.toFixed(2)),
      c: Number(close.toFixed(2)),
      v: volume,
    });
  }

  const data = {
    symbol,
    timeframe,
    prevClose:
      typeof meta.chartPreviousClose === 'number'
        ? Number(meta.chartPreviousClose.toFixed(2))
        : points[0]?.o ?? 0,
    points,
    source: 'live',
  };

  chartCache.set(key, { timestamp: now, data });
  return data;
}

export function attachMarketRoutes(appOrMiddlewares) {
  return async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/market/quotes') {
      const symbolsParam = url.searchParams.get('symbols') || '';
      const symbols = symbolsParam
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 20);

      const results = await Promise.allSettled(symbols.map((sym) => getQuoteForSymbol(sym)));
      const quotes = {};
      let liveCount = 0;

      results.forEach((r, idx) => {
        if (r.status === 'fulfilled') {
          quotes[symbols[idx]] = r.value;
          liveCount += 1;
        }
      });

      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ quotes, liveCount, fetchedAt: Date.now() }));
      return;
    }

    if (url.pathname === '/api/market/lookup') {
      const symbol = (url.searchParams.get('symbol') || '').trim().toUpperCase();
      if (!symbol) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Symbol required' }));
        return;
      }
      try {
        const quote = await getQuoteForSymbol(symbol);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ quote }));
      } catch (err) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: `Could not find market ticker "${symbol}": ${err.message}` }));
      }
      return;
    }

    if (url.pathname === '/api/market/chart') {
      const symbol = (url.searchParams.get('symbol') || 'AAPL').trim().toUpperCase();
      const timeframe = (url.searchParams.get('tf') || '1D').trim().toUpperCase();
      try {
        const chart = await getChartForSymbol(symbol, timeframe);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(chart));
      } catch (err) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err.message, source: 'fallback_needed' }));
      }
      return;
    }

    if (typeof next === 'function') next();
  };
}
