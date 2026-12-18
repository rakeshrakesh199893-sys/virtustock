import { AlertTriangle, BellPlus, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { analyzePreTradeRisk, getReservedShares } from '../engine/tradingEngine.js';

export function OrderTicket({
  stock,
  currentPrice,
  portfolio,
  summary,
  quotesMap,
  userProfile,
  customCatalog,
  onPlaceOrder,
  onCreateQuickAlert,
}) {
  const [side, setSide] = useState('BUY');
  const [orderType, setOrderType] = useState('MARKET'); // 'MARKET' | 'LIMIT' | 'STOP'
  const [quantity, setQuantity] = useState(String(userProfile?.defaultOrderQty || 5));
  const [limitPrice, setLimitPrice] = useState(currentPrice.toFixed(2));
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const offset =
      orderType === 'STOP'
        ? side === 'BUY'
          ? 1.02
          : 0.98
        : side === 'BUY'
        ? 0.99
        : 1.01;
    setLimitPrice((currentPrice * offset).toFixed(2));
    setFeedback(null);
  }, [stock.symbol]);

  const held = portfolio.holdings[stock.symbol]?.quantity || 0;
  const reserved = getReservedShares(portfolio.openOrders, stock.symbol);
  const availableShares = Math.max(0, held - reserved);

  const qtyNum = Math.max(0, Math.floor(Number(quantity) || 0));
  const execPrice = orderType === 'MARKET' ? currentPrice : Number(limitPrice) || 0;
  const estimatedTotal = qtyNum * execPrice;

  // Module 6: Pre-Trade Risk Intelligence
  const riskReport = useMemo(
    () =>
      analyzePreTradeRisk({
        state: portfolio,
        summary,
        quotesMap,
        stock,
        side,
        quantity: qtyNum,
        execPrice,
        userProfile,
        customCatalog,
      }),
    [portfolio, summary, quotesMap, stock, side, qtyNum, execPrice, userProfile, customCatalog]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onPlaceOrder({
      symbol: stock.symbol,
      side,
      orderType,
      quantity: qtyNum,
      limitPrice: Number(limitPrice),
      currentPrice,
    });
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message });
    } else {
      setFeedback({ type: 'err', text: res.error });
    }
  };

  const handleQuickAlert = () => {
    const cond = side === 'BUY' ? 'BELOW' : 'ABOVE';
    const suggested = Number((currentPrice * (cond === 'BELOW' ? 0.99 : 1.01)).toFixed(2));
    const res = onCreateQuickAlert({
      symbol: stock.symbol,
      condition: cond,
      targetPrice: suggested,
    });
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Alert armed: notify when ${stock.symbol} goes ${cond.toLowerCase()} $${suggested.toFixed(2)}.`,
      });
    }
  };

  return (
    <section className="panel ticket-column" aria-label="Order Execution Ticket">
      <div className="panel-header">
        <h2 className="panel-title">Trade {stock.symbol}</h2>
        <button type="button" className="btn-ghost" onClick={handleQuickAlert}>
          <BellPlus size={13} />
          Quick alert
        </button>
      </div>

      <form className="ticket-body" onSubmit={handleSubmit}>
        <div className="side-switch" role="group" aria-label="Order side">
          <button
            type="button"
            className={`side-btn buy ${side === 'BUY' ? 'active' : ''}`}
            onClick={() => {
              setSide('BUY');
              setFeedback(null);
            }}
          >
            Buy {stock.symbol}
          </button>
          <button
            type="button"
            className={`side-btn sell ${side === 'SELL' ? 'active' : ''}`}
            onClick={() => {
              setSide('SELL');
              setFeedback(null);
            }}
          >
            Sell {stock.symbol}
          </button>
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <span>Order type</span>
          </div>
          <div className="side-switch" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            {['MARKET', 'LIMIT', 'STOP'].map((type) => (
              <button
                key={type}
                type="button"
                className={`tf-btn ${orderType === type ? 'active' : ''}`}
                onClick={() => {
                  setOrderType(type);
                  if (type !== 'MARKET') {
                    const mult =
                      type === 'STOP'
                        ? side === 'BUY'
                          ? 1.02
                          : 0.98
                        : side === 'BUY'
                        ? 0.99
                        : 1.01;
                    setLimitPrice((currentPrice * mult).toFixed(2));
                  }
                }}
              >
                {type === 'MARKET' ? 'Market' : type === 'LIMIT' ? 'Limit' : 'Stop'}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <label htmlFor="qty-input">Shares</label>
            <span className="helper-note tabular">
              {side === 'BUY'
                ? `Max ${Math.floor(portfolio.cashBalance / Math.max(0.01, execPrice || currentPrice))}`
                : `Owned: ${availableShares}`}
            </span>
          </div>
          <input
            id="qty-input"
            type="number"
            min="1"
            step="1"
            className="input-control tabular"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <div className="preset-row">
            {[1, 5, 10, 25].map((preset) => (
              <button
                key={preset}
                type="button"
                className="preset-chip tabular"
                onClick={() => setQuantity(String(preset))}
              >
                {preset}
              </button>
            ))}
            <button
              type="button"
              className="preset-chip"
              onClick={() => {
                const maxQty =
                  side === 'BUY'
                    ? Math.floor(portfolio.cashBalance / Math.max(0.01, execPrice || currentPrice))
                    : availableShares;
                setQuantity(String(Math.max(1, maxQty)));
              }}
            >
              Max
            </button>
          </div>
        </div>

        {orderType !== 'MARKET' && (
          <div className="field-group">
            <div className="field-label-row">
              <label htmlFor="limit-input">
                {orderType === 'STOP' ? 'Stop trigger price ($)' : 'Limit price ($)'}
              </label>
              <span className="helper-note tabular">Now ${currentPrice.toFixed(2)}</span>
            </div>
            <input
              id="limit-input"
              type="number"
              min="0.01"
              step="0.01"
              className="input-control tabular"
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
            />
          </div>
        )}

        <div className="order-summary-box tabular">
          <div className="summary-row">
            <span>
              {orderType === 'MARKET'
                ? 'Market price'
                : orderType === 'LIMIT'
                ? 'Limit price'
                : 'Stop trigger'}
            </span>
            <strong>${(execPrice || 0).toFixed(2)}</strong>
          </div>
          <div className="summary-row">
            <span>Estimated {side === 'BUY' ? 'cost' : 'proceeds'}</span>
            <strong>
              ${estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </div>
          <div className="summary-row">
            <span>Available cash</span>
            <strong>
              ${portfolio.cashBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </strong>
          </div>
        </div>

        {/* Module 6: Pre-Trade Risk Intelligence System */}
        {riskReport.checks.length > 0 && (
          <div
            className={`risk-intel-box ${riskReport.verdict.toLowerCase()}`}
            aria-label="Pre-Trade Risk Intelligence"
          >
            <div className="risk-intel-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5 }}>
                {riskReport.verdict === 'LOW' ? (
                  <ShieldCheck size={14} color="var(--signal-gain)" />
                ) : riskReport.verdict === 'MODERATE' ? (
                  <AlertTriangle size={14} color="var(--signal-warn)" />
                ) : (
                  <ShieldAlert size={14} color="var(--signal-loss)" />
                )}
                Pre-Trade Risk Check
              </span>
              <span
                className={
                  riskReport.verdict === 'LOW'
                    ? 'gain-pill'
                    : riskReport.verdict === 'MODERATE'
                    ? 'warn-pill'
                    : 'loss-pill'
                }
              >
                {riskReport.verdict === 'LOW'
                  ? 'Low Risk'
                  : riskReport.verdict === 'MODERATE'
                  ? 'Moderate Risk'
                  : 'Elevated Risk'}
              </span>
            </div>

            <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
              {riskReport.checks.map((chk, idx) => (
                <div key={idx} style={{ fontSize: 12, lineHeight: 1.4 }}>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                    {chk.status === 'ok' && <CheckCircle2 size={12} color="var(--signal-gain)" />}
                    {chk.status === 'warn' && <AlertTriangle size={12} color="var(--signal-warn)" />}
                    {chk.status === 'risk' && <ShieldAlert size={12} color="var(--signal-loss)" />}
                    <span>{chk.label}</span>
                  </div>
                  <div className="helper-note" style={{ marginLeft: 17 }}>{chk.detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="helper-note" style={{ margin: 0 }}>
          {orderType === 'MARKET'
            ? `Executes immediately at the live market price (~$${currentPrice.toFixed(2)}).`
            : orderType === 'LIMIT'
            ? side === 'BUY'
              ? `Waits until ${stock.symbol} trades at or below $${Number(limitPrice || 0).toFixed(2)}.`
              : `Waits until ${stock.symbol} trades at or above $${Number(limitPrice || 0).toFixed(2)}.`
            : side === 'BUY'
            ? `Triggers a breakout buy if ${stock.symbol} rises to $${Number(limitPrice || 0).toFixed(2)}.`
            : `Stop-loss protection: sells automatically if ${stock.symbol} drops to $${Number(limitPrice || 0).toFixed(2)}.`}
        </p>

        {feedback && (
          <div className={`feedback-banner ${feedback.type}`} role="status">
            {feedback.text}
          </div>
        )}

        <button type="submit" className={`submit-order-btn ${side.toLowerCase()}`}>
          Place virtual {side.toLowerCase()} order
        </button>
      </form>
    </section>
  );
}
