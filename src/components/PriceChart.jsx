import { useMemo, useState } from 'react';

export function PriceChart({
  points = [],
  prevClose,
  timeframe,
  activeOrders = [],
  activeAlerts = [],
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 680;
  const height = 260;
  const padLeft = 10;
  const padRight = 64;
  const padTop = 16;
  const padBottom = 28;

  const chartStats = useMemo(() => {
    if (!points.length) return null;
    const vals = points.flatMap((p) => [p.l, p.h, p.c]);
    if (typeof prevClose === 'number' && timeframe === '1D') {
      vals.push(prevClose);
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const pad = Math.max((rawMax - rawMin) * 0.1, rawMax * 0.002);
    const min = rawMin - pad;
    const max = rawMax + pad;
    const span = max - min || 1;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const toX = (idx) =>
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const toY = (price) => padTop + (1 - (price - min) / span) * plotH;

    const linePts = points.map((p, i) => `${toX(i).toFixed(1)},${toY(p.c).toFixed(1)}`);
    const areaPath =
      `M ${toX(0).toFixed(1)},${(padTop + plotH).toFixed(1)} ` +
      points.map((p, i) => `L ${toX(i).toFixed(1)},${toY(p.c).toFixed(1)}`).join(' ') +
      ` L ${toX(points.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`;

    const first = points[0].c;
    const last = points[points.length - 1].c;
    const refBase = timeframe === '1D' && prevClose ? prevClose : first;
    const isUp = last >= refBase;

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
      const price = min + (1 - frac) * span;
      return { y: padTop + frac * plotH, label: `$${price.toFixed(2)}` };
    });

    return {
      min,
      max,
      plotW,
      plotH,
      toX,
      toY,
      linePts,
      areaPath,
      isUp,
      yTicks,
    };
  }, [points, prevClose, timeframe]);

  if (!chartStats || points.length === 0) {
    return <div className="empty-state">Loading market price series...</div>;
  }

  const activeIdx = hoverIdx !== null && points[hoverIdx] ? hoverIdx : points.length - 1;
  const activePoint = points[activeIdx];
  const strokeColor = chartStats.isUp ? '#0E7C52' : '#C83232';
  const fillColor = chartStats.isUp ? 'rgba(14, 124, 82, 0.09)' : 'rgba(200, 50, 50, 0.09)';

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const frac = (relX - padLeft) / chartStats.plotW;
    const idx = Math.max(0, Math.min(points.length - 1, Math.round(frac * (points.length - 1))));
    setHoverIdx(idx);
  };

  const formatTime = (ts) => {
    const d = new Date(ts);
    if (timeframe === '1D' || timeframe === '1W') {
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="chart-wrap">
      <div className="chart-hover-bar tabular">
        <span>
          <strong>{hoverIdx !== null ? 'Inspecting:' : 'Latest bar:'}</strong>{' '}
          {formatTime(activePoint.t)}
        </span>
        <span>
          O <strong>${activePoint.o.toFixed(2)}</strong> &nbsp;
          H <strong>${activePoint.h.toFixed(2)}</strong> &nbsp;
          L <strong>${activePoint.l.toFixed(2)}</strong> &nbsp;
          C <strong>${activePoint.c.toFixed(2)}</strong>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Stock price chart"
      >
        {/* Horizontal gridlines and right-axis price ticks */}
        {chartStats.yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={tick.y}
              y2={tick.y}
              stroke="#EEF1F5"
              strokeWidth="1"
            />
            <text
              x={width - padRight + 8}
              y={tick.y + 4}
              fontSize="10.5"
              fill="#667085"
              className="tabular"
            >
              {tick.label}
            </text>
          </g>
        ))}

        {/* Previous close reference line on 1D */}
        {timeframe === '1D' &&
          typeof prevClose === 'number' &&
          prevClose >= chartStats.min &&
          prevClose <= chartStats.max && (
            <g>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={chartStats.toY(prevClose)}
                y2={chartStats.toY(prevClose)}
                stroke="#98A2B3"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <rect
                x={width - padRight - 118}
                y={chartStats.toY(prevClose) - 17}
                width="114"
                height="15"
                rx="3"
                fill="rgba(255,255,255,0.9)"
              />
              <text
                x={width - padRight - 6}
                y={chartStats.toY(prevClose) - 6}
                textAnchor="end"
                fontSize="10"
                fill="#475467"
                className="tabular"
              >
                Prev Close ${prevClose.toFixed(2)}
              </text>
            </g>
          )}

        {/* Active Limit Order target lines */}
        {activeOrders.map((ord) => {
          if (ord.limitPrice < chartStats.min || ord.limitPrice > chartStats.max) return null;
          const y = chartStats.toY(ord.limitPrice);
          return (
            <g key={ord.id}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#1D4ED8"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <text x={padLeft + 6} y={y - 4} fontSize="10" fill="#1D4ED8" fontWeight="600">
                {ord.side} Limit ${ord.limitPrice.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Active Price Alert lines */}
        {activeAlerts.map((alt) => {
          if (alt.targetPrice < chartStats.min || alt.targetPrice > chartStats.max) return null;
          const y = chartStats.toY(alt.targetPrice);
          return (
            <g key={alt.id}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#B45309"
                strokeWidth="1.2"
                strokeDasharray="2 3"
              />
              <text x={padLeft + 6} y={y + 11} fontSize="10" fill="#B45309" fontWeight="600">
                Alert ${alt.targetPrice.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Area fill & price line */}
        <path d={chartStats.areaPath} fill={fillColor} />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.1"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={chartStats.linePts.join(' ')}
        />

        {/* Crosshair */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={chartStats.toX(activeIdx)}
              x2={chartStats.toX(activeIdx)}
              y1={padTop}
              y2={padTop + chartStats.plotH}
              stroke="#98A2B3"
              strokeWidth="1"
            />
            <circle
              cx={chartStats.toX(activeIdx)}
              cy={chartStats.toY(activePoint.c)}
              r="4.5"
              fill={strokeColor}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
