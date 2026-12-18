import {
  Activity,
  BarChart3,
  BellRing,
  BookOpen,
  FlaskConical,
  Info,
  PieChart,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertsAndLedgerView } from './components/AlertsAndLedgerView.jsx';
import { AuthView } from './components/AuthView.jsx';
import { OrderTicket } from './components/OrderTicket.jsx';
import { PortfolioView } from './components/PortfolioView.jsx';
import { PriceChart } from './components/PriceChart.jsx';
import { ProfileModal } from './components/ProfileModal.jsx';
import { ProjectInfoModal } from './components/ProjectInfoModal.jsx';
import { ScenarioSimulatorView } from './components/ScenarioSimulatorView.jsx';
import { WatchlistRail } from './components/WatchlistRail.jsx';
import {
  buildFallbackSeries,
  CATALOG_BY_SYMBOL,
  STOCK_CATALOG,
} from './data/marketCatalog.js';
import {
  getActiveSessionUser,
  getPortfolioStorageKey,
  setActiveSessionUser,
  signInAsDemoUser,
} from './engine/authStore.js';
import {
  addPriceAlert,
  cancelOpenOrder,
  clearNotifications,
  computePortfolioSummary,
  createInitialPortfolioState,
  depositVirtualCash,
  evaluateMarketEvents,
  markAllNotificationsRead,
  placeOrder,
  removePriceAlert,
  updateOpenOrderPrice,
  withdrawVirtualCash,
} from './engine/tradingEngine.js';

const TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y'];
const CUSTOM_TICKERS_KEY = 'virtustock_custom_tickers_v1';

