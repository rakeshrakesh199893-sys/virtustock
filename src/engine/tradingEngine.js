import { CATALOG_BY_SYMBOL, SECTOR_COLORS, STOCK_CATALOG } from '../data/marketCatalog.js';

export const DEFAULT_STARTING_CASH = 100_000;

export function createInitialPortfolioState() {
  return {
    cashBalance: DEFAULT_STARTING_CASH,
    initialCapital: DEFAULT_STARTING_CASH,
    realizedPnL: 0,
    holdings: {}, // { [symbol]: { symbol, quantity, avgCost } }
    openOrders: [], // Pending LIMIT / STOP orders
    transactions: [
      {
        id: 'tx-init-wallet',
        timestamp: Date.now(),
        type: 'DEPOSIT',
        symbol: 'USD',
        orderType: 'WALLET',
        quantity: 1,
        price: DEFAULT_STARTING_CASH,
        total: DEFAULT_STARTING_CASH,
        realizedPnL: null,
        note: 'Starting virtual trading capital',
      },
    ],
    alerts: [], // { id, symbol, condition: 'ABOVE' | 'BELOW', targetPrice, status: 'ACTIVE' | 'TRIGGERED', createdAt, triggeredAt, triggeredPrice }
    notifications: [
      {
        id: 'notif-welcome',
        kind: 'SYSTEM',
        title: 'Virtual Wallet Ready',
        detail: 'Funded with $100,000.00 in risk-free virtual capital.',
        timestamp: Date.now(),
        read: false,
      },
    ],
    equityHistory: [
      {
        t: Date.now() - 60_000,
        equity: DEFAULT_STARTING_CASH,
      },
    ],
  };
}

export function getReservedCash(openOrders) {
  return (openOrders || [])
    .filter((o) => o.status === 'PENDING' && o.side === 'BUY')
    .reduce((sum, o) => sum + o.quantity * o.limitPrice, 0);
}

export function getReservedShares(openOrders, symbol) {
  return (openOrders || [])
    .filter((o) => o.status === 'PENDING' && o.side === 'SELL' && o.symbol === symbol)
    .reduce((sum, o) => sum + o.quantity, 0);
}

function appendNotification(state, { kind, title, detail }) {
  const entry = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    title,
    detail,
    timestamp: Date.now(),
    read: false,
  };
  return [entry, ...(state.notifications || [])].slice(0, 60);
}

function executeFill(state, { symbol, side, orderType, quantity, fillPrice, note }) {
  const nextHoldings = { ...state.holdings };
  const existing = nextHoldings[symbol] || { symbol, quantity: 0, avgCost: 0 };
  const totalValue = Number((quantity * fillPrice).toFixed(2));
  let nextCash = state.cashBalance;
  let nextRealized = state.realizedPnL;
  let tradeRealizedPnL = null;

  if (side === 'BUY') {
    const newQty = existing.quantity + quantity;
    const newAvg =
      (existing.quantity * existing.avgCost + quantity * fillPrice) / newQty;
    nextHoldings[symbol] = {
      symbol,
      quantity: newQty,
      avgCost: Number(newAvg.toFixed(4)),
    };
    nextCash = Number((nextCash - totalValue).toFixed(2));
  } else {
    const remainingQty = existing.quantity - quantity;
    tradeRealizedPnL = Number(((fillPrice - existing.avgCost) * quantity).toFixed(2));
    nextRealized = Number((nextRealized + tradeRealizedPnL).toFixed(2));
    nextCash = Number((nextCash + totalValue).toFixed(2));

    if (remainingQty <= 0) {
      delete nextHoldings[symbol];
    } else {
      nextHoldings[symbol] = {
        ...existing,
        quantity: remainingQty,
      };
    }
  }

  const tx = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    type: side,
    symbol,
    orderType,
    quantity,
    price: fillPrice,
    total: totalValue,
    realizedPnL: tradeRealizedPnL,
    note: note || `${side === 'BUY' ? 'Bought' : 'Sold'} ${quantity} ${symbol} via ${orderType.toLowerCase()} order`,
  };

  return {
    ...state,
    cashBalance: nextCash,
    realizedPnL: nextRealized,
    holdings: nextHoldings,
    transactions: [tx, ...state.transactions],
  };
}

