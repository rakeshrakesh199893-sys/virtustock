# VirtuStock — Real-Market Based Virtual Stock Trading & Portfolio Analytics Platform

Live Website: [https://rakeshrakesh199893-sys.github.io/virtustock/](https://rakeshrakesh199893-sys.github.io/virtustock/)

## Overview
VirtuStock provides beginner investors with a risk-free virtual trading environment backed by real-market pricing, portfolio analytics, pre-trade risk intelligence, and scenario stress testing.

## Core Modules
1. **User Authentication & Profile Management** — Sign up, sign in, 1-click Demo Trader access, and risk-tolerance profile settings.
2. **Real-Time Market Data Management** — Live Yahoo Finance quote & chart proxy (`/api/market/*`) with calibrated fallback, Practice Ticks mode, and custom ticker lookup.
3. **Virtual Wallet Management** — `$100,000` starting virtual capital, reserved cash tracking, deposits, withdrawals, and wallet reset.
4. **Virtual Stock Trading & Order Management** — Buy/Sell **Market**, **Limit**, and **Stop** orders with automatic trigger execution and order modification/cancellation.
5. **Portfolio Management & Analytics** — Weighted-average cost basis, Realized/Unrealized P&L, equity curve, and Sector Diversification Donut Chart (`0–100` score).
6. **Pre-Trade Risk Intelligence System** — Live order evaluation for concentration, sector tilt, buying power buffer, and profile risk alignment.
7. **What-If Market Scenario & Portfolio Impact Simulator** — Macro shock presets, broad & per-sector shock sliders, and hypothetical trade impact analysis.
8. **Price Alerts & Notification Management** — Above/below price triggers, toast notifications, and a persistent Notification Center.
9. **Trading History & Performance Reports** — Win rate, profit factor, best trade, volume analytics, CSV ledger export, and downloadable HTML performance reports.

## Software Development Model
Developed using the **Agile Iterative Model** across 4 incremental sprints.

## Project Team
- **Dharani.M** (`25MID0110`)
- **T.Sai Sreeja Reddy** (`25MID0128`)
- **Janani U** (`25MID0135`)
- **Deepak.M** (`25MID0202`)
- **Prasheetha.K** (`25MID0230`)
- **Bharathraj.P** (`25MID0231`)

## Running Locally
```bash
npm install
npm run dev     # Development server with live market proxy
# or
npm run build
npm start       # Production server on http://localhost:4173
```
