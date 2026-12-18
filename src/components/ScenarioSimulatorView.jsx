import { RotateCcw, Sliders, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SECTOR_COLORS, STOCK_CATALOG } from '../data/marketCatalog.js';
import { simulatePortfolioScenario } from '../engine/tradingEngine.js';

const PRESET_SCENARIOS = [
  {
    id: 'tech-correction',
    name: 'Tech & AI Correction',
    description: 'High-multiple tech and semiconductors pull back sharply while defensives hold steady.',
    broadShockPct: -3,
    sectorShocks: { Technology: -14, Semiconductors: -20, 'Consumer & Retail': -6, Healthcare: 2 },
  },
  {
    id: 'rate-hike',
    name: 'Interest Rate Shock',
    description: 'Higher yields pressure growth equities while bank net interest margins expand.',
    broadShockPct: -5,
    sectorShocks: { Technology: -9, 'Consumer & Retail': -7, Financials: 6, Energy: 2 },
  },
  {
    id: 'energy-spike',
    name: 'Oil & Energy Spike',
    description: 'Crude supply tightness lifts energy producers and weighs on consumer spending.',
    broadShockPct: -4,
    sectorShocks: { Energy: 18, 'Consumer & Retail': -8, Technology: -3 },
  },
  {
    id: 'ai-rally',
    name: 'Broad Growth Rally',
    description: 'Strong earnings lift indices with semiconductors and tech leading upside.',
    broadShockPct: 6,
    sectorShocks: { Semiconductors: 16, Technology: 10, Financials: 4 },
  },
  {
    id: 'market-crash',
    name: 'Broad Market Selloff (-20%)',
    description: 'Systemic risk-off drawdown across all equity sectors; cash buffers cushion total equity.',
    broadShockPct: -20,
    sectorShocks: {},
  },
];