function loadCustomTickers() {
  try {
    const raw = localStorage.getItem(CUSTOM_TICKERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildSeedQuotes(allStocks) {
  const map = {};
  for (const s of allStocks) {
    const fb = buildFallbackSeries(s.symbol, '1D', s.basePrice);
    map[s.symbol] = {
      symbol: s.symbol,
      price: s.basePrice,
      prevClose: s.prevClose,
      dayHigh: Math.max(...fb.points.map((p) => p.h)),
      dayLow: Math.min(...fb.points.map((p) => p.l)),
      volume: fb.points.reduce((sum, p) => sum + p.v, 0),
      sparkline: fb.points.slice(-24).map((p) => p.c),
      source: 'calibrated',
    };
  }
  return map;
}

function loadPortfolioForUser(userId) {
  try {
    const key = getPortfolioStorageKey(userId);
    const raw = localStorage.getItem(key);
    if (!raw) return createInitialPortfolioState();
    const parsed = JSON.parse(raw);
    if (typeof parsed?.cashBalance !== 'number') return createInitialPortfolioState();
    return {
      ...createInitialPortfolioState(),
      ...parsed,
    };
  } catch {
    return createInitialPortfolioState();
  }
}

export function App() {
  // Initialize active user session; auto-sign-in Demo Trader on first visit for instant access while supporting full Sign Out / Sign Up / Switch Account
  const [currentUser, setCurrentUser] = useState(() => {
    const existing = getActiveSessionUser();
    if (existing) return existing;
    // Check if user explicitly signed out previously
    if (localStorage.getItem('virtustock_signed_out') === '1') return null;
    const demo = signInAsDemoUser();
    return demo.user;
  });

  const [customStocks, setCustomStocks] = useState(loadCustomTickers);
  const allStocks = useMemo(() => [...STOCK_CATALOG, ...customStocks], [customStocks]);
  const customCatalog = useMemo(
    () => Object.fromEntries(customStocks.map((s) => [s.symbol, s])),
    [customStocks]
  );

  const [activeTab, setActiveTab] = useState('TRADE'); // 'TRADE' | 'PORTFOLIO' | 'SIMULATOR' | 'ALERTS'
  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const [timeframe, setTimeframe] = useState('1D');
  const [practiceStream, setPracticeStream] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [portfolio, setPortfolio] = useState(() =>
    loadPortfolioForUser(currentUser?.id)
  );
  const [quotesMap, setQuotesMap] = useState(() => buildSeedQuotes(allStocks));
  const [liveFeedConnected, setLiveFeedConnected] = useState(false);
  const [chartData, setChartData] = useState(() => buildFallbackSeries('AAPL', '1D'));
  const [toasts, setToasts] = useState([]);

  const quotesRef = useRef(quotesMap);
  quotesRef.current = quotesMap;

  // Reload isolated portfolio when active user switches
  useEffect(() => {
    if (currentUser) {
      setPortfolio(loadPortfolioForUser(currentUser.id));
    }
  }, [currentUser?.id]);

  // Persist current user's portfolio
  useEffect(() => {
    if (!currentUser) return;
    try {
      localStorage.setItem(getPortfolioStorageKey(currentUser.id), JSON.stringify(portfolio));
    } catch {
      // Ignore storage quota errors
    }
  }, [portfolio, currentUser]);

  // Persist custom tickers
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TICKERS_KEY, JSON.stringify(customStocks));
    } catch {
      // Ignore
    }
  }, [customStocks]);

  const pushToast = useCallback((title, detail) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, detail }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6500);
  }, []);

  const applyPriceEvaluation = useCallback(
    (nextQuotes) => {
      setPortfolio((prev) => {
        const { nextState, events } = evaluateMarketEvents(prev, nextQuotes);
        if (events.length > 0) {
          events.forEach((ev) => pushToast(ev.title, ev.detail));
        }
        const summary = computePortfolioSummary(nextState, nextQuotes, customCatalog);
        const lastEq = nextState.equityHistory.at(-1);
        const now = Date.now();
        if (!lastEq || now - lastEq.t > 10_000 || Math.abs(summary.totalEquity - lastEq.equity) > 1) {
          return {
            ...nextState,
            equityHistory: [...nextState.equityHistory.slice(-119), { t: now, equity: summary.totalEquity }],
          };
        }
        return nextState;
      });
    },
    [pushToast, customCatalog]
  );

  const isStaticHost =
    typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

  const fetchQuotes = useCallback(async () => {
    if (isStaticHost) return;
    const symbols = allStocks.map((s) => s.symbol).join(',');
    try {
      const res = await fetch(`/api/market/quotes?symbols=${encodeURIComponent(symbols)}`);
      if (!res.ok) throw new Error('Quote fetch failed');
      const json = await res.json();
      if (!json?.quotes) return;
      if (json.liveCount > 0) {
        setLiveFeedConnected(true);
        setQuotesMap((prev) => {
          const merged = { ...prev };
          for (const [sym, q] of Object.entries(json.quotes)) {
            merged[sym] = {
              ...prev[sym],
              ...q,
              sparkline: q.sparkline?.length >= 2 ? q.sparkline : prev[sym]?.sparkline,
            };
          }
          applyPriceEvaluation(merged);
          return merged;
        });
      }
    } catch {
      setLiveFeedConnected(false);
    }
  }, [allStocks, applyPriceEvaluation]);

  useEffect(() => {
    fetchQuotes();
    const timer = setInterval(fetchQuotes, 15_000);
    return () => clearInterval(timer);
  }, [fetchQuotes]);

  useEffect(() => {
    if (!practiceStream) return undefined;
    const timer = setInterval(() => {
      setQuotesMap((prev) => {
        const next = { ...prev };
        for (const stock of allStocks) {
          const cur = prev[stock.symbol];
          if (!cur) continue;
          const shock = (Math.random() - 0.495) * (stock.volatility || 0.0025) * 0.9;
          const newPrice = Math.max(1, Number((cur.price * (1 + shock)).toFixed(2)));
          const spark = [...(cur.sparkline || [cur.prevClose, cur.price]).slice(-23), newPrice];
          next[stock.symbol] = {
            ...cur,
            price: newPrice,
            dayHigh: Math.max(cur.dayHigh ?? newPrice, newPrice),
            dayLow: Math.min(cur.dayLow ?? newPrice, newPrice),
            sparkline: spark,
          };
        }
        applyPriceEvaluation(next);
        return next;
      });
    }, 2400);

    return () => clearInterval(timer);
  }, [practiceStream, allStocks, applyPriceEvaluation]);

  useEffect(() => {
    let active = true;
    const currentAnchor = quotesRef.current[selectedSymbol]?.price;

    async function loadChart() {
      if (isStaticHost) {
        if (active) {
          setChartData(buildFallbackSeries(selectedSymbol, timeframe, currentAnchor));
        }
        return;
      }
      try {
        const res = await fetch(
          `/api/market/chart?symbol=${encodeURIComponent(selectedSymbol)}&tf=${encodeURIComponent(timeframe)}`
        );
        if (!res.ok) throw new Error('Chart unavailable');
        const json = await res.json();
        if (!active || !json?.points?.length) throw new Error('Empty chart');
        setChartData(json);
      } catch {
        if (active) {
          setChartData(buildFallbackSeries(selectedSymbol, timeframe, currentAnchor));
        }
      }
    }

    loadChart();
    return () => {
      active = false;
    };
  }, [selectedSymbol, timeframe]);

  const displayedChartPoints = useMemo(() => {
    const pts = chartData?.points || [];
    if (!pts.length || timeframe !== '1D') return pts;
    const latestQuote = quotesMap[selectedSymbol];
    if (!latestQuote || typeof latestQuote.price !== 'number') return pts;
    if (chartData.source === 'live' && latestQuote.source === 'calibrated') {
      return pts;
    }
    const last = pts[pts.length - 1];
    return [
      ...pts.slice(0, -1),
      {
        ...last,
        c: latestQuote.price,
        h: Math.max(last.h, latestQuote.price),
        l: Math.min(last.l, latestQuote.price),
      },
    ];
  }, [chartData, quotesMap, selectedSymbol, timeframe]);

  const portfolioSummary = useMemo(
    () => computePortfolioSummary(portfolio, quotesMap, customCatalog),
    [portfolio, quotesMap, customCatalog]
  );

  const selectedStock =
    CATALOG_BY_SYMBOL[selectedSymbol] ||
    customCatalog[selectedSymbol] ||
    STOCK_CATALOG[0];

  const selectedQuote = quotesMap[selectedSymbol] || {
    price: selectedStock.basePrice,
    prevClose: selectedStock.prevClose,
    dayHigh: selectedStock.basePrice,
    dayLow: selectedStock.basePrice,
    volume: 0,
  };

  const priceDiff = selectedQuote.price - selectedQuote.prevClose;
  const pricePct = selectedQuote.prevClose ? (priceDiff / selectedQuote.prevClose) * 100 : 0;
  const isPositive = priceDiff >= 0;

  const unreadNotifications = (portfolio.notifications || []).filter((n) => !n.read).length;

  const handleAddCustomTicker = async (symbol) => {
    if (allStocks.some((s) => s.symbol === symbol)) {
      return { ok: true };
    }
    if (isStaticHost) {
      const seedPrice = Number((85 + (symbol.charCodeAt(0) % 40) * 4.5).toFixed(2));
      const prevClose = Number((seedPrice * 0.992).toFixed(2));
      const fb = buildFallbackSeries(symbol, '1D', seedPrice);
      const newEntry = {
        symbol,
        name: `${symbol} Corp.`,
        sector: 'Custom Equity',
        exchange: 'NASDAQ',
        basePrice: seedPrice,
        prevClose,
        volatility: 0.0028,
        peRatio: '—',
        marketCap: 'Simulated',
        dividendYield: '—',
        driverNote: `Custom equity tracked in simulated real-market stream.`,
      };
      setCustomStocks((prev) => [...prev, newEntry]);
      setQuotesMap((prev) => ({
        ...prev,
        [symbol]: {
          symbol,
          price: seedPrice,
          prevClose,
          dayHigh: Math.max(...fb.points.map((p) => p.h)),
          dayLow: Math.min(...fb.points.map((p) => p.l)),
          volume: fb.points.reduce((s, p) => s + p.v, 0),
          sparkline: fb.points.slice(-24).map((p) => p.c),
          source: 'calibrated',
        },
      }));
      pushToast('Ticker Added', `${symbol} added to your watchlist.`);
      return { ok: true };
    }
    try {
      const res = await fetch(`/api/market/lookup?symbol=${encodeURIComponent(symbol)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, error: err.error || `Ticker "${symbol}" not found.` };
      }
      const { quote } = await res.json();
      const newEntry = {
        symbol,
        name: quote.longName || symbol,
        sector: 'Custom Equity',
        exchange: quote.exchangeName || 'MARKET',
        basePrice: quote.price,
        prevClose: quote.prevClose,
        volatility: 0.0028,
        peRatio: '—',
        marketCap: 'Live Market',
        dividendYield: '—',
        driverNote: `Custom real-market ticker added via Yahoo Finance live feed (${quote.exchangeName || 'Market'}).`,
      };
      setCustomStocks((prev) => [...prev, newEntry]);
      setQuotesMap((prev) => ({ ...prev, [symbol]: quote }));
      pushToast('Ticker Added', `${symbol} (${newEntry.name}) added to your live watchlist.`);
      return { ok: true };
    } catch {
      return { ok: false, error: `Could not reach market lookup for "${symbol}".` };
    }
  };

  const handlePlaceOrder = (orderParams) => {
    const result = placeOrder(portfolio, orderParams);
    if (result.ok) {
      setPortfolio(result.state);
      pushToast(
        result.filled ? 'Order Executed' : `${orderParams.orderType} Order Placed`,
        result.message
      );
    }
    return result;
  };

  const handleCancelOrder = (orderId) => {
    setPortfolio((prev) => cancelOpenOrder(prev, orderId));
    pushToast('Order Cancelled', 'Reserved cash or shares have been released.');
  };

  const handleUpdateOrderPrice = (orderId, newPrice) => {
    const res = updateOpenOrderPrice(portfolio, orderId, newPrice);
    if (res.ok) {
      setPortfolio(res.state);
      pushToast('Order Updated', `Target price updated to $${Number(newPrice).toFixed(2)}.`);
    } else {
      pushToast('Update Failed', res.error);
    }
  };

  const handleDepositCash = (amount) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setPortfolio((prev) => depositVirtualCash(prev, amount));
    pushToast(
      'Virtual Funds Added',
      `Added $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} to your wallet.`
    );
  };

  const handleWithdrawCash = (amount) => {
    const res = withdrawVirtualCash(portfolio, amount);
    if (res.ok) {
      setPortfolio(res.state);
      pushToast(
        'Virtual Funds Withdrawn',
        `Withdrew $${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} from available cash.`
      );
    }
    return res;
  };

  const handleResetPortfolio = () => {
    setPortfolio(createInitialPortfolioState());
    pushToast('Wallet Reset', 'Your virtual portfolio has been reset to $100,000.00.');
  };

  const handleAddAlert = (alertParams) => {
    const res = addPriceAlert(portfolio, alertParams);
    if (res.ok) setPortfolio(res.state);
    return res;
  };

  const handleRemoveAlert = (alertId) => {
    setPortfolio((prev) => removePriceAlert(prev, alertId));
  };

  const handleSignOut = () => {
    setActiveSessionUser(null);
    localStorage.setItem('virtustock_signed_out', '1');
    setProfileOpen(false);
    setCurrentUser(null);
  };

  if (!currentUser) {
    return (
      <AuthView
        onAuthenticated={(user) => {
          localStorage.removeItem('virtustock_signed_out');
          setCurrentUser(user);
        }}
      />
    );
  }

  const selectedHolding = portfolioSummary.holdingsList.find((h) => h.symbol === selectedSymbol);
  const symbolOpenOrders = portfolio.openOrders.filter(
    (o) => o.symbol === selectedSymbol && o.status === 'PENDING'
  );
  const symbolActiveAlerts = portfolio.alerts.filter(
    (a) => a.symbol === selectedSymbol && a.status === 'ACTIVE'
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">VS</div>
            <div>
              <div className="brand-name">VirtuStock</div>
              <div className="brand-sub">Virtual Trading &amp; Risk Analytics</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary sections">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'TRADE' ? 'active' : ''}`}
              onClick={() => setActiveTab('TRADE')}
            >
              <BarChart3 size={14} />
              Trade
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'PORTFOLIO' ? 'active' : ''}`}
              onClick={() => setActiveTab('PORTFOLIO')}
            >
              <PieChart size={14} />
              Portfolio
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'SIMULATOR' ? 'active' : ''}`}
              onClick={() => setActiveTab('SIMULATOR')}
            >
              <FlaskConical size={14} />
              What-If Simulator
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'ALERTS' ? 'active' : ''}`}
              onClick={() => setActiveTab('ALERTS')}
            >
              <BellRing size={14} />
              Alerts &amp; Reports
              {unreadNotifications > 0 && (
                <span className="nav-badge">{unreadNotifications}</span>
              )}
            </button>
          </nav>

          <div className="topbar-meta">
            <div className="wallet-pill tabular">
              <div className="wallet-pill-item">
                <span className="wallet-pill-label">Buying Power</span>
                <span className="wallet-pill-value">
                  ${portfolio.cashBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div style={{ width: 1, height: 24, background: 'var(--border-hairline)' }} />
              <div className="wallet-pill-item">
                <span className="wallet-pill-label">Equity</span>
                <span className="wallet-pill-value">
                  ${portfolioSummary.totalEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="feed-toggle"
              onClick={() => setPracticeStream((v) => !v)}
              title="Toggle live practice price ticks on top of real-market baselines"
            >
              <span className={`status-dot ${practiceStream ? 'sim' : ''}`} />
              <Activity size={13} />
              {practiceStream ? 'Live + Ticks' : liveFeedConnected ? 'Live Only' : 'Paused'}
            </button>

            <button type="button" className="btn-ghost" onClick={() => setProfileOpen(true)}>
              <User size={14} />
              {currentUser.name.split(' ')[0]}
            </button>

            <button type="button" className="btn-ghost" onClick={() => setInfoOpen(true)} title="Project & Agile Info" aria-label="Project info">
              <Info size={14} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'TRADE' && (
          <div className="trade-grid">
            <WatchlistRail
              stocks={allStocks}
              selectedSymbol={selectedSymbol}
              onSelectSymbol={setSelectedSymbol}
              quotesMap={quotesMap}
              liveFeedConnected={liveFeedConnected}
              onRefreshQuotes={fetchQuotes}
              onAddCustomTicker={handleAddCustomTicker}
            />

            <div className="center-column">
              <section className="panel" aria-label="Selected Stock Chart and Metrics">
                <div className="stock-hero">
                  <div>
                    <div className="stock-title-row">
                      <h1 className="stock-ticker">{selectedStock.symbol}</h1>
                      <span className="stock-company">{selectedStock.name}</span>
                      <span className="sector-tag">
                        {selectedStock.exchange} · {selectedStock.sector}
                      </span>
                    </div>

                    <div className="price-readout tabular">
                      <span className="live-price-lg">${selectedQuote.price.toFixed(2)}</span>
                      <span className={isPositive ? 'gain-pill' : 'loss-pill'}>
                        {isPositive ? '+' : '-'}${Math.abs(priceDiff).toFixed(2)} (
                        {isPositive ? '+' : ''}
                        {pricePct.toFixed(2)}%) today
                      </span>
                    </div>
                  </div>

                  <div className="timeframe-bar" role="group" aria-label="Chart timeframe">
                    {TIMEFRAMES.map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        className={`tf-btn ${timeframe === tf ? 'active' : ''}`}
                        onClick={() => setTimeframe(tf)}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>

                <PriceChart
                  points={displayedChartPoints}
                  prevClose={chartData?.prevClose ?? selectedQuote.prevClose}
                  timeframe={timeframe}
                  activeOrders={symbolOpenOrders}
                  activeAlerts={symbolActiveAlerts}
                />

                <div className="stats-strip tabular">
                  <div className="stat-cell">
                    <div className="stat-label">Day High</div>
                    <div className="stat-val">${(selectedQuote.dayHigh ?? selectedQuote.price).toFixed(2)}</div>
                  </div>
                  <div className="stat-cell">
                    <div className="stat-label">Day Low</div>
                    <div className="stat-val">${(selectedQuote.dayLow ?? selectedQuote.price).toFixed(2)}</div>
                  </div>
                  <div className="stat-cell">
                    <div className="stat-label">Market Cap</div>
                    <div className="stat-val">{selectedStock.marketCap}</div>
                  </div>
                  <div className="stat-cell">
                    <div className="stat-label">P/E Ratio</div>
                    <div className="stat-val">
                      {typeof selectedStock.peRatio === 'number'
                        ? `${selectedStock.peRatio}x`
                        : selectedStock.peRatio}
                    </div>
                  </div>
                  <div className="stat-cell">
                    <div className="stat-label">Dividend Yield</div>
                    <div className="stat-val">{selectedStock.dividendYield}</div>
                  </div>
                </div>

                <div className="driver-callout">
                  <BookOpen size={17} color="var(--accent-brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>What moves {selectedStock.symbol}?</strong>{' '}
                    <span>{selectedStock.driverNote}</span>
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">Your {selectedStock.symbol} Position &amp; Open Orders</h2>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setActiveTab('PORTFOLIO')}
                  >
                    Full portfolio analytics
                  </button>
                </div>

                <div style={{ padding: '14px 18px', display: 'grid', gap: 12 }}>
                  {selectedHolding ? (
                    <div
                      className="tabular"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                        gap: 12,
                        padding: '10px 14px',
                        background: 'var(--bg-canvas)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div>
                        <div className="stat-label">Shares Owned</div>
                        <div className="stat-val">{selectedHolding.quantity}</div>
                      </div>
                      <div>
                        <div className="stat-label">Avg Cost</div>
                        <div className="stat-val">${selectedHolding.avgCost.toFixed(2)}</div>
                      </div>
                      <div>
                        <div className="stat-label">Market Value</div>
                        <div className="stat-val">
                          ${selectedHolding.marketValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>
                      <div>
                        <div className="stat-label">Unrealized P&amp;L</div>
                        <div
                          className={`stat-val ${
                            selectedHolding.unrealizedPnL >= 0 ? 'gain-text' : 'loss-text'
                          }`}
                        >
                          {selectedHolding.unrealizedPnL >= 0 ? '+' : '-'}$
                          {Math.abs(selectedHolding.unrealizedPnL).toFixed(2)} (
                          {selectedHolding.unrealizedPct >= 0 ? '+' : ''}
                          {selectedHolding.unrealizedPct.toFixed(2)}%)
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="helper-note">
                      You do not currently own shares of {selectedStock.symbol}. Use the order ticket to place a simulated Market, Limit, or Stop order.
                    </div>
                  )}

                  {symbolOpenOrders.length > 0 && (
                    <div className="table-scroll">
                      <table className="data-table tabular">
                        <thead>
                          <tr>
                            <th>Pending Order</th>
                            <th className="num">Qty</th>
                            <th className="num">Target Price</th>
                            <th className="num">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {symbolOpenOrders.map((ord) => (
                            <tr key={ord.id}>
                              <td>
                                <span className={ord.side === 'BUY' ? 'gain-pill' : 'loss-pill'}>
                                  {ord.side} {ord.orderType || 'LIMIT'}
                                </span>
                              </td>
                              <td className="num">{ord.quantity}</td>
                              <td className="num">${ord.limitPrice.toFixed(2)}</td>
                              <td className="num">
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => handleCancelOrder(ord.id)}
                                >
                                  <XCircle size={13} />
                                  Cancel
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            </div>

            <OrderTicket
              stock={selectedStock}
              currentPrice={selectedQuote.price}
              portfolio={portfolio}
              summary={portfolioSummary}
              quotesMap={quotesMap}
              userProfile={currentUser}
              customCatalog={customCatalog}
              onPlaceOrder={handlePlaceOrder}
              onCreateQuickAlert={handleAddAlert}
            />
          </div>
        )}

        {activeTab === 'PORTFOLIO' && (
          <PortfolioView
            state={portfolio}
            summary={portfolioSummary}
            quotesMap={quotesMap}
            onDepositCash={handleDepositCash}
            onWithdrawCash={handleWithdrawCash}
            onResetPortfolio={handleResetPortfolio}
            onCancelOrder={handleCancelOrder}
            onUpdateOrderPrice={handleUpdateOrderPrice}
            onTradeSymbol={(sym) => {
              setSelectedSymbol(sym);
              setActiveTab('TRADE');
            }}
          />
        )}

        {activeTab === 'SIMULATOR' && (
          <ScenarioSimulatorView
            state={portfolio}
            summary={portfolioSummary}
            quotesMap={quotesMap}
            allStocks={allStocks}
          />
        )}

        {activeTab === 'ALERTS' && (
          <AlertsAndLedgerView
            state={portfolio}
            summary={portfolioSummary}
            stocks={allStocks}
            quotesMap={quotesMap}
            userProfile={currentUser}
            onAddAlert={handleAddAlert}
            onRemoveAlert={handleRemoveAlert}
            onMarkNotificationsRead={() =>
              setPortfolio((prev) => markAllNotificationsRead(prev))
            }
            onClearNotifications={() =>
              setPortfolio((prev) => clearNotifications(prev))
            }
          />
        )}
      </main>

      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="toast-card">
              <div>
                <div style={{ fontWeight: 700 }}>{t.title}</div>
                <div className="toast-sub">{t.detail}</div>
              </div>
              <button
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#98A2B3',
                  cursor: 'pointer',
                  padding: 2,
                }}
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <ProfileModal
        open={profileOpen}
        user={currentUser}
        onClose={() => setProfileOpen(false)}
        onProfileUpdated={(updated) => setCurrentUser(updated)}
        onSignOut={handleSignOut}
      />

      <ProjectInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  );
}

export default App;
