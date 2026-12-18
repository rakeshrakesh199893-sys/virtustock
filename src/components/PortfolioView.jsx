import { Pencil, RotateCcw, Wallet, XCircle } from 'lucide-react';
import { useState } from 'react';

function fmtMoney(num) {
  const sign = num < 0 ? '-' : '';
  return `${sign}$${Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function SectorDonut({ sectors, score }) {
  const size = 164;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  if (!sectors.length) {
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Empty diversification chart">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EEF1F5"
          strokeWidth={stroke}
        />
        <text x="50%" y="48%" textAnchor="middle" fontSize="22" fontWeight="700" fill="#101828">
          0
        </text>
        <text x="50%" y="61%" textAnchor="middle" fontSize="11" fill="#667085">
          Score / 100
        </text>
      </svg>
    );
  }

  let cumulative = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Sector allocation donut chart">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#EEF1F5"
        strokeWidth={stroke}
      />
      {sectors.map((sec) => {
        const dash = (sec.pct / 100) * circumference;
        const offset = -cumulative;
        cumulative += dash;
        return (
          <circle
            key={sec.sector}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={sec.color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circumference}`}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
      })}
      <text
        x="50%"
        y="48%"
        textAnchor="middle"
        fontSize="24"
        fontWeight="700"
        fill="#101828"
        className="tabular"
      >
        {score}
      </text>
      <text x="50%" y="62%" textAnchor="middle" fontSize="11" fill="#667085">
        Diversity score
      </text>
    </svg>
  );
}

function EquityCurve({ history, baseline }) {
  const width = 560;
  const height = 190;
  const padX = 12;
  const padY = 18;

  if (!history || history.length < 2) {
    return (
      <div className="empty-state">
        Place your first trade or let live ticks run to build your equity curve.
      </div>
    );
  }

  const values = history.map((h) => h.equity);
  const min = Math.min(...values, baseline) * 0.999;
  const max = Math.max(...values, baseline) * 1.001;
  const span = max - min || 1;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const toX = (i) => padX + (i / (history.length - 1)) * plotW;
  const toY = (v) => padY + (1 - (v - min) / span) * plotH;

  const pts = history.map((p, i) => `${toX(i).toFixed(1)},${toY(p.equity).toFixed(1)}`);
  const lastEquity = history[history.length - 1].equity;
  const isGain = lastEquity >= baseline;
  const stroke = isGain ? '#0E7C52' : '#C83232';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <line
        x1={padX}
        x2={width - padX}
        y1={toY(baseline)}
        y2={toY(baseline)}
        stroke="#98A2B3"
        strokeDasharray="4 4"
        strokeWidth="1"
      />
      <text x={padX + 4} y={toY(baseline) - 5} fontSize="10.5" fill="#667085" className="tabular">
        Deposited Capital {fmtMoney(baseline)}
      </text>
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
    </svg>
  );
}

