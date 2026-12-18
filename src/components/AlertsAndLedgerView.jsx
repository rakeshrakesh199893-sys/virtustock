import { Bell, CheckCheck, Download, FileText, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { computePerformanceReport } from '../engine/tradingEngine.js';

function fmtMoney(num) {
  const sign = num < 0 ? '-' : '';
  return `${sign}$${Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AlertsAndLedgerView({
  state,
  summary,
  stocks,
  quotesMap,
  userProfile,
  onAddAlert,
  onRemoveAlert,
  onMarkNotificationsRead,
  onClearNotifications,
}) {
  const [symbol, setSymbol] = useState('AAPL');
  const [condition, setCondition] = useState('ABOVE');
  const [targetPrice, setTargetPrice] = useState(() => {
    const p = quotesMap?.AAPL?.price;
    return p ? (p * 1.02).toFixed(2) : '232.00';
  });
  const [editedPrice, setEditedPrice] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState(null);

  const [txFilter, setTxFilter] = useState('ALL');
  const [txSearch, setTxSearch] = useState('');

  const livePrice = quotesMap[symbol]?.price ?? 0;

  useEffect(() => {
    if (!editedPrice && livePrice > 0) {
      setTargetPrice((livePrice * (condition === 'ABOVE' ? 1.02 : 0.98)).toFixed(2));
    }
  }, [livePrice, condition, editedPrice]);

  const report = useMemo(
    () => computePerformanceReport(state, summary),
    [state, summary]
  );

  const handleCreateAlert = (e) => {
    e.preventDefault();
    const res = onAddAlert({
      symbol,
      condition,
      targetPrice: Number(targetPrice),
    });
    if (res.ok) {
      setAlertFeedback({
        type: 'ok',
        text: `Alert set for ${symbol} ${condition.toLowerCase()} $${Number(targetPrice).toFixed(2)}.`,
      });
    } else {
      setAlertFeedback({ type: 'err', text: res.error });
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return state.transactions.filter((tx) => {
      const matchType = txFilter === 'ALL' || tx.type === txFilter;
      const matchQuery =
        !q ||
        tx.symbol.toLowerCase().includes(q) ||
        (tx.note && tx.note.toLowerCase().includes(q));
      return matchType && matchQuery;
    });
  }, [state.transactions, txFilter, txSearch]);

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Type', 'OrderType', 'Symbol', 'Quantity', 'Price', 'Total', 'RealizedPnL', 'Note'];
    const rows = filteredTransactions.map((tx) => [
      new Date(tx.timestamp).toISOString(),
      tx.type,
      tx.orderType,
      tx.symbol,
      tx.quantity,
      tx.price,
      tx.total,
      tx.realizedPnL ?? '',
      `"${(tx.note || '').replaceAll('"', '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'virtustock-transactions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadReport = () => {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>VirtuStock Performance Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:780px;margin:40px auto;color:#101828;line-height:1.5}
h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #e3e6ec;padding:8px 10px;text-align:left;font-size:13px}th{background:#f7f8fa}</style></head>
<body>
<h1>VirtuStock Performance Report</h1>
<p>Trader: <strong>${userProfile?.name || 'Demo Trader'}</strong> (${userProfile?.email || ''}) · Risk Profile: ${userProfile?.riskTolerance || 'Moderate'} · Generated: ${new Date().toLocaleString()}</p>
<table>
<tr><th>Total Equity</th><td>${fmtMoney(summary.totalEquity)}</td><th>Total Return</th><td>${fmtMoney(report.totalReturn)} (${report.totalReturnPct.toFixed(2)}%)</td></tr>
<tr><th>Net Realized P&L</th><td>${fmtMoney(report.netRealizedPnL)}</td><th>Unrealized P&L</th><td>${fmtMoney(summary.unrealizedPnL)}</td></tr>
<tr><th>Total Trades</th><td>${report.totalTrades} (${report.buyCount} Buy / ${report.sellCount} Sell)</td><th>Win Rate</th><td>${report.winRate === null ? 'N/A' : report.winRate.toFixed(1) + '%'}</td></tr>
<tr><th>Diversification Score</th><td>${summary.diversificationScore} / 100</td><th>Traded Volume</th><td>${fmtMoney(report.totalVolumeTraded)}</td></tr>
</table>
<h2>Recent Transactions</h2>
<table><thead><tr><th>Time</th><th>Type</th><th>Order</th><th>Asset</th><th>Qty</th><th>Price</th><th>Total</th><th>Realized P&L</th></tr></thead>
<tbody>${state.transactions.slice(0, 40).map((t) => `<tr><td>${new Date(t.timestamp).toLocaleString()}</td><td>${t.type}</td><td>${t.orderType}</td><td>${t.symbol}</td><td>${t.quantity}</td><td>$${Number(t.price).toFixed(2)}</td><td>$${Number(t.total).toFixed(2)}</td><td>${t.realizedPnL === null ? '—' : fmtMoney(t.realizedPnL)}</td></tr>`).join('')}</tbody></table>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'virtustock-performance-report.html';
    link.click();
    URL.revokeObjectURL(url);
  };

  const notifications = state.notifications || [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Module 9: Performance Report Summary */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Trading Performance Report</h2>
            <div className="helper-note">
              Realized win/loss analytics across {report.totalTrades} executed orders.
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={handleDownloadReport}>
            <FileText size={13} />
            Download report
          </button>
        </div>

        <div className="stats-strip tabular" style={{ borderTop: 'none' }}>
          <div className="stat-cell">
            <div className="stat-label">Executed Trades</div>
            <div className="stat-val">
              {report.totalTrades}{' '}
              <span className="helper-note">({report.buyCount}B / {report.sellCount}S)</span>
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Win Rate (Closed Sells)</div>
            <div className="stat-val">
              {report.winRate === null ? '—' : `${report.winRate.toFixed(1)}%`}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Profit Factor</div>
            <div className="stat-val">
              {report.profitFactor === null
                ? '—'
                : report.profitFactor === Infinity
                ? '∞'
                : report.profitFactor.toFixed(2)}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Best Closed Trade</div>
            <div className="stat-val gain-text">
              {report.bestTrade
                ? `${report.bestTrade.symbol} (${report.bestTrade.realizedPnL >= 0 ? '+' : ''}${fmtMoney(report.bestTrade.realizedPnL)})`
                : '—'}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Total Volume Traded</div>
            <div className="stat-val">{fmtMoney(report.totalVolumeTraded)}</div>
          </div>
        </div>
      </section>

      <div className="alerts-grid">
        {/* Left Column: Price Alerts + Notification Center */}
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Price Alerts</h2>
              <span className="helper-note">
                {state.alerts.filter((a) => a.status === 'ACTIVE').length} active
              </span>
            </div>

            <form className="ticket-body" onSubmit={handleCreateAlert}>
              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="alert-symbol">Stock</label>
                  <span className="helper-note tabular">Live: ${livePrice.toFixed(2)}</span>
                </div>
                <select
                  id="alert-symbol"
                  className="input-control"
                  value={symbol}
                  onChange={(e) => {
                    const nextSym = e.target.value;
                    setSymbol(nextSym);
                    setEditedPrice(false);
                    const nextP = quotesMap[nextSym]?.price;
                    if (nextP) {
                      setTargetPrice((nextP * (condition === 'ABOVE' ? 1.02 : 0.98)).toFixed(2));
                    }
                  }}
                >
                  {stocks.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="alert-cond" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  Trigger condition
                </label>
                <select
                  id="alert-cond"
                  className="input-control"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  <option value="ABOVE">Price rises above or equals</option>
                  <option value="BELOW">Price drops below or equals</option>
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="alert-price" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  Target price ($)
                </label>
                <input
                  id="alert-price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="input-control tabular"
                  value={targetPrice}
                  onChange={(e) => {
                    setEditedPrice(true);
                    setTargetPrice(e.target.value);
                  }}
                />
              </div>

              {alertFeedback && (
                <div className={`feedback-banner ${alertFeedback.type}`}>{alertFeedback.text}</div>
              )}

              <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }}>
                <Bell size={14} />
                Create price alert
              </button>
            </form>

            <div style={{ borderTop: '1px solid var(--border-hairline)' }}>
              {state.alerts.length === 0 ? (
                <div className="empty-state">No price alerts configured yet.</div>
              ) : (
                state.alerts.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      padding: '11px 16px',
                      borderBottom: '1px solid var(--border-hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }} className="tabular">
                        {a.symbol}{' '}
                        <span style={{ fontWeight: 500, color: 'var(--ink-secondary)' }}>
                          {a.condition === 'ABOVE' ? '≥' : '≤'} ${a.targetPrice.toFixed(2)}
                        </span>
                      </div>
                      <div className="helper-note">
                        {a.status === 'ACTIVE' ? (
                          'Watching live market price'
                        ) : (
                          <span className="gain-text">
                            Triggered at ${a.triggeredPrice?.toFixed(2)} ·{' '}
                            {new Date(a.triggeredAt).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => onRemoveAlert(a.id)}
                      aria-label={`Delete alert for ${a.symbol}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Notification Center */}
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">Notification Center</h2>
                <div className="helper-note">{unreadCount} unread</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {unreadCount > 0 && (
                  <button type="button" className="btn-ghost" onClick={onMarkNotificationsRead}>
                    <CheckCheck size={13} />
                    Mark read
                  </button>
                )}
                {notifications.length > 0 && (
                  <button type="button" className="btn-ghost" onClick={onClearNotifications}>
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div style={{ maxHeight: 280, overflowY: 'auto' }}>
              {notifications.length === 0 ? (
                <div className="empty-state">No notifications yet.</div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '10px 16px',
                      borderBottom: '1px solid var(--border-hairline)',
                      background: n.read ? 'transparent' : 'var(--accent-brand-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 12.5 }}>{n.title}</strong>
                      <span className="helper-note tabular">
                        {new Date(n.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="helper-note" style={{ marginTop: 2 }}>{n.detail}</div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Trading History Ledger */}
        <section className="panel">
          <div className="panel-header" style={{ flexWrap: 'wrap' }}>
            <h2 className="panel-title">Trading History Ledger</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="search-input"
                style={{ width: 160, paddingLeft: 10 }}
                placeholder="Filter ticker or note"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                aria-label="Filter transactions"
              />
              <select
                className="sector-select"
                style={{ width: 'auto' }}
                value={txFilter}
                onChange={(e) => setTxFilter(e.target.value)}
                aria-label="Filter transaction type"
              >
                <option value="ALL">All types</option>
                <option value="BUY">Buy</option>
                <option value="SELL">Sell</option>
                <option value="DEPOSIT">Deposits</option>
                <option value="WITHDRAW">Withdrawals</option>
              </select>
              <button type="button" className="btn-ghost" onClick={handleExportCsv}>
                <Download size={13} />
                Export CSV
              </button>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="empty-state">No matching transactions recorded.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table tabular">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Order</th>
                    <th>Asset</th>
                    <th className="num">Qty</th>
                    <th className="num">Price</th>
                    <th className="num">Total</th>
                    <th className="num">Realized P&amp;L</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <div>{new Date(tx.timestamp).toLocaleDateString()}</div>
                        <div className="helper-note">{new Date(tx.timestamp).toLocaleTimeString()}</div>
                      </td>
                      <td>
                        <span
                          className={
                            tx.type === 'BUY'
                              ? 'gain-pill'
                              : tx.type === 'SELL'
                              ? 'loss-pill'
                              : 'sector-tag'
                          }
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td>{tx.orderType}</td>
                      <td>
                        <strong>{tx.symbol}</strong>
                        <div className="helper-note">{tx.note}</div>
                      </td>
                      <td className="num">
                        {tx.type === 'DEPOSIT' || tx.type === 'WITHDRAW' ? '—' : tx.quantity}
                      </td>
                      <td className="num">
                        ${Number(tx.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="num">
                        <strong>
                          ${Number(tx.total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </td>
                      <td className="num">
                        {tx.realizedPnL === null || tx.realizedPnL === undefined ? (
                          '—'
                        ) : (
                          <span className={tx.realizedPnL >= 0 ? 'gain-text' : 'loss-text'}>
                            {tx.realizedPnL >= 0 ? '+' : '-'}$
                            {Math.abs(tx.realizedPnL).toFixed(2)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
