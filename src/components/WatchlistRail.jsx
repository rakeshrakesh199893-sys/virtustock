import { Plus, RefreshCw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sparkline } from './Sparkline.jsx';

export function WatchlistRail({
  stocks,
  selectedSymbol,
  onSelectSymbol,
  quotesMap,
  liveFeedConnected,
  onRefreshQuotes,
  onAddCustomTicker,
}) {
  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [tickerInput, setTickerInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  const sectors = useMemo(
    () => ['ALL', ...new Set(stocks.map((s) => s.sector))],
    [stocks]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stocks.filter((item) => {
      const matchSector = sectorFilter === 'ALL' || item.sector === sectorFilter;
      const matchQuery =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return matchSector && matchQuery;
    });
  }, [stocks, query, sectorFilter]);

  const handleAddTicker = async (e) => {
    e.preventDefault();
    const sym = tickerInput.trim().toUpperCase();
    if (!sym) return;
    setAdding(true);
    setAddError('');
    const res = await onAddCustomTicker(sym);
    setAdding(false);
    if (res.ok) {
      setTickerInput('');
      onSelectSymbol(sym);
    } else {
      setAddError(res.error || 'Could not add ticker.');
    }
  };

  return (
    <aside className="panel" aria-label="Market Watchlist">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Market Data</h2>
          <div className="helper-note">
            {liveFeedConnected ? 'Real-market feed active' : 'Calibrated market feed'} · {filtered.length} tickers
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={onRefreshQuotes}
          title="Refresh live market quotes now"
          aria-label="Refresh live market quotes"
        >
          <RefreshCw size={13} />
        </button>
      </div>

      <div className="watchlist-controls">
        <div className="search-box">
          <Search size={14} />
          <input
            type="text"
            className="search-input"
            placeholder="Filter watchlist"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search stocks"
          />
        </div>

        <select
          className="sector-select"
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          aria-label="Filter by sector"
        >
          {sectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec === 'ALL' ? 'All sectors' : sec}
            </option>
          ))}
        </select>

        <form onSubmit={handleAddTicker} style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="search-input"
            style={{ paddingLeft: 10, fontSize: 12 }}
            placeholder="Add ticker (e.g. META, NFLX)"
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value)}
            aria-label="Add real-market ticker symbol"
          />
          <button
            type="submit"
            className="btn-ghost"
            disabled={adding}
            style={{ whiteSpace: 'nowrap' }}
          >
            <Plus size={13} />
            {adding ? '...' : 'Add'}
          </button>
        </form>
        {addError && (
          <div style={{ fontSize: 11.5, color: 'var(--signal-loss)' }}>{addError}</div>
        )}
      </div>

      <div className="watchlist-items">
        {filtered.length === 0 ? (
          <div className="empty-state">No stocks match "{query}".</div>
        ) : (
          filtered.map((stock) => {
            const quote = quotesMap[stock.symbol];
            const price = quote?.price ?? stock.basePrice;
            const prevClose = quote?.prevClose ?? stock.prevClose;
            const diff = price - prevClose;
            const pct = prevClose ? (diff / prevClose) * 100 : 0;
            const positive = diff >= 0;

            return (
              <button
                key={stock.symbol}
                type="button"
                className={`watchlist-row ${selectedSymbol === stock.symbol ? 'selected' : ''}`}
                onClick={() => onSelectSymbol(stock.symbol)}
              >
                <div>
                  <div className="wl-symbol">{stock.symbol}</div>
                  <div className="wl-name">{stock.name}</div>
                </div>
                <Sparkline
                  points={quote?.sparkline || [prevClose, price]}
                  positive={positive}
                />
                <div className="tabular">
                  <div className="wl-price">${price.toFixed(2)}</div>
                  <div className={`wl-change ${positive ? 'gain-text' : 'loss-text'}`}>
                    {positive ? '+' : ''}
                    {pct.toFixed(2)}%
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