export function placeOrder(state, { symbol, side, orderType, quantity, limitPrice, currentPrice }) {
  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: 'Enter a whole share quantity of at least 1.' };
  }
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    return { ok: false, error: 'Live market price is unavailable for this symbol.' };
  }

  const heldShares = state.holdings[symbol]?.quantity || 0;
  const reservedShares = getReservedShares(state.openOrders, symbol);
  const availableShares = heldShares - reservedShares;

  if (orderType === 'MARKET') {
    const cost = Number((qty * currentPrice).toFixed(2));
    if (side === 'BUY' && cost > state.cashBalance) {
      return {
        ok: false,
        error: `Insufficient available cash. Need $${cost.toLocaleString('en-US', { minimumFractionDigits: 2 })}, available $${state.cashBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
      };
    }
    if (side === 'SELL' && qty > availableShares) {
      return {
        ok: false,
        error: `Insufficient unreserved shares. Available to sell: ${availableShares} ${symbol}.`,
      };
    }

    let updated = executeFill(state, {
      symbol,
      side,
      orderType: 'MARKET',
      quantity: qty,
      fillPrice: currentPrice,
    });
    const msg = `${side === 'BUY' ? 'Bought' : 'Sold'} ${qty} ${symbol} at $${currentPrice.toFixed(2)}.`;
    updated = {
      ...updated,
      notifications: appendNotification(updated, {
        kind: 'ORDER_FILLED',
        title: `Market Order Executed: ${side} ${qty} ${symbol}`,
        detail: msg,
      }),
    };
    return { ok: true, filled: true, state: updated, message: msg };
  }

  // LIMIT or STOP ORDER
  const target = Number(Number(limitPrice).toFixed(2));
  if (!Number.isFinite(target) || target <= 0) {
    return {
      ok: false,
      error: `Enter a valid positive ${orderType === 'STOP' ? 'stop' : 'limit'} price.`,
    };
  }

  const maxCost = Number((qty * target).toFixed(2));
  if (side === 'BUY' && maxCost > state.cashBalance) {
    return {
      ok: false,
      error: `Insufficient cash to reserve for this Buy ${orderType} order ($${maxCost.toLocaleString('en-US', { minimumFractionDigits: 2 })} required).`,
    };
  }
  if (side === 'SELL' && qty > availableShares) {
    return {
      ok: false,
      error: `Insufficient unreserved shares. Available to sell: ${availableShares} ${symbol}.`,
    };
  }

  const immediatelyFillable =
    orderType === 'LIMIT'
      ? (side === 'BUY' && currentPrice <= target) || (side === 'SELL' && currentPrice >= target)
      : (side === 'BUY' && currentPrice >= target) || (side === 'SELL' && currentPrice <= target);

  if (immediatelyFillable) {
    let updated = executeFill(state, {
      symbol,
      side,
      orderType,
      quantity: qty,
      fillPrice: currentPrice,
      note: `${orderType} $${target.toFixed(2)} filled immediately at $${currentPrice.toFixed(2)}`,
    });
    const msg = `${orderType} order filled immediately: ${side} ${qty} ${symbol} at $${currentPrice.toFixed(2)}.`;
    updated = {
      ...updated,
      notifications: appendNotification(updated, {
        kind: 'ORDER_FILLED',
        title: `${orderType} Order Executed: ${side} ${qty} ${symbol}`,
        detail: msg,
      }),
    };
    return { ok: true, filled: true, state: updated, message: msg };
  }

  const nextCash =
    side === 'BUY' ? Number((state.cashBalance - maxCost).toFixed(2)) : state.cashBalance;

  const newOrder = {
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    symbol,
    side,
    orderType, // 'LIMIT' | 'STOP'
    quantity: qty,
    limitPrice: target,
    status: 'PENDING',
    createdAt: Date.now(),
  };

  return {
    ok: true,
    filled: false,
    state: {
      ...state,
      cashBalance: nextCash,
      openOrders: [newOrder, ...state.openOrders],
    },
    message: `Placed ${side} ${orderType} order for ${qty} ${symbol} at $${target.toFixed(2)}.`,
  };
}

export function cancelOpenOrder(state, orderId) {
  const target = state.openOrders.find((o) => o.id === orderId && o.status === 'PENDING');
  if (!target) return state;

  const refund = target.side === 'BUY' ? Number((target.quantity * target.limitPrice).toFixed(2)) : 0;
  return {
    ...state,
    cashBalance: Number((state.cashBalance + refund).toFixed(2)),
    openOrders: state.openOrders.filter((o) => o.id !== orderId),
  };
}

export function updateOpenOrderPrice(state, orderId, newPrice) {
  const price = Number(Number(newPrice).toFixed(2));
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, error: 'Enter a valid positive target price.' };
  }
  const target = state.openOrders.find((o) => o.id === orderId && o.status === 'PENDING');
  if (!target) return { ok: false, error: 'Order not found.' };

  let nextCash = state.cashBalance;
  if (target.side === 'BUY') {
    const oldCost = target.quantity * target.limitPrice;
    const newCost = target.quantity * price;
    const delta = Number((newCost - oldCost).toFixed(2));
    if (delta > nextCash) {
      return { ok: false, error: 'Insufficient cash to raise this Buy order price.' };
    }
    nextCash = Number((nextCash - delta).toFixed(2));
  }

  return {
    ok: true,
    state: {
      ...state,
      cashBalance: nextCash,
      openOrders: state.openOrders.map((o) =>
        o.id === orderId ? { ...o, limitPrice: price } : o
      ),
    },
  };
}

export function depositVirtualCash(state, amount) {
  const value = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(value) || value <= 0) return state;

  const tx = {
    id: `tx-dep-${Date.now()}`,
    timestamp: Date.now(),
    type: 'DEPOSIT',
    symbol: 'USD',
    orderType: 'WALLET',
    quantity: 1,
    price: value,
    total: value,
    realizedPnL: null,
    note: `Added $${value.toLocaleString('en-US', { minimumFractionDigits: 2 })} virtual funds`,
  };

  const next = {
    ...state,
    cashBalance: Number((state.cashBalance + value).toFixed(2)),
    initialCapital: Number((state.initialCapital + value).toFixed(2)),
    transactions: [tx, ...state.transactions],
  };

  return {
    ...next,
    notifications: appendNotification(next, {
      kind: 'WALLET',
      title: 'Virtual Funds Deposited',
      detail: `Credited $${value.toLocaleString('en-US', { minimumFractionDigits: 2 })} to your virtual wallet.`,
    }),
  };
}

export function withdrawVirtualCash(state, amount) {
  const value = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(value) || value <= 0 || value > state.cashBalance) {
    return { ok: false, error: 'Amount exceeds available cash balance.' };
  }

  const tx = {
    id: `tx-wdr-${Date.now()}`,
    timestamp: Date.now(),
    type: 'WITHDRAW',
    symbol: 'USD',
    orderType: 'WALLET',
    quantity: 1,
    price: value,
    total: value,
    realizedPnL: null,
    note: `Withdrew $${value.toLocaleString('en-US', { minimumFractionDigits: 2 })} virtual cash`,
  };

  const next = {
    ...state,
    cashBalance: Number((state.cashBalance - value).toFixed(2)),
    initialCapital: Math.max(0, Number((state.initialCapital - value).toFixed(2))),
    transactions: [tx, ...state.transactions],
  };

  return {
    ok: true,
    state: {
      ...next,
      notifications: appendNotification(next, {
        kind: 'WALLET',
        title: 'Virtual Funds Withdrawn',
        detail: `Deducted $${value.toLocaleString('en-US', { minimumFractionDigits: 2 })} from available cash.`,
      }),
    },
  };
}

export function addPriceAlert(state, { symbol, condition, targetPrice }) {
  const target = Number(Number(targetPrice).toFixed(2));
  if (!Number.isFinite(target) || target <= 0) {
    return { ok: false, error: 'Enter a valid target price.' };
  }
  const alert = {
    id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    symbol,
    condition, // 'ABOVE' | 'BELOW'
    targetPrice: target,
    status: 'ACTIVE',
    createdAt: Date.now(),
    triggeredAt: null,
    triggeredPrice: null,
  };
  return {
    ok: true,
    state: {
      ...state,
      alerts: [alert, ...state.alerts],
    },
  };
}

export function removePriceAlert(state, alertId) {
  return {
    ...state,
    alerts: state.alerts.filter((a) => a.id !== alertId),
  };
}

export function markAllNotificationsRead(state) {
  return {
    ...state,
    notifications: (state.notifications || []).map((n) => ({ ...n, read: true })),
  };
}

export function clearNotifications(state) {
  return {
    ...state,
    notifications: [],
  };
}

export function evaluateMarketEvents(state, quotesMap) {
  let nextState = state;
  const events = [];

  const remainingOrders = [];
  for (const order of state.openOrders || []) {
    const q = quotesMap[order.symbol];
    if (!q || order.status !== 'PENDING') {
      remainingOrders.push(order);
      continue;
    }

    const ordType = order.orderType || 'LIMIT';
    const shouldFill =
      ordType === 'LIMIT'
        ? (order.side === 'BUY' && q.price <= order.limitPrice) ||
          (order.side === 'SELL' && q.price >= order.limitPrice)
        : (order.side === 'BUY' && q.price >= order.limitPrice) ||
          (order.side === 'SELL' && q.price <= order.limitPrice);

    if (!shouldFill) {
      remainingOrders.push(order);
      continue;
    }

    if (order.side === 'BUY') {
      const reserved = Number((order.quantity * order.limitPrice).toFixed(2));
      nextState = {
        ...nextState,
        cashBalance: Number((nextState.cashBalance + reserved).toFixed(2)),
      };
    }

    nextState = executeFill(nextState, {
      symbol: order.symbol,
      side: order.side,
      orderType: ordType,
      quantity: order.quantity,
      fillPrice: q.price,
      note: `${ordType} $${order.limitPrice.toFixed(2)} triggered at $${q.price.toFixed(2)}`,
    });

    const ev = {
      kind: 'ORDER_FILLED',
      title: `${ordType} Order Filled: ${order.side} ${order.quantity} ${order.symbol}`,
      detail: `Executed at $${q.price.toFixed(2)} (Target $${order.limitPrice.toFixed(2)})`,
    };
    events.push(ev);
    nextState = {
      ...nextState,
      notifications: appendNotification(nextState, ev),
    };
  }

  if (remainingOrders.length !== (state.openOrders || []).length) {
    nextState = {
      ...nextState,
      openOrders: remainingOrders,
    };
  }

  let alertsChanged = false;
  const updatedAlerts = (nextState.alerts || []).map((alert) => {
    if (alert.status !== 'ACTIVE') return alert;
    const q = quotesMap[alert.symbol];
    if (!q) return alert;

    const hit =
      (alert.condition === 'ABOVE' && q.price >= alert.targetPrice) ||
      (alert.condition === 'BELOW' && q.price <= alert.targetPrice);

    if (!hit) return alert;

    alertsChanged = true;
    const ev = {
      kind: 'PRICE_ALERT',
      title: `Price Alert: ${alert.symbol} ${alert.condition === 'ABOVE' ? 'reached' : 'dropped to'} $${q.price.toFixed(2)}`,
      detail: `Target was ${alert.condition === 'ABOVE' ? 'above' : 'below'} $${alert.targetPrice.toFixed(2)}`,
    };
    events.push(ev);
    nextState = {
      ...nextState,
      notifications: appendNotification(nextState, ev),
    };

    return {
      ...alert,
      status: 'TRIGGERED',
      triggeredAt: Date.now(),
      triggeredPrice: q.price,
    };
  });

  if (alertsChanged) {
    nextState = {
      ...nextState,
      alerts: updatedAlerts,
    };
  }

  return { nextState, events };
}

export function computePortfolioSummary(state, quotesMap, customCatalog = {}) {
  const holdingsList = Object.values(state.holdings || {}).map((h) => {
    const meta = CATALOG_BY_SYMBOL[h.symbol] ||
      customCatalog[h.symbol] || {
        name: h.symbol,
        sector: 'Custom Equity',
        prevClose: h.avgCost,
        volatility: 0.0025,
      };
    const quote = quotesMap[h.symbol];
    const currentPrice = quote?.price ?? meta.basePrice ?? h.avgCost;
    const prevClose = quote?.prevClose ?? meta.prevClose ?? currentPrice;
    const marketValue = Number((h.quantity * currentPrice).toFixed(2));
    const costBasis = Number((h.quantity * h.avgCost).toFixed(2));
    const unrealizedPnL = Number((marketValue - costBasis).toFixed(2));
    const unrealizedPct = costBasis > 0 ? (unrealizedPnL / costBasis) * 100 : 0;
    const dayPnL = Number(((currentPrice - prevClose) * h.quantity).toFixed(2));

    return {
      ...h,
      name: meta.name,
      sector: meta.sector,
      volatility: meta.volatility ?? 0.0025,
      currentPrice,
      prevClose,
      marketValue,
      costBasis,
      unrealizedPnL,
      unrealizedPct,
      dayPnL,
      reservedShares: getReservedShares(state.openOrders, h.symbol),
    };
  });

  holdingsList.sort((a, b) => b.marketValue - a.marketValue);

  const investedValue = holdingsList.reduce((sum, h) => sum + h.marketValue, 0);
  const totalCostBasis = holdingsList.reduce((sum, h) => sum + h.costBasis, 0);
  const unrealizedPnL = holdingsList.reduce((sum, h) => sum + h.unrealizedPnL, 0);
  const dayPnL = holdingsList.reduce((sum, h) => sum + h.dayPnL, 0);
  const reservedCash = getReservedCash(state.openOrders);
  const totalCash = Number((state.cashBalance + reservedCash).toFixed(2));
  const totalEquity = Number((totalCash + investedValue).toFixed(2));
  const totalReturn = Number((totalEquity - state.initialCapital).toFixed(2));
  const totalReturnPct =
    state.initialCapital > 0 ? (totalReturn / state.initialCapital) * 100 : 0;

  const sectorMap = {};
  for (const h of holdingsList) {
    sectorMap[h.sector] = (sectorMap[h.sector] || 0) + h.marketValue;
  }

  const sectorBreakdown = Object.entries(sectorMap)
    .map(([sector, value]) => ({
      sector,
      value: Number(value.toFixed(2)),
      pct: investedValue > 0 ? (value / investedValue) * 100 : 0,
      portfolioPct: totalEquity > 0 ? (value / totalEquity) * 100 : 0,
      color: SECTOR_COLORS[sector] || '#64748B',
    }))
    .sort((a, b) => b.value - a.value);

  let diversificationScore = 0;
  const insights = [];

  if (holdingsList.length === 0) {
    insights.push({
      level: 'info',
      title: '100% Cash Position',
      detail: 'Start by investing across 3–5 sectors (such as Technology, Healthcare, Financials, or SPY) to build a balanced virtual portfolio.',
    });
  } else {
    const stockHHI = holdingsList.reduce((acc, h) => {
      const w = h.marketValue / investedValue;
      return acc + w * w;
    }, 0);
    const sectorHHI = sectorBreakdown.reduce((acc, s) => {
      const w = s.value / investedValue;
      return acc + w * w;
    }, 0);

    const combinedHHI = 0.5 * stockHHI + 0.5 * sectorHHI;
    diversificationScore = Math.max(
      10,
      Math.min(100, Math.round((1 - (combinedHHI - 0.14) / 0.86) * 100))
    );

    const topHolding = holdingsList[0];
    const topHoldingPct = (topHolding.marketValue / investedValue) * 100;
    if (holdingsList.length === 1) {
      insights.push({
        level: 'warn',
        title: `Single-Stock Concentration (${topHolding.symbol})`,
        detail: `100% of your invested capital is in ${topHolding.symbol}. Adding positions in uncorrelated sectors reduces company-specific risk.`,
      });
    } else if (topHoldingPct > 40) {
      insights.push({
        level: 'warn',
        title: `High Weight in ${topHolding.symbol} (${topHoldingPct.toFixed(1)}%)`,
        detail: `Consider keeping single-stock exposure below 35% of invested capital to cushion sudden earnings swings.`,
      });
    } else {
      insights.push({
        level: 'good',
        title: 'Balanced Position Sizing',
        detail: `Your largest position (${topHolding.symbol}) is ${topHoldingPct.toFixed(1)}% of invested capital — well within prudent limits.`,
      });
    }

    const topSector = sectorBreakdown[0];
    if (topSector && topSector.pct > 55 && sectorBreakdown.length > 1) {
      insights.push({
        level: 'warn',
        title: `${topSector.sector} Heavy (${topSector.pct.toFixed(1)}%)`,
        detail: `More than half of your equity value sits in ${topSector.sector}. Explore defensive sectors like Healthcare or Financials.`,
      });
    }

    const heldSectors = new Set(sectorBreakdown.map((s) => s.sector));
    const missingSectors = [...new Set(STOCK_CATALOG.map((s) => s.sector))].filter(
      (sec) => !heldSectors.has(sec)
    );
    if (missingSectors.length > 0) {
      insights.push({
        level: 'info',
        title: 'Untapped Market Sectors',
        detail: `You currently have no holdings in ${missingSectors.slice(0, 3).join(', ')}.`,
      });
    }
  }

  return {
    holdingsList,
    investedValue: Number(investedValue.toFixed(2)),
    totalCostBasis: Number(totalCostBasis.toFixed(2)),
    unrealizedPnL: Number(unrealizedPnL.toFixed(2)),
    dayPnL: Number(dayPnL.toFixed(2)),
    reservedCash: Number(reservedCash.toFixed(2)),
    totalCash,
    totalEquity,
    totalReturn,
    totalReturnPct,
    sectorBreakdown,
    diversificationScore,
    insights,
  };
}

// Module 6: Pre-Trade Risk Intelligence System
export function analyzePreTradeRisk({
  state,
  summary,
  quotesMap,
  stock,
  side,
  quantity,
  execPrice,
  userProfile,
  customCatalog = {},
}) {
  const qty = Math.max(0, Math.floor(Number(quantity) || 0));
  const price = Number(execPrice) || 0;
  const orderValue = qty * price;
  const totalEquity = Math.max(1, summary.totalEquity);
  const checks = [];

  if (qty <= 0 || price <= 0) {
    return {
      verdict: 'LOW',
      checks: [],
      postPositionPct: 0,
      postSectorPct: 0,
      remainingCashPct: 100,
    };
  }

  const currentHolding = state.holdings[stock.symbol];
  const currentPosValue = (currentHolding?.quantity || 0) * (quotesMap[stock.symbol]?.price ?? price);
  const postPosValue =
    side === 'BUY' ? currentPosValue + orderValue : Math.max(0, currentPosValue - orderValue);
  const postPositionPct = (postPosValue / totalEquity) * 100;

  const sectorValues = {};
  for (const h of summary.holdingsList) {
    sectorValues[h.sector] = (sectorValues[h.sector] || 0) + h.marketValue;
  }
  if (side === 'BUY') {
    sectorValues[stock.sector] = (sectorValues[stock.sector] || 0) + orderValue;
  } else {
    sectorValues[stock.sector] = Math.max(0, (sectorValues[stock.sector] || 0) - orderValue);
  }
  const postInvestedTotal = Math.max(
    1,
    Object.values(sectorValues).reduce((s, v) => s + v, 0)
  );
  const postSectorPct = ((sectorValues[stock.sector] || 0) / postInvestedTotal) * 100;

  const remainingCash =
    side === 'BUY' ? Math.max(0, state.cashBalance - orderValue) : state.cashBalance + orderValue;
  const remainingCashPct = (remainingCash / totalEquity) * 100;

  if (side === 'BUY') {
    if (postPositionPct > 35) {
      checks.push({
        status: 'risk',
        label: `High concentration (${postPositionPct.toFixed(1)}% in ${stock.symbol})`,
        detail: 'Exceeds the 35% single-stock guardrail; an earnings drop could heavily impact total equity.',
      });
    } else if (postPositionPct > 20) {
      checks.push({
        status: 'warn',
        label: `Moderate concentration (${postPositionPct.toFixed(1)}% in ${stock.symbol})`,
        detail: 'Consider scaling in gradually rather than committing over 20% to one company.',
      });
    } else {
      checks.push({
        status: 'ok',
        label: `Position sizing healthy (${postPositionPct.toFixed(1)}% of portfolio)`,
        detail: 'Stays within a diversified single-stock allocation range.',
      });
    }
  } else {
    checks.push({
      status: 'ok',
      label: `Reduces ${stock.symbol} exposure to ${postPositionPct.toFixed(1)}%`,
      detail: 'Trimming or closing positions locks in gains/losses and boosts cash liquidity.',
    });
  }

  if (side === 'BUY' && postInvestedTotal > 0) {
    if (postSectorPct > 60 && summary.holdingsList.length > 0) {
      checks.push({
        status: 'warn',
        label: `${stock.sector} sector reaches ${postSectorPct.toFixed(1)}% of equities`,
        detail: 'Heavy sector tilt increases vulnerability to sector-wide selloffs.',
      });
    }
  }

  const vol = stock.volatility ?? customCatalog[stock.symbol]?.volatility ?? 0.0025;
  const riskTol = userProfile?.riskTolerance || 'Moderate';
  if (side === 'BUY') {
    if (vol >= 0.004 && riskTol === 'Conservative') {
      checks.push({
        status: 'risk',
        label: 'Mismatch with Conservative profile',
        detail: `${stock.symbol} exhibits high daily volatility; consider lower-beta anchors like SPY or JNJ.`,
      });
    } else if (vol >= 0.004 && riskTol === 'Moderate') {
      checks.push({
        status: 'warn',
        label: 'Elevated volatility asset',
        detail: `${stock.symbol} moves sharply on news; pair with defensive holdings or use a Stop order.`,
      });
    }
  }

  if (side === 'BUY') {
    if (orderValue > state.cashBalance) {
      checks.push({
        status: 'risk',
        label: 'Exceeds available buying power',
        detail: 'Reduce share quantity or add virtual funds in Portfolio & Analytics.',
      });
    } else if (remainingCashPct < 10) {
      checks.push({
        status: 'warn',
        label: `Low cash reserve (${remainingCashPct.toFixed(1)}% left)`,
        detail: 'Keeping a 10–20% cash buffer gives flexibility to buy dips or fill limit orders.',
      });
    }
  }

  const hasRisk = checks.some((c) => c.status === 'risk');
  const hasWarn = checks.some((c) => c.status === 'warn');
  const verdict = hasRisk ? 'ELEVATED' : hasWarn ? 'MODERATE' : 'LOW';

  return {
    verdict,
    checks,
    postPositionPct,
    postSectorPct,
    remainingCashPct,
  };
}

// Module 7: What-If Market Scenario and Portfolio Impact Simulator
export function simulatePortfolioScenario({
  state,
  summary,
  broadShockPct = 0,
  sectorShocks = {},
  hypotheticalBuy = null, // { symbol, name, quantity, sector, price }
}) {
  const simHoldings = summary.holdingsList.map((h) => ({ ...h }));
  let simCash = state.cashBalance + summary.reservedCash;

  if (hypotheticalBuy && hypotheticalBuy.quantity > 0 && hypotheticalBuy.price > 0) {
    const cost = hypotheticalBuy.quantity * hypotheticalBuy.price;
    simCash = Math.max(0, simCash - cost);
    const idx = simHoldings.findIndex((h) => h.symbol === hypotheticalBuy.symbol);
    if (idx >= 0) {
      simHoldings[idx] = {
        ...simHoldings[idx],
        quantity: simHoldings[idx].quantity + hypotheticalBuy.quantity,
        marketValue: simHoldings[idx].marketValue + cost,
      };
    } else {
      simHoldings.push({
        symbol: hypotheticalBuy.symbol,
        name: hypotheticalBuy.name || hypotheticalBuy.symbol,
        sector: hypotheticalBuy.sector || 'Technology',
        quantity: hypotheticalBuy.quantity,
        currentPrice: hypotheticalBuy.price,
        marketValue: cost,
      });
    }
  }

  const preEquity =
    simCash + simHoldings.reduce((sum, h) => sum + h.marketValue, 0);

  const impactedHoldings = simHoldings.map((h) => {
    const secShock = sectorShocks[h.sector] || 0;
    const totalShockPct = broadShockPct + secShock;
    const shockedPrice = Math.max(0.01, h.currentPrice * (1 + totalShockPct / 100));
    const postValue = Number((h.quantity * shockedPrice).toFixed(2));
    const deltaValue = Number((postValue - h.marketValue).toFixed(2));
    return {
      ...h,
      totalShockPct,
      shockedPrice: Number(shockedPrice.toFixed(2)),
      postValue,
      deltaValue,
    };
  });

  const postEquity = Number(
    (simCash + impactedHoldings.reduce((sum, h) => sum + h.postValue, 0)).toFixed(2)
  );
  const netImpact = Number((postEquity - preEquity).toFixed(2));
  const netImpactPct = preEquity > 0 ? (netImpact / preEquity) * 100 : 0;

  return {
    preEquity: Number(preEquity.toFixed(2)),
    postEquity,
    simCash: Number(simCash.toFixed(2)),
    netImpact,
    netImpactPct,
    impactedHoldings: impactedHoldings.sort((a, b) => a.deltaValue - b.deltaValue),
  };
}

// Module 9: Trading History & Performance Report Analytics
export function computePerformanceReport(state, summary) {
  const trades = (state.transactions || []).filter(
    (tx) => tx.type === 'BUY' || tx.type === 'SELL'
  );
  const buys = trades.filter((t) => t.type === 'BUY');
  const sells = trades.filter((t) => t.type === 'SELL');

  const winningSells = sells.filter((t) => (t.realizedPnL ?? 0) > 0);
  const losingSells = sells.filter((t) => (t.realizedPnL ?? 0) < 0);

  const grossProfit = winningSells.reduce((s, t) => s + (t.realizedPnL || 0), 0);
  const grossLoss = Math.abs(losingSells.reduce((s, t) => s + (t.realizedPnL || 0), 0));

  const winRate = sells.length > 0 ? (winningSells.length / sells.length) * 100 : null;
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null;
  const avgWin = winningSells.length > 0 ? grossProfit / winningSells.length : 0;
  const avgLoss = losingSells.length > 0 ? grossLoss / losingSells.length : 0;

  const sortedByPnL = [...sells].sort((a, b) => (b.realizedPnL ?? 0) - (a.realizedPnL ?? 0));
  const bestTrade = sortedByPnL[0] || null;
  const worstTrade = sortedByPnL.length > 0 ? sortedByPnL[sortedByPnL.length - 1] : null;
  const totalVolumeTraded = trades.reduce((s, t) => s + (Number(t.total) || 0), 0);

  return {
    totalTrades: trades.length,
    buyCount: buys.length,
    sellCount: sells.length,
    winningCount: winningSells.length,
    losingCount: losingSells.length,
    winRate,
    grossProfit: Number(grossProfit.toFixed(2)),
    grossLoss: Number(grossLoss.toFixed(2)),
    profitFactor,
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
    bestTrade,
    worstTrade,
    totalVolumeTraded: Number(totalVolumeTraded.toFixed(2)),
    netRealizedPnL: state.realizedPnL,
    totalReturn: summary.totalReturn,
    totalReturnPct: summary.totalReturnPct,
  };
}