function fmtMoney(num) {
  const sign = num < 0 ? '-' : '';
  return `${sign}$${Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ScenarioSimulatorView({ state, summary, quotesMap, allStocks }) {
  const [broadShockPct, setBroadShockPct] = useState(-10);
  const [sectorShocks, setSectorShocks] = useState({
    Technology: -8,
    Semiconductors: -12,
    Financials: 0,
    Healthcare: 2,
    'Consumer & Retail': -4,
    Energy: 3,
    'Index ETF': 0,
  });
  const [activePreset, setActivePreset] = useState('');

  // Optional hypothetical trade to test how adding a hedge or position changes impact
  const [enableHypo, setEnableHypo] = useState(false);
  const [hypoSymbol, setHypoSymbol] = useState('SPY');
  const [hypoQty, setHypoQty] = useState('15');

  const sectors = useMemo(
    () => [...new Set(allStocks.map((s) => s.sector))],
    [allStocks]
  );

  const hypoStock = allStocks.find((s) => s.symbol === hypoSymbol) || STOCK_CATALOG[0];
  const hypoPrice = quotesMap[hypoSymbol]?.price ?? hypoStock.basePrice ?? 100;

  const simulation = useMemo(
    () =>
      simulatePortfolioScenario({
        state,
        summary,
        broadShockPct,
        sectorShocks,
        hypotheticalBuy: enableHypo
          ? {
              symbol: hypoSymbol,
              name: hypoStock.name,
              sector: hypoStock.sector,
              quantity: Math.max(0, Math.floor(Number(hypoQty) || 0)),
              price: hypoPrice,
            }
          : null,
      }),
    [state, summary, broadShockPct, sectorShocks, enableHypo, hypoSymbol, hypoQty, hypoStock, hypoPrice]
  );

  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    setBroadShockPct(preset.broadShockPct);
    const nextSec = {};
    for (const sec of sectors) {
      nextSec[sec] = preset.sectorShocks[sec] || 0;
    }
    setSectorShocks(nextSec);
  };

  const resetShocks = () => {
    setActivePreset('');
    setBroadShockPct(0);
    const nextSec = {};
    for (const sec of sectors) nextSec[sec] = 0;
    setSectorShocks(nextSec);
  };

  const isGain = simulation.netImpact >= 0;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Impact Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Current Portfolio Baseline</div>
          <div className="kpi-value tabular">{fmtMoney(simulation.preEquity)}</div>
          <div className="kpi-sub tabular">
            Cash reserve: {fmtMoney(simulation.simCash)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Simulated Portfolio Value</div>
          <div className="kpi-value tabular">{fmtMoney(simulation.postEquity)}</div>
          <div className="kpi-sub">Projected value after scenario shocks</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Projected Scenario Impact</div>
          <div className={`kpi-value tabular ${isGain ? 'gain-text' : 'loss-text'}`}>
            {isGain ? '+' : ''}
            {fmtMoney(simulation.netImpact)}
          </div>
          <div className={`kpi-sub tabular ${isGain ? 'gain-text' : 'loss-text'}`}>
            {isGain ? '+' : ''}
            {simulation.netImpactPct.toFixed(2)}% of total portfolio
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Cash Buffer Cushion</div>
          <div className="kpi-value tabular">
            {simulation.preEquity > 0
              ? ((simulation.simCash / simulation.preEquity) * 100).toFixed(1)
              : '100.0'}
            %
          </div>
          <div className="kpi-sub">Uninvested cash unaffected by equity drops</div>
        </div>
      </div>

      {/* Presets Strip */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">What-If Market Scenario Presets</h2>
            <div className="helper-note">
              Stress-test your current holdings against historical-style macro shocks or rallies.
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={resetShocks}>
            <RotateCcw size={13} />
            Zero all shocks
          </button>
        </div>

        <div
          style={{
            padding: '14px 18px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 10,
          }}
        >
          {PRESET_SCENARIOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border:
                  activePreset === preset.id
                    ? '1.5px solid var(--accent-brand)'
                    : '1px solid var(--border-hairline)',
                background:
                  activePreset === preset.id ? 'var(--accent-brand-soft)' : 'var(--bg-canvas)',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{preset.name}</div>
              <div className="helper-note">{preset.description}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Sliders + Hypothetical Trade + Holding Impact Table */}
      <div className="analytics-split">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Sliders size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
              Market &amp; Sector Shock Controls
            </h2>
          </div>

          <div style={{ padding: '16px 18px', display: 'grid', gap: 14 }}>
            <div
              style={{
                padding: '12px 14px',
                background: 'var(--bg-canvas)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <div className="field-label-row" style={{ marginBottom: 6 }}>
                <span>Broad Market Move (applies to all equities)</span>
                <strong
                  className={`tabular ${broadShockPct >= 0 ? 'gain-text' : 'loss-text'}`}
                >
                  {broadShockPct >= 0 ? '+' : ''}
                  {broadShockPct}%
                </strong>
              </div>
              <input
                type="range"
                min="-30"
                max="30"
                step="1"
                value={broadShockPct}
                onChange={(e) => {
                  setActivePreset('');
                  setBroadShockPct(Number(e.target.value));
                }}
                style={{ width: '100%' }}
                aria-label="Broad market shock percentage"
              />
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                Additional Sector Adjustments
              </div>
              {sectors.map((sec) => {
                const val = sectorShocks[sec] || 0;
                return (
                  <div key={sec} style={{ display: 'grid', gap: 4 }}>
                    <div className="field-label-row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <span
                          className="swatch"
                          style={{ background: SECTOR_COLORS[sec] || '#64748B' }}
                        />
                        {sec}
                      </span>
                      <span className={`tabular ${val >= 0 ? 'gain-text' : 'loss-text'}`}>
                        {val >= 0 ? '+' : ''}
                        {val}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-25"
                      max="25"
                      step="1"
                      value={val}
                      onChange={(e) => {
                        setActivePreset('');
                        setSectorShocks((prev) => ({
                          ...prev,
                          [sec]: Number(e.target.value),
                        }));
                      }}
                      style={{ width: '100%' }}
                      aria-label={`${sec} shock percentage`}
                    />
                  </div>
                );
              })}
            </div>

            {/* What-If Hypothetical Purchase */}
            <div
              style={{
                paddingTop: 12,
                borderTop: '1px solid var(--border-hairline)',
                display: 'grid',
                gap: 10,
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={enableHypo}
                  onChange={(e) => setEnableHypo(e.target.checked)}
                />
                Test a hypothetical position before trading
              </label>

              {enableHypo && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
                  <select
                    className="input-control"
                    value={hypoSymbol}
                    onChange={(e) => setHypoSymbol(e.target.value)}
                    aria-label="Hypothetical stock"
                  >
                    {allStocks.map((s) => (
                      <option key={s.symbol} value={s.symbol}>
                        {s.symbol} ({s.sector}) — ${(quotesMap[s.symbol]?.price ?? s.basePrice ?? 100).toFixed(2)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    className="input-control tabular"
                    value={hypoQty}
                    onChange={(e) => setHypoQty(e.target.value)}
                    aria-label="Hypothetical share quantity"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Holding-by-Holding Stress Impact</h2>
            <span className="helper-note">{simulation.impactedHoldings.length} positions</span>
          </div>

          {simulation.impactedHoldings.length === 0 ? (
            <div className="empty-state">
              You currently hold 100% cash, or enable a hypothetical trade on the left to simulate stock market shocks.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table tabular">
                <thead>
                  <tr>
                    <th>Stock</th>
                    <th>Sector</th>
                    <th className="num">Shock</th>
                    <th className="num">Simulated Price</th>
                    <th className="num">Value Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {simulation.impactedHoldings.map((h) => {
                    const pos = h.deltaValue >= 0;
                    return (
                      <tr key={h.symbol}>
                        <td>
                          <strong>{h.symbol}</strong>
                          <div className="helper-note">{h.quantity} shares</div>
                        </td>
                        <td><span className="sector-tag">{h.sector}</span></td>
                        <td className={`num ${h.totalShockPct >= 0 ? 'gain-text' : 'loss-text'}`}>
                          {h.totalShockPct >= 0 ? '+' : ''}
                          {h.totalShockPct}%
                        </td>
                        <td className="num">
                          ${h.shockedPrice.toFixed(2)}
                          <div className="helper-note">from ${h.currentPrice.toFixed(2)}</div>
                        </td>
                        <td className="num">
                          <span className={pos ? 'gain-pill' : 'loss-pill'}>
                            {pos ? <TrendingUp size={12} style={{ verticalAlign: -1, marginRight: 3 }} /> : <TrendingDown size={12} style={{ verticalAlign: -1, marginRight: 3 }} />}
                            {pos ? '+' : ''}
                            {fmtMoney(h.deltaValue)}
                          </span>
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
    </div>
  );
}