export function PortfolioView({
  state,
  summary,
  quotesMap,
  onDepositCash,
  onWithdrawCash,
  onResetPortfolio,
  onCancelOrder,
  onUpdateOrderPrice,
  onTradeSymbol,
}) {
  const [customAmount, setCustomAmount] = useState('5000');
  const [walletMsg, setWalletMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [editPriceVal, setEditPriceVal] = useState('');

  return (
    <div>
      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Portfolio Value</div>
          <div className="kpi-value tabular">{fmtMoney(summary.totalEquity)}</div>
          <div className={`kpi-sub tabular ${summary.totalReturn >= 0 ? 'gain-text' : 'loss-text'}`}>
            {summary.totalReturn >= 0 ? '+' : ''}
            {fmtMoney(summary.totalReturn)} ({summary.totalReturnPct >= 0 ? '+' : ''}
            {summary.totalReturnPct.toFixed(2)}%) all-time
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Virtual Cash Balance</div>
          <div className="kpi-value tabular">{fmtMoney(state.cashBalance)}</div>
          <div className="kpi-sub tabular">
            {summary.reservedCash > 0
              ? `${fmtMoney(summary.reservedCash)} reserved in limit orders`
              : `Invested: ${fmtMoney(summary.investedValue)}`}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Unrealized P&amp;L</div>
          <div className={`kpi-value tabular ${summary.unrealizedPnL >= 0 ? 'gain-text' : 'loss-text'}`}>
            {summary.unrealizedPnL >= 0 ? '+' : ''}
            {fmtMoney(summary.unrealizedPnL)}
          </div>
          <div className="kpi-sub tabular">
            Today: {summary.dayPnL >= 0 ? '+' : ''}
            {fmtMoney(summary.dayPnL)} across {summary.holdingsList.length} holdings
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Realized P&amp;L</div>
          <div className={`kpi-value tabular ${state.realizedPnL >= 0 ? 'gain-text' : 'loss-text'}`}>
            {state.realizedPnL >= 0 ? '+' : ''}
            {fmtMoney(state.realizedPnL)}
          </div>
          <div className="kpi-sub">Locked profit/loss from closed sales</div>
        </div>
      </div>

      {/* Virtual Wallet Management */}
      <div className="wallet-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Wallet size={18} color="var(--accent-brand)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}>Virtual Wallet Management</div>
            <div className="helper-note">
              Deposit or withdraw virtual capital, or reset your simulation back to $100,000.00.
              {walletMsg && <span style={{ marginLeft: 8, color: 'var(--accent-brand)', fontWeight: 600 }}>{walletMsg}</span>}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-ghost tabular" onClick={() => { setWalletMsg(''); onDepositCash(10_000); }}>
            +$10,000
          </button>
          <button type="button" className="btn-ghost tabular" onClick={() => { setWalletMsg(''); onDepositCash(25_000); }}>
            +$25,000
          </button>
          <div style={{ display: 'inline-flex', gap: 6 }}>
            <input
              type="number"
              min="100"
              step="100"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              aria-label="Custom virtual wallet amount"
              className="search-input tabular"
              style={{ width: 100, paddingLeft: 10 }}
            />
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setWalletMsg('');
                onDepositCash(Number(customAmount));
              }}
            >
              Deposit
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                const res = onWithdrawCash(Number(customAmount));
                if (res && !res.ok) setWalletMsg(res.error);
                else setWalletMsg('');
              }}
            >
              Withdraw
            </button>
          </div>

          {!confirmReset ? (
            <button type="button" className="btn-ghost" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={13} />
              Reset wallet
            </button>
          ) : (
            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ background: 'var(--signal-loss)' }}
                onClick={() => {
                  onResetPortfolio();
                  setConfirmReset(false);
                }}
              >
                Confirm reset
              </button>
              <button type="button" className="btn-ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Diversification + Equity Curve */}
      <div className="analytics-split">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Portfolio Diversification Analysis</h2>
            <span className="helper-note">
              {summary.sectorBreakdown.length} active {summary.sectorBreakdown.length === 1 ? 'sector' : 'sectors'}
            </span>
          </div>

          <div className="diversification-body">
            <SectorDonut sectors={summary.sectorBreakdown} score={summary.diversificationScore} />

            <div className="sector-legend">
              {summary.sectorBreakdown.length === 0 ? (
                <div className="helper-note">
                  No equity positions held yet. Buy stocks across different sectors to visualize allocation weights.
                </div>
              ) : (
                summary.sectorBreakdown.map((sec) => (
                  <div key={sec.sector} className="legend-row tabular">
                    <div className="legend-left">
                      <span className="swatch" style={{ background: sec.color }} />
                      <span>{sec.sector}</span>
                    </div>
                    <div>
                      <strong>{sec.pct.toFixed(1)}%</strong>{' '}
                      <span className="helper-note">({fmtMoney(sec.value)})</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="insight-list">
            {summary.insights.map((ins, i) => (
              <div key={i} className={`insight-item ${ins.level}`}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>{ins.title}</div>
                <div style={{ color: 'var(--ink-secondary)' }}>{ins.detail}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Portfolio Equity Curve</h2>
            <span className="helper-note tabular">
              Baseline {fmtMoney(state.initialCapital)}
            </span>
          </div>
          <div style={{ padding: '16px 18px' }}>
            <EquityCurve history={state.equityHistory} baseline={state.initialCapital} />
          </div>

          {/* Asset Weight Breakdown */}
          {summary.holdingsList.length > 0 && (
            <div style={{ padding: '0 18px 18px', display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                Position weights (% of invested equities)
              </div>
              {summary.holdingsList.slice(0, 5).map((h) => {
                const w = summary.investedValue > 0 ? (h.marketValue / summary.investedValue) * 100 : 0;
                return (
                  <div key={h.symbol} style={{ display: 'grid', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="tabular">
                      <span><strong>{h.symbol}</strong> · {h.sector}</span>
                      <span>{w.toFixed(1)}%</span>
                    </div>
                    <div style={{ height: 6, background: 'var(--bg-subtle)', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, w)}%`,
                          height: '100%',
                          background: w > 40 ? 'var(--signal-warn)' : 'var(--accent-brand)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Holdings Table */}
      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-header">
          <h2 className="panel-title">Holdings &amp; Profit / Loss</h2>
          <span className="helper-note">{summary.holdingsList.length} open positions</span>
        </div>

        {summary.holdingsList.length === 0 ? (
          <div className="empty-state">
            You do not hold any stocks yet. Use the Trade Terminal to place your first virtual order.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table tabular">
              <thead>
                <tr>
                  <th>Stock</th>
                  <th>Sector</th>
                  <th className="num">Shares</th>
                  <th className="num">Avg Cost</th>
                  <th className="num">Current Price</th>
                  <th className="num">Market Value</th>
                  <th className="num">Day P&amp;L</th>
                  <th className="num">Unrealized P&amp;L</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {summary.holdingsList.map((h) => {
                  const gain = h.unrealizedPnL >= 0;
                  const dayGain = h.dayPnL >= 0;
                  return (
                    <tr key={h.symbol}>
                      <td>
                        <strong>{h.symbol}</strong>
                        <div className="helper-note">{h.name}</div>
                      </td>
                      <td><span className="sector-tag">{h.sector}</span></td>
                      <td className="num">
                        {h.quantity}
                        {h.reservedShares > 0 && (
                          <div className="helper-note">{h.reservedShares} in sell limit</div>
                        )}
                      </td>
                      <td className="num">${h.avgCost.toFixed(2)}</td>
                      <td className="num">${h.currentPrice.toFixed(2)}</td>
                      <td className="num"><strong>{fmtMoney(h.marketValue)}</strong></td>
                      <td className={`num ${dayGain ? 'gain-text' : 'loss-text'}`}>
                        {dayGain ? '+' : ''}
                        {fmtMoney(h.dayPnL)}
                      </td>
                      <td className="num">
                        <span className={gain ? 'gain-pill' : 'loss-pill'}>
                          {gain ? '+' : ''}
                          {fmtMoney(h.unrealizedPnL)} ({gain ? '+' : ''}
                          {h.unrealizedPct.toFixed(2)}%)
                        </span>
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => onTradeSymbol(h.symbol)}
                        >
                          Trade
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Open Limit & Stop Orders */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Pending Limit &amp; Stop Orders</h2>
          <span className="helper-note">{state.openOrders.length} active</span>
        </div>

        {state.openOrders.length === 0 ? (
          <div className="empty-state">
            No pending orders. Place a Limit or Stop order in the Trade Terminal to execute automatically at your target price.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table tabular">
              <thead>
                <tr>
                  <th>Created</th>
                  <th>Stock</th>
                  <th>Order</th>
                  <th className="num">Shares</th>
                  <th className="num">Target Price</th>
                  <th className="num">Current Market</th>
                  <th className="num">Reserved</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {state.openOrders.map((ord) => {
                  const cur = quotesMap[ord.symbol]?.price ?? ord.limitPrice;
                  const ordType = ord.orderType || 'LIMIT';
                  const isEditing = editingOrderId === ord.id;
                  return (
                    <tr key={ord.id}>
                      <td>{new Date(ord.createdAt).toLocaleTimeString()}</td>
                      <td><strong>{ord.symbol}</strong></td>
                      <td>
                        <span className={ord.side === 'BUY' ? 'gain-pill' : 'loss-pill'}>
                          {ord.side} {ordType}
                        </span>
                      </td>
                      <td className="num">{ord.quantity}</td>
                      <td className="num">
                        {isEditing ? (
                          <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={editPriceVal}
                              onChange={(e) => setEditPriceVal(e.target.value)}
                              className="search-input tabular"
                              style={{ width: 82, padding: '4px 6px' }}
                            />
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ padding: '4px 8px', fontSize: 11.5 }}
                              onClick={() => {
                                onUpdateOrderPrice(ord.id, Number(editPriceVal));
                                setEditingOrderId(null);
                              }}
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <strong>${ord.limitPrice.toFixed(2)}</strong>
                        )}
                      </td>
                      <td className="num">${cur.toFixed(2)}</td>
                      <td className="num">
                        {ord.side === 'BUY'
                          ? fmtMoney(ord.quantity * ord.limitPrice)
                          : `${ord.quantity} shares`}
                      </td>
                      <td className="num">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => {
                              setEditingOrderId(ord.id);
                              setEditPriceVal(ord.limitPrice.toFixed(2));
                            }}
                          >
                            <Pencil size={12} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => onCancelOrder(ord.id)}
                          >
                            <XCircle size={13} />
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
