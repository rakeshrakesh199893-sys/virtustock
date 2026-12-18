import { X } from 'lucide-react';

const TEAM_MEMBERS = [
  { name: 'Dharani.M', reg: '25MID0110' },
  { name: 'T.Sai Sreeja Reddy', reg: '25MID0128' },
  { name: 'Janani U', reg: '25MID0135' },
  { name: 'Deepak.M', reg: '25MID0202' },
  { name: 'Prasheetha.K', reg: '25MID0230' },
  { name: 'Bharathraj.P', reg: '25MID0231' },
];

const SPRINTS = [
  {
    sprint: 'Sprint 1',
    scope: 'Virtual Wallet Management & Real-Market Quote Feed',
    status: 'Completed',
  },
  {
    sprint: 'Sprint 2',
    scope: 'Simulated Market & Limit Order Execution Engine',
    status: 'Completed',
  },
  {
    sprint: 'Sprint 3',
    scope: 'Automatic Portfolio Updates, P&L & Equity Curve Analytics',
    status: 'Completed',
  },
  {
    sprint: 'Sprint 4',
    scope: 'Sector Diversification Analyzer, Price Alerts & Transaction Ledger',
    status: 'Completed',
  },
];

export function ProjectInfoModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="proj-modal-title">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <h2 id="proj-modal-title" className="serif-editorial" style={{ margin: 0, fontSize: 24 }}>
              VirtuStock: Real-Market Based Virtual Stock Trading & Portfolio Analytics
            </h2>
            <p className="helper-note" style={{ marginTop: 4 }}>
              Software Development Model: Agile Iterative Sprints
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close project details">
            <X size={16} />
          </button>
        </div>

        <div style={{ marginTop: 18, display: 'grid', gap: 16 }}>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Problem Statement</h3>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 13.5 }}>
              Beginner investors often lack practical experience in stock-market trading, struggling with price movements, buying/selling operations, managing multiple holdings, calculating profit and loss, and analyzing portfolio diversification without risking real capital.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Proposed Solution</h3>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 13.5 }}>
              VirtuStock pairs real-market quotes and historical price series with a risk-free virtual wallet, simulated market and limit orders, automatic weighted-average portfolio accounting, realized and unrealized P&amp;L analytics, sector diversification scoring, price alerts, and a full transaction ledger.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Agile Sprint Breakdown</h3>
            <div className="panel" style={{ overflow: 'hidden' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Iteration</th>
                    <th>Modules Delivered</th>
                    <th className="num">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {SPRINTS.map((item) => (
                    <tr key={item.sprint}>
                      <td><strong>{item.sprint}</strong></td>
                      <td>{item.scope}</td>
                      <td className="num"><span className="gain-pill">{item.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Project Team</h3>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: 8,
              }}
            >
              {TEAM_MEMBERS.map((m) => (
                <div
                  key={m.reg}
                  style={{
                    padding: '9px 12px',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-canvas)',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{m.name}</div>
                  <div className="tabular" style={{ color: 'var(--ink-muted)' }}>{m.reg}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
