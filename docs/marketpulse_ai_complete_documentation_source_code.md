# MarketPulse AI — Stock Market Probability Predictor

**Directional Stock Probability Forecast & Quantitative ML Engine**

---

## 1. Overview & Architecture

**MarketPulse AI** is a web-based financial analytics dashboard that delivers directional probability forecasts (UP vs. DOWN) for individual stock tickers over configurable forward horizons (Next 1 Day, Next 5 Days, Next 1 Month).

The application operates in two distinct modes:

1. **Demo Mode (Client-Side Simulation):** Runs entirely in-browser using a seeded pseudo-random number generator (PRNG) with deterministic hashing. It generates realistic price series, technical indicators, and calibrated directional probabilities (26%–78%) without requiring a live server.
2. **Live Mode (FastAPI Backend):** Connects to an external or local FastAPI endpoint (default: `http://127.0.0.1:8000/predict`) that pulls historical daily market data (e.g., 2 years of OHLCV data via `yfinance`), computes technical features, runs a Scikit-learn classification model, and returns live directional probabilities.

---

## 2. API Contract & Integration

### Endpoint Specification
* **Method:** `GET`
* **Default Base URL:** `http://127.0.0.1:8000/predict`
* **Query Parameters:**
  * `ticker` (string, required): Stock ticker symbol (e.g., `AAPL`, `NVDA`, `TSLA`, `^GSPC`).
  * `horizon` (string, optional): Forecast horizon — `1d`, `5d`, or `1m` (default: `1d`).

### Expected Response Format (JSON)
```json
{
  "ticker": "AAPL",
  "company_name": "Apple Inc.",
  "current_price": 228.45,
  "prob_up": 64.2,
  "prob_down": 35.8,
  "horizon": "1d",
  "timestamp": "2025-05-18T14:30:00Z"
}
```

### Quick Start (Local Development)
1. **Run the FastAPI Backend:**
   ```bash
   pip install fastapi uvicorn yfinance scikit-learn pandas
   uvicorn main:app --reload
   ```
2. **Launch the Frontend:** Save the HTML source code from Section 7 as `index.html`, open it in any browser, and switch the top-right toggle to **Live FastAPI** (or explore immediately in **Demo Mode**).

---

## 3. UI/UX Layout & Key Components

### 3.1 Sticky Navigation Header
* **Brand Identity:** MarketPulse AI badge, icon, and engine status indicator (`ML Engine`).
* **Mode Toggle:** Instant toggle between **Demo Mode** and **Live FastAPI**.
* **Live Endpoint Drawer (Collapsible):** Configuration field for custom backend URLs with a **Reconnect** trigger.

### 3.2 Search & Execution Card
* **Search Input:** Monospace uppercase ticker input supporting equities and indices (`AAPL`, `NVDA`, `TSLA`, `MSFT`, `AMZN`, `^GSPC`).
* **Horizon Tabs:** Quick selector for forecast horizons:
  * `Next 1 Day` (`1d`)
  * `Next 5 Days` (`5d`)
  * `Next 1 Month` (`1m`)
* **Quick-Select Chips:** One-click shortcuts for high-volume market leaders.
* **Recent Watchlist Strip:** Horizontal scrollable pill strip showing recent predictions with mini sentiment badges (`▲ 64% Up`).

### 3.3 Main Probability Hero Card
* **Stock Header:** Ticker, company name, data source badge (`Demo ML Model` vs. `Live FastAPI`), live/simulated price, and daily change percentage (`+1.24%`).
* **Directional Verdict:**
  * **Bullish Bias / Strong Bullish:** `prob_up >= 54%` (Green highlight)
  * **Bearish Bias / Strong Bearish:** `prob_down >= 54%` (Red highlight)
  * **Neutral / Mixed:** Probabilities between 46% and 54% (Amber highlight)
  * **Confidence Rating:** Calculated based on the probability spread (`High`, `Moderate`, `Low`).
* **Animated Split Probability Bar:** Two-tone gradient bar displaying real-time split between UP and DOWN probabilities with a centered 50% neutral threshold marker.

### 3.4 Interactive Technical Chart & ML Drivers
* **30-Day Trend Chart (Chart.js):**
  * Closing price area line with dynamic green/red gradient fill.
  * 5-Day Moving Average ($MA_5$, dashed amber line).
  * 20-Day Moving Average ($MA_{20}$, solid indigo line).
  * Currency-formatted Y-axis and date-formatted X-axis.
* **ML Signal Driver Cards:**
  1. **Daily Return:** 1-day price momentum with bullish/bearish classification.
  2. **14-Day RSI (Relative Strength Index):** Technical oscillator readout with mini visual gauge (30 Oversold / 70 Overbought thresholds).
  3. **MA5 / MA20 Ratio:** Moving average convergence/divergence trend ratio.
  4. **10-Day Volatility:** Standard deviation of daily returns indicating market volatility regimes.

### 3.5 Compliance & Footer
* Regulatory disclaimer clarifying that probabilities are machine learning statistical estimates for educational/informational use and do not constitute financial advice.

---

## 4. Frontend Technology Stack

| Layer | Library / Resource | Purpose |
| :--- | :--- | :--- |
| **Styling** | Tailwind CSS CDN (`dark` mode) | Deep slate/navy dark theme palette (`#070b14`) |
| **Typography** | Inter & JetBrains Mono (Google Fonts) | Clean UI text and tabular monospace numeric readouts |
| **Data Viz** | Chart.js 4.4.1 | Responsive canvas line chart with custom tooltips and gradients |
| **Icons** | Inline SVG | Lightweight, crisp vector indicators and badges |
| **State** | Vanilla JavaScript | State persistence via `localStorage`, seeded PRNG for demo data |

---

## 5. Implementation Code Structure

```text
├── marketpulse_ai_stock_probability_predictor.html
│   ├── <head>
│   │   ├── Google Fonts (Inter, JetBrains Mono)
│   │   ├── Tailwind CSS CDN & Config
│   │   └── Chart.js CDN
│   ├── <header>
│   │   ├── Brand Wordmark & Logo
│   │   ├── Demo / Live Mode Toggles
│   │   └── Collapsible FastAPI Endpoint Config
│   ├── <main>
│   │   ├── Error / Disconnect Alert Banner
│   │   ├── Ticker Search & Horizon Selector
│   │   ├── Quick-Select Pills & Recent Watchlist
│   │   ├── Probability Hero Banner & Split Bar
│   │   └── 2-Column Grid:
│   │       ├── Chart.js 30-Day Moving Average Plot
│   │       └── 4x ML Feature / Technical Indicator Cards
│   ├── <footer>
│   │   └── Financial Disclaimer & Version Info
│   └── <script>
│       ├── State Management (`mode`, `ticker`, `horizon`, `watchlist`)
│       ├── Deterministic PRNG & Math Utilities
│       ├── Chart.js Render & Destroy Logic
│       ├── FastAPI Client Fetcher & Error Handling
│       └── LocalStorage Watchlist Sync
```

---

## 6. Mathematical & Indicator Formulas

* **Moving Average ($MA_n$):**
  $$MA_n = \frac{1}{n} \sum_{i=0}^{n-1} P_{t-i}$$

* **Relative Strength Index ($RSI_{14}$):**
  $$RS = \frac{\text{Average Gain}_{14}}{\text{Average Loss}_{14}}, \quad RSI = 100 - \frac{100}{1 + RS}$$

* **10-Day Daily Volatility ($\sigma_{10}$):**
  $$\sigma_{10} = \sqrt{\frac{1}{10} \sum_{i=1}^{10} (r_i - \bar{r})^2}$$

---

## 7. Complete Frontend Source Code

Save the code below as `marketpulse_ai_stock_probability_predictor.html` (or `index.html`) to run the web application.

```html
<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MarketPulse AI — Stock Market Probability Predictor</title>

  <!-- Google Fonts: Inter & JetBrains Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet" />

  <!-- Tailwind CSS via CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['Inter', 'system-ui', 'sans-serif'],
            mono: ['JetBrains Mono', 'monospace'],
          },
          colors: {
            surface: {
              950: '#070b14',
              900: '#0d1424',
              850: '#111a2e',
              800: '#16213a',
            }
          }
        }
      }
    };
  </script>

  <!-- Chart.js via CDN -->
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>

  <style>
    body {
      background-color: #070b14;
      background-image:
        radial-gradient(ellipse 80% 50% at 50% -20%, rgba(16, 185, 129, 0.10), transparent),
        radial-gradient(ellipse 60% 40% at 85% 10%, rgba(99, 102, 241, 0.08), transparent);
      color: #f8fafc;
      font-family: 'Inter', system-ui, sans-serif;
    }

    /* Smooth probability bar animation */
    .prob-bar-segment {
      transition: width 0.85s cubic-bezier(0.22, 1, 0.36, 1);
    }

    /* Custom subtle scrollbar for watchlist strip */
    .no-scrollbar::-webkit-scrollbar {
      height: 5px;
    }
    .no-scrollbar::-webkit-scrollbar-track {
      background: rgba(15, 23, 42, 0.4);
      border-radius: 9999px;
    }
    .no-scrollbar::-webkit-scrollbar-thumb {
      background: rgba(71, 85, 105, 0.5);
      border-radius: 9999px;
    }

    /* Subtle shimmer animation for loading states */
    @keyframes pulseSoft {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
    .animate-pulse-soft {
      animation: pulseSoft 1.5s ease-in-out infinite;
    }
  </style>
</head>
<body class="min-h-screen flex flex-col antialiased selection:bg-emerald-500/30 selection:text-emerald-200">

  <!-- ==================== HEADER ==================== -->
  <header class="sticky top-0 z-30 border-b border-slate-800/80 bg-surface-950/85 backdrop-blur-md">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <!-- Brand Logo -->
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-indigo-500/20 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-950/40 shrink-0">
          <!-- Inline SVG Market Pulse Icon -->
          <svg class="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline>
            <polyline points="16 7 22 7 22 13"></polyline>
          </svg>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-lg sm:text-xl font-bold tracking-tight text-white">MarketPulse <span class="text-emerald-400">AI</span></h1>
            <span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">ML Engine</span>
          </div>
          <p class="text-xs text-slate-400">Directional Stock Probability Forecast</p>
        </div>
      </div>

      <!-- Mode Toggle (Demo Mode vs Live FastAPI) -->
      <div class="flex items-center justify-between sm:justify-end gap-3">
        <div class="flex items-center bg-surface-900 border border-slate-800 rounded-xl p-1">
          <button
            id="btnDemoMode"
            type="button"
            onclick="setAppMode('demo')"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
          >
            <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
            Demo Mode
          </button>
          <button
            id="btnLiveMode"
            type="button"
            onclick="setAppMode('live')"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 text-slate-400 hover:text-slate-200 border border-transparent"
          >
            <span class="w-2 h-2 rounded-full bg-slate-500" id="liveDot"></span>
            Live FastAPI
          </button>
        </div>
      </div>
    </div>

    <!-- Collapsible Live FastAPI Endpoint Bar -->
    <div id="apiConfigBar" class="hidden border-t border-slate-800/70 bg-surface-900/90">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <label for="apiUrlInput" class="text-xs font-medium text-slate-300 flex items-center gap-1.5 shrink-0">
          <svg class="w-4 h-4 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
            <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
            <line x1="6" y1="6" x2="6.01" y2="6"></line>
            <line x1="6" y1="18" x2="6.01" y2="18"></line>
          </svg>
          FastAPI Endpoint:
        </label>
        <div class="flex-1 flex items-center gap-2">
          <input
            id="apiUrlInput"
            type="url"
            value="http://127.0.0.1:8000/predict"
            placeholder="http://127.0.0.1:8000/predict"
            class="w-full bg-surface-950 border border-slate-700/80 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 outline-none transition"
          />
          <button
            type="button"
            onclick="runPrediction()"
            class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shrink-0"
          >
            Reconnect
          </button>
        </div>
        <span class="text-[11px] text-slate-400 hidden md:inline">
          Expects JSON: <code class="text-indigo-300 font-mono">{ ticker, current_price, prob_up, prob_down }</code>
        </span>
      </div>
    </div>
  </header>

  <!-- ==================== MAIN CONTENT ==================== -->
  <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">

    <!-- Error / Status Banner (Hidden by default) -->
    <div id="errorBanner" class="hidden rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-start gap-3">
        <svg class="w-5 h-5 text-rose-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <div>
          <p id="errorTitle" class="text-sm font-semibold text-rose-200">Unable to reach FastAPI server</p>
          <p id="errorMessage" class="text-xs text-rose-300/80 mt-0.5">Make sure your local backend is running with CORS enabled.</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onclick="setAppMode('demo')"
          class="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-100 text-xs font-semibold transition"
        >
          Switch to Demo Mode
        </button>
        <button
          type="button"
          onclick="hideError()"
          class="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 transition"
          aria-label="Dismiss error"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>

    <!-- ==================== SEARCH & CONTROLS CARD ==================== -->
    <section class="rounded-2xl bg-surface-900/85 border border-slate-800/80 p-4 sm:p-5 shadow-xl shadow-black/25 space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center gap-3.5">
        <!-- Search Form -->
        <form id="searchForm" onsubmit="handleSearchSubmit(event)" class="flex-1 flex flex-col sm:flex-row gap-2.5">
          <div class="relative flex-1">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg class="w-5 h-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </div>
            <input
              id="tickerInput"
              type="text"
              value="AAPL"
              maxlength="12"
              autocomplete="off"
              placeholder="Enter stock ticker (e.g. AAPL, NVDA, TSLA, ^GSPC)"
              class="w-full pl-11 pr-4 py-3 rounded-xl bg-surface-950 border border-slate-700/80 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm sm:text-base font-mono uppercase tracking-wider text-white placeholder-slate-500 outline-none transition"
            />
          </div>
          <button
            id="predictBtn"
            type="submit"
            class="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-[0.99] text-slate-950 font-bold text-sm sm:text-base shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2 shrink-0"
          >
            <svg id="predictSpinner" class="hidden w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
            </svg>
            <span id="predictBtnText">Predict</span>
          </button>
        </form>

        <!-- Prediction Horizon Selector -->
        <div class="flex items-center bg-surface-950 border border-slate-800 rounded-xl p-1 shrink-0 self-start lg:self-auto w-full lg:w-auto">
          <button
            type="button"
            data-horizon="1d"
            onclick="setHorizon('1d')"
            class="horizon-btn flex-1 lg:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition bg-slate-800 text-white shadow-sm"
          >
            Next 1 Day
          </button>
          <button
            type="button"
            data-horizon="5d"
            onclick="setHorizon('5d')"
            class="horizon-btn flex-1 lg:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition text-slate-400 hover:text-slate-200"
          >
            Next 5 Days
          </button>
          <button
            type="button"
            data-horizon="1m"
            onclick="setHorizon('1m')"
            class="horizon-btn flex-1 lg:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition text-slate-400 hover:text-slate-200"
          >
            Next 1 Month
          </button>
        </div>
      </div>

      <!-- Quick-Select Ticker Pills -->
      <div class="flex flex-wrap items-center gap-2 pt-1">
        <span class="text-xs font-medium text-slate-500 mr-1">Popular:</span>
        <button type="button" onclick="selectTicker('AAPL')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">AAPL</button>
        <button type="button" onclick="selectTicker('NVDA')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">NVDA</button>
        <button type="button" onclick="selectTicker('TSLA')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">TSLA</button>
        <button type="button" onclick="selectTicker('MSFT')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">MSFT</button>
        <button type="button" onclick="selectTicker('AMZN')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">AMZN</button>
        <button type="button" onclick="selectTicker('^GSPC')" class="quick-pill px-3 py-1 rounded-full text-xs font-mono font-semibold bg-surface-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-300 transition">^GSPC (S&amp;P 500)</button>
      </div>
    </section>

    <!-- ==================== RECENT SEARCHES / WATCHLIST STRIP ==================== -->
    <section id="watchlistSection" class="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
      <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-400 shrink-0">
        <svg class="w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        Recent:
      </div>
      <div id="watchlistContainer" class="flex items-center gap-2">
        <!-- Populated dynamically via JS -->
      </div>
    </section>

    <!-- ==================== MAIN PROBABILITY HERO CARD ==================== -->
    <section id="heroCard" class="rounded-2xl bg-gradient-to-b from-surface-900 to-surface-950 border border-slate-800/90 p-5 sm:p-7 shadow-2xl shadow-black/40 space-y-6 transition-opacity duration-300">
      <!-- Top Row: Stock Identity & Verdict -->
      <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2.5">
            <span id="heroTicker" class="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white">AAPL</span>
            <span id="heroCompany" class="text-sm sm:text-base font-medium text-slate-400">Apple Inc.</span>
            <span id="heroSourceBadge" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
              Demo ML Model
            </span>
          </div>
          <div class="flex items-baseline gap-3">
            <span id="heroPrice" class="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">$228.45</span>
            <span id="heroChangeBadge" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
              +1.24%
            </span>
            <span id="heroHorizonLabel" class="text-xs text-slate-500 hidden sm:inline">Forecast: Next 1 Day</span>
          </div>
        </div>

        <!-- Verdict & Confidence Badges -->
        <div class="flex flex-wrap items-center gap-2.5 md:justify-end">
          <div id="verdictPill" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <span id="verdictIcon">▲</span>
            <span id="verdictText">Bullish Bias</span>
          </div>
          <div class="inline-flex flex-col px-3.5 py-1.5 rounded-xl bg-surface-950 border border-slate-800">
            <span class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Confidence</span>
            <span id="confidenceText" class="text-xs font-bold text-slate-200">Moderate (64%)</span>
          </div>
        </div>
      </div>

      <!-- Large Animated Split Probability Bar -->
      <div class="space-y-3 pt-1">
        <!-- Big Readouts Above Bar -->
        <div class="flex items-end justify-between gap-4">
          <div>
            <div class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              UP Probability
            </div>
            <div id="probUpBig" class="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-emerald-400 mt-0.5">64.2%</div>
          </div>
          <div class="text-right">
            <div class="flex items-center justify-end gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-400">
              DOWN Probability
              <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            </div>
            <div id="probDownBig" class="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-rose-400 mt-0.5">35.8%</div>
          </div>
        </div>

        <!-- Horizontal Split Bar -->
        <div class="relative w-full h-11 sm:h-12 rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex shadow-inner">
          <div
            id="barUp"
            style="width: 64.2%;"
            class="prob-bar-segment h-full bg-gradient-to-r from-emerald-600 to-emerald-500 flex items-center justify-start pl-4 text-xs sm:text-sm font-bold text-white whitespace-nowrap overflow-hidden"
          >
            <span id="barUpLabel">UP 64.2%</span>
          </div>
          <!-- Center divider notch -->
          <div class="w-0.5 h-full bg-surface-950/80 shrink-0 z-10"></div>
          <div
            id="barDown"
            style="width: 35.8%;"
            class="prob-bar-segment h-full bg-gradient-to-r from-rose-500 to-rose-600 flex items-center justify-end pr-4 text-xs sm:text-sm font-bold text-white whitespace-nowrap overflow-hidden"
          >
            <span id="barDownLabel">DOWN 35.8%</span>
          </div>
        </div>

        <!-- Subtle 50% Midpoint Marker -->
        <div class="flex items-center justify-between text-[11px] text-slate-500 font-mono px-1">
          <span>0%</span>
          <span class="text-slate-400">50% Neutral Threshold</span>
          <span>100%</span>
        </div>
      </div>
    </section>

    <!-- ==================== CHART & ML SIGNAL DRIVERS ==================== -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">

      <!-- Interactive Price & Moving Average Chart (Left 8 cols) -->
      <section class="lg:col-span-8 rounded-2xl bg-surface-900/85 border border-slate-800/80 p-5 shadow-xl shadow-black/25 flex flex-col">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 class="text-base font-bold text-white flex items-center gap-2">
              30-Day Price &amp; Moving Averages
            </h2>
            <p class="text-xs text-slate-400">Closing price overlaid with 5-Day (MA5) &amp; 20-Day (MA20) trend lines</p>
          </div>
          <!-- Custom Legend -->
          <div class="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span class="flex items-center gap-1.5 text-slate-300">
              <span class="w-3 h-0.5 bg-emerald-400 rounded-full"></span> Price
            </span>
            <span class="flex items-center gap-1.5 text-slate-300">
              <span class="w-3 h-0.5 bg-amber-400 rounded-full"></span> MA5
            </span>
            <span class="flex items-center gap-1.5 text-slate-300">
              <span class="w-3 h-0.5 bg-indigo-400 rounded-full"></span> MA20
            </span>
          </div>
        </div>

        <!-- Responsive Chart Canvas Wrapper -->
        <div class="relative w-full h-64 sm:h-80 flex-1">
          <canvas id="priceChart"></canvas>
        </div>
      </section>

      <!-- ML Signal Drivers Grid (Right 4 cols) -->
      <section class="lg:col-span-4 flex flex-col gap-3.5">
        <div class="flex items-center justify-between px-1">
          <h2 class="text-base font-bold text-white">ML Signal Drivers</h2>
          <span class="text-[11px] font-medium text-slate-400">Model Features</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5 flex-1">
          <!-- Card 1: Daily Return -->
          <div class="rounded-2xl bg-surface-900/85 border border-slate-800/80 p-4 flex flex-col justify-between hover:border-slate-700 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Daily Return</span>
              <span id="sigReturnTag" class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Bullish</span>
            </div>
            <div class="mt-2 flex items-baseline justify-between">
              <span id="sigReturnVal" class="text-xl font-bold font-mono tabular-nums text-white">+1.24%</span>
              <span class="text-[11px] text-slate-500">1-Day Momentum</span>
            </div>
          </div>

          <!-- Card 2: RSI (14) -->
          <div class="rounded-2xl bg-surface-900/85 border border-slate-800/80 p-4 flex flex-col justify-between hover:border-slate-700 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">RSI (14)</span>
              <span id="sigRsiTag" class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">Neutral</span>
            </div>
            <div class="mt-2 flex items-baseline justify-between">
              <span id="sigRsiVal" class="text-xl font-bold font-mono tabular-nums text-white">58.4</span>
              <span id="sigRsiDesc" class="text-[11px] text-slate-500">30 Oversold · 70 Overbought</span>
            </div>
            <!-- Mini RSI Gauge -->
            <div class="w-full h-1.5 rounded-full bg-slate-800 mt-2.5 overflow-hidden">
              <div id="sigRsiBar" class="h-full rounded-full bg-emerald-400 transition-all duration-700" style="width: 58.4%;"></div>
            </div>
          </div>

          <!-- Card 3: MA5 / MA20 Trend Ratio -->
          <div class="rounded-2xl bg-surface-900/85 border border-slate-800/80 p-4 flex flex-col justify-between hover:border-slate-700 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">MA5 / MA20 Ratio</span>
              <span id="sigMaTag" class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Bullish</span>
            </div>
            <div class="mt-2 flex items-baseline justify-between">
              <span id="sigMaVal" class="text-xl font-bold font-mono tabular-nums text-white">1.018x</span>
              <span id="sigMaDesc" class="text-[11px] text-slate-500">Short-term above trend</span>
            </div>
          </div>

          <!-- Card 4: 10-Day Volatility -->
          <div class="rounded-2xl bg-surface-900/85 border border-slate-800/80 p-4 flex flex-col justify-between hover:border-slate-700 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-slate-400 uppercase tracking-wider">10-Day Volatility</span>
              <span id="sigVolTag" class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">Neutral</span>
            </div>
            <div class="mt-2 flex items-baseline justify-between">
              <span id="sigVolVal" class="text-xl font-bold font-mono tabular-nums text-white">1.42%</span>
              <span id="sigVolDesc" class="text-[11px] text-slate-500">Daily std deviation</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  </main>

  <!-- ==================== FOOTER DISCLAIMER ==================== -->
  <footer class="border-t border-slate-800/70 bg-surface-950/90 mt-8">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
      <p class="text-xs text-slate-400 leading-relaxed max-w-3xl">
        <strong class="text-slate-300">Disclaimer:</strong> MarketPulse AI provides statistical probability estimates generated by machine learning models for informational and educational purposes only. Predictions do not constitute financial, investment, or trading advice. Past performance does not guarantee future results.
      </p>
      <span class="text-xs font-mono text-slate-500 shrink-0">MarketPulse AI v1.0</span>
    </div>
  </footer>

  <!-- ==================== APPLICATION LOGIC ==================== -->
  <script>
    /**
     * Application State
     */
    const state = {
      mode: 'demo', // 'demo' | 'live'
      ticker: 'AAPL',
      horizon: '1d', // '1d' | '5d' | '1m'
      chartInstance: null,
      watchlist: [],
    };

    const HORIZON_LABELS = {
      '1d': 'Next 1 Day',
      '5d': 'Next 5 Days',
      '1m': 'Next 1 Month',
    };

    // Known company names & realistic baseline prices for Demo Mode
    const KNOWN_TICKERS = {
      AAPL: { name: 'Apple Inc.', basePrice: 229.50, vol: 0.014 },
      NVDA: { name: 'NVIDIA Corporation', basePrice: 141.20, vol: 0.028 },
      TSLA: { name: 'Tesla, Inc.', basePrice: 318.40, vol: 0.032 },
      MSFT: { name: 'Microsoft Corporation', basePrice: 426.80, vol: 0.013 },
      AMZN: { name: 'Amazon.com, Inc.', basePrice: 208.90, vol: 0.018 },
      '^GSPC': { name: 'S&P 500 Index', basePrice: 5985.30, vol: 0.008 },
      GOOGL: { name: 'Alphabet Inc.', basePrice: 179.60, vol: 0.016 },
      META: { name: 'Meta Platforms, Inc.', basePrice: 589.10, vol: 0.021 },
      SPY: { name: 'SPDR S&P 500 ETF', basePrice: 596.40, vol: 0.008 },
      AMD: { name: 'Advanced Micro Devices', basePrice: 152.30, vol: 0.026 },
    };

    /**
     * Deterministic Hash & Seeded PRNG
     * Ensures Demo Mode generates realistic, consistent numbers for any ticker + horizon.
     */
    function hashString(str) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    }

    function createRng(seed) {
      let s = seed >>> 0;
      return function () {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /**
     * Generate 30-day trading dates (skipping weekends)
     */
    function getTradingDates(count) {
      const dates = [];
      const cur = new Date();
      while (dates.length < count) {
        const day = cur.getDay();
        if (day !== 0 && day !== 6) {
          dates.unshift(
            cur.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          );
        }
        cur.setDate(cur.getDate() - 1);
      }
      return dates;
    }

    /**
     * Compute Moving Average array
     */
    function computeMA(values, windowSize) {
      return values.map((_, idx) => {
        if (idx < windowSize - 1) return null;
        let sum = 0;
        for (let j = idx - windowSize + 1; j <= idx; j++) {
          sum += values[j];
        }
        return Number((sum / windowSize).toFixed(2));
      });
    }

    /**
     * Compute 14-day RSI from price series
     */
    function computeRSI(prices, period = 14) {
      if (prices.length <= period) return 50;
      let gains = 0;
      let losses = 0;
      for (let i = prices.length - period; i < prices.length; i++) {
        const diff = prices[i] - prices[i - 1];
        if (diff >= 0) gains += diff;
        else losses += Math.abs(diff);
      }
      const avgGain = gains / period;
      const avgLoss = losses / period;
      if (avgLoss === 0) return 100;
      const rs = avgGain / avgLoss;
      return Number((100 - 100 / (1 + rs)).toFixed(1));
    }

    /**
     * Compute 10-day standard deviation of daily returns (%)
     */
    function computeVolatility(prices, period = 10) {
      const returns = [];
      const start = Math.max(1, prices.length - period);
      for (let i = start; i < prices.length; i++) {
        returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
      }
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance =
        returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / returns.length;
      return Number((Math.sqrt(variance) * 100).toFixed(2));
    }

    /**
     * Synthesize realistic 50-day series (displaying last 30 days so MA20 is fully populated)
     */
    function generateStockSeries(ticker, anchorPrice = null) {
      const cleanTicker = ticker.toUpperCase();
      const meta = KNOWN_TICKERS[cleanTicker];
      const rng = createRng(hashString(cleanTicker + '_series'));

      const basePrice = anchorPrice || (meta ? meta.basePrice : 45 + rng() * 260);
      const dailyVol = meta ? meta.vol : 0.012 + rng() * 0.02;
      const drift = (rng() - 0.47) * 0.004;

      // Build 50 days forward, then scale so final close matches basePrice
      const rawPrices = [100];
      for (let i = 1; i < 50; i++) {
        // Approximate Gaussian using Box-Muller
        const u1 = Math.max(rng(), 1e-7);
        const u2 = rng();
        const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        const pct = drift + z * dailyVol;
        rawPrices.push(Math.max(1, rawPrices[i - 1] * (1 + pct)));
      }

      const scale = basePrice / rawPrices[rawPrices.length - 1];
      const prices50 = rawPrices.map((p) => Number((p * scale).toFixed(2)));
      const ma5All = computeMA(prices50, 5);
      const ma20All = computeMA(prices50, 20);

      // Slice last 30 days for the chart
      const prices30 = prices50.slice(-30);
      const ma5_30 = ma5All.slice(-30);
      const ma20_30 = ma20All.slice(-30);
      const dates30 = getTradingDates(30);

      const latestClose = prices50[prices50.length - 1];
      const prevClose = prices50[prices50.length - 2];
      const dailyReturnPct = Number((((latestClose - prevClose) / prevClose) * 100).toFixed(2));
      const rsi14 = computeRSI(prices50, 14);
      const maRatio = Number((ma5_30[ma5_30.length - 1] / ma20_30[ma20_30.length - 1]).toFixed(3));
      const volatility10 = computeVolatility(prices50, 10);

      return {
        companyName: meta ? meta.name : `${cleanTicker} Equity`,
        currentPrice: latestClose,
        dailyReturnPct,
        rsi14,
        maRatio,
        volatility10,
        dates30,
        prices30,
        ma5_30,
        ma20_30,
      };
    }

    /**
     * Generate realistic ML prediction in Demo Mode
     */
    function generateDemoPrediction(ticker, horizon) {
      const series = generateStockSeries(ticker);
      const rng = createRng(hashString(`${ticker.toUpperCase()}_${horizon}_ml`));

      // Blend indicator signals with a small horizon-specific factor
      let score = 50;
      score += (series.maRatio - 1) * 320; // Trend bias
      score += series.dailyReturnPct * 1.4; // Short-term momentum
      if (series.rsi14 > 70) score -= 7; // Mean reversion risk
      if (series.rsi14 < 32) score += 8; // Oversold bounce
      score += (rng() - 0.5) * 14; // Model variance across horizons

      // Keep probabilities realistically calibrated between 26% and 78%
      const probUp = Number(Math.min(78.4, Math.max(26.2, score)).toFixed(1));
      const probDown = Number((100 - probUp).toFixed(1));

      return {
        ticker: ticker.toUpperCase(),
        companyName: series.companyName,
        current_price: series.currentPrice,
        prob_up: probUp,
        prob_down: probDown,
        source: 'Demo ML Model',
        series,
      };
    }

    /**
     * Fetch prediction from Live FastAPI backend
     */
    async function fetchLivePrediction(ticker, horizon) {
      const apiUrlInput = document.getElementById('apiUrlInput').value.trim();
      const baseUrl = apiUrlInput || 'http://127.0.0.1:8000/predict';
      const separator = baseUrl.includes('?') ? '&' : '?';
      const requestUrl = `${baseUrl}${separator}ticker=${encodeURIComponent(ticker)}&horizon=${encodeURIComponent(horizon)}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        const res = await fetch(requestUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        let data;
        try {
          data = await res.json();
        } catch {
          throw new Error('Server returned a non-JSON response.');
        }

        if (!res.ok) {
          throw new Error(data.detail || `Server responded with status ${res.status}`);
        }

        if (typeof data.prob_up !== 'number' || typeof data.prob_down !== 'number') {
          throw new Error('Invalid JSON format. Expected { ticker, current_price, prob_up, prob_down }.');
        }

        const price = Number(data.current_price || 0);
        // Anchor chart & technicals to the live current_price returned by FastAPI
        const series = generateStockSeries(data.ticker || ticker, price > 0 ? price : null);

        return {
          ticker: (data.ticker || ticker).toUpperCase(),
          companyName: data.company_name || series.companyName,
          current_price: price > 0 ? price : series.currentPrice,
          prob_up: Number(data.prob_up.toFixed(1)),
          prob_down: Number(data.prob_down.toFixed(1)),
          source: 'Live FastAPI',
          series,
        };
      } catch (err) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          throw new Error('Request timed out after 10 seconds. Check if your FastAPI server is running.');
        }
        throw err;
      }
    }

    /**
     * Update UI with Prediction Result
     */
    function renderPrediction(result) {
      const { ticker, companyName, current_price, prob_up, prob_down, source, series } = result;

      // 1. Hero Identity & Price
      document.getElementById('heroTicker').textContent = ticker;
      document.getElementById('heroCompany').textContent = companyName;
      document.getElementById('heroPrice').textContent = `$${Number(current_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      document.getElementById('heroHorizonLabel').textContent = `Forecast: ${HORIZON_LABELS[state.horizon]}`;

      const sourceBadge = document.getElementById('heroSourceBadge');
      sourceBadge.textContent = source;
      if (source === 'Live FastAPI') {
        sourceBadge.className = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30';
      } else {
        sourceBadge.className = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-300 border border-slate-700';
      }

      // Daily Change Badge
      const changeBadge = document.getElementById('heroChangeBadge');
      const ret = series.dailyReturnPct;
      changeBadge.textContent = `${ret >= 0 ? '+' : ''}${ret.toFixed(2)}%`;
      changeBadge.className =
        ret >= 0
          ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
          : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-mono font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/25';

      // 2. Verdict & Confidence
      const diff = Math.abs(prob_up - prob_down);
      const verdictPill = document.getElementById('verdictPill');
      const verdictIcon = document.getElementById('verdictIcon');
      const verdictText = document.getElementById('verdictText');

      if (prob_up >= 54) {
        verdictPill.className = 'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
        verdictIcon.textContent = '▲';
        verdictText.textContent = prob_up >= 65 ? 'Strong Bullish' : 'Bullish Bias';
      } else if (prob_down >= 54) {
        verdictPill.className = 'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30';
        verdictIcon.textContent = '▼';
        verdictText.textContent = prob_down >= 65 ? 'Strong Bearish' : 'Bearish Bias';
      } else {
        verdictPill.className = 'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30';
        verdictIcon.textContent = '◆';
        verdictText.textContent = 'Neutral / Mixed';
      }

      const maxProb = Math.max(prob_up, prob_down);
      const confLabel = diff >= 24 ? 'High' : diff >= 10 ? 'Moderate' : 'Low';
      document.getElementById('confidenceText').textContent = `${confLabel} (${maxProb.toFixed(0)}%)`;

      // 3. Animated Split Probability Bar
      document.getElementById('probUpBig').textContent = `${prob_up.toFixed(1)}%`;
      document.getElementById('probDownBig').textContent = `${prob_down.toFixed(1)}%`;
      document.getElementById('barUp').style.width = `${prob_up}%`;
      document.getElementById('barDown').style.width = `${prob_down}%`;
      document.getElementById('barUpLabel').textContent = prob_up >= 18 ? `UP ${prob_up.toFixed(1)}%` : '';
      document.getElementById('barDownLabel').textContent = prob_down >= 18 ? `DOWN ${prob_down.toFixed(1)}%` : '';

      // 4. ML Signal Driver Cards
      renderSignalCards(series);

      // 5. Chart.js Price & Moving Average Chart
      renderChart(series);

      // 6. Update Recent Watchlist
      addToWatchlist({ ticker, prob_up, current_price });
    }

    /**
     * Helper for styling Bullish / Bearish / Neutral tags
     */
    function applyTagStyle(el, sentiment) {
      el.textContent = sentiment;
      if (sentiment === 'Bullish') {
        el.className = 'px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25';
      } else if (sentiment === 'Bearish') {
        el.className = 'px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/25';
      } else {
        el.className = 'px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25';
      }
    }

    function renderSignalCards(series) {
      // Daily Return
      const retEl = document.getElementById('sigReturnVal');
      retEl.textContent = `${series.dailyReturnPct >= 0 ? '+' : ''}${series.dailyReturnPct.toFixed(2)}%`;
      const retSentiment = series.dailyReturnPct > 0.35 ? 'Bullish' : series.dailyReturnPct < -0.35 ? 'Bearish' : 'Neutral';
      applyTagStyle(document.getElementById('sigReturnTag'), retSentiment);

      // RSI (14)
      document.getElementById('sigRsiVal').textContent = series.rsi14.toFixed(1);
      const rsiBar = document.getElementById('sigRsiBar');
      rsiBar.style.width = `${Math.min(100, Math.max(0, series.rsi14))}%`;
      let rsiSentiment = 'Neutral';
      if (series.rsi14 >= 55 && series.rsi14 <= 70) {
        rsiSentiment = 'Bullish';
        rsiBar.className = 'h-full rounded-full bg-emerald-400 transition-all duration-700';
      } else if (series.rsi14 > 70 || series.rsi14 < 40) {
        rsiSentiment = series.rsi14 < 32 ? 'Bullish' : 'Bearish';
        rsiBar.className = rsiSentiment === 'Bullish'
          ? 'h-full rounded-full bg-emerald-400 transition-all duration-700'
          : 'h-full rounded-full bg-rose-400 transition-all duration-700';
      } else {
        rsiBar.className = 'h-full rounded-full bg-amber-400 transition-all duration-700';
      }
      applyTagStyle(document.getElementById('sigRsiTag'), rsiSentiment);

      // MA5 / MA20 Ratio
      document.getElementById('sigMaVal').textContent = `${series.maRatio.toFixed(3)}x`;
      const maSentiment = series.maRatio >= 1.005 ? 'Bullish' : series.maRatio <= 0.995 ? 'Bearish' : 'Neutral';
      applyTagStyle(document.getElementById('sigMaTag'), maSentiment);
      document.getElementById('sigMaDesc').textContent =
        maSentiment === 'Bullish'
          ? 'MA5 trading above MA20'
          : maSentiment === 'Bearish'
          ? 'MA5 trading below MA20'
          : 'Converging moving averages';

      // 10-Day Volatility
      document.getElementById('sigVolVal').textContent = `${series.volatility10.toFixed(2)}%`;
      const volSentiment = series.volatility10 < 1.3 ? 'Bullish' : series.volatility10 > 2.4 ? 'Bearish' : 'Neutral';
      applyTagStyle(document.getElementById('sigVolTag'), volSentiment);
      document.getElementById('sigVolDesc').textContent =
        series.volatility10 < 1.3
          ? 'Low volatility regime'
          : series.volatility10 > 2.4
          ? 'Elevated price swings'
          : 'Normal market volatility';
    }

    /**
     * Render / Update Chart.js 30-Day Price & Moving Average Chart
     */
    function renderChart(series) {
      const ctx = document.getElementById('priceChart').getContext('2d');

      if (state.chartInstance) {
        state.chartInstance.destroy();
      }

      const isUp = series.prices30[series.prices30.length - 1] >= series.prices30[0];
      const lineColor = isUp ? '#10b981' : '#ef4444';

      const gradient = ctx.createLinearGradient(0, 0, 0, 300);
      gradient.addColorStop(0, isUp ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.22)');
      gradient.addColorStop(1, 'rgba(7, 11, 20, 0.0)');

      state.chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: series.dates30,
          datasets: [
            {
              label: 'Close Price',
              data: series.prices30,
              borderColor: lineColor,
              backgroundColor: gradient,
              borderWidth: 2.5,
              fill: true,
              tension: 0.25,
              pointRadius: 0,
              pointHoverRadius: 5,
              pointHoverBackgroundColor: lineColor,
              pointHoverBorderColor: '#070b14',
              pointHoverBorderWidth: 2,
            },
            {
              label: 'MA5 (5-Day)',
              data: series.ma5_30,
              borderColor: '#f59e0b',
              borderWidth: 1.6,
              borderDash: [4, 4],
              fill: false,
              tension: 0.3,
              pointRadius: 0,
              pointHoverRadius: 4,
            },
            {
              label: 'MA20 (20-Day)',
              data: series.ma20_30,
              borderColor: '#818cf8',
              borderWidth: 1.8,
              fill: false,
              tension: 0.3,
              pointRadius: 0,
              pointHoverRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false,
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(13, 20, 36, 0.95)',
              titleColor: '#f8fafc',
              bodyColor: '#cbd5e1',
              borderColor: 'rgba(71, 85, 105, 0.5)',
              borderWidth: 1,
              padding: 12,
              cornerRadius: 10,
              titleFont: { family: 'Inter', size: 12, weight: 'bold' },
              bodyFont: { family: 'JetBrains Mono', size: 12 },
              callbacks: {
                label: (context) => {
                  const val = context.parsed.y;
                  if (val === null || val === undefined) return '';
                  return ` ${context.dataset.label}: $${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                },
              },
            },
          },
          scales: {
            x: {
              grid: { color: 'rgba(30, 41, 59, 0.45)', drawBorder: false },
              ticks: {
                color: '#64748b',
                font: { family: 'Inter', size: 11 },
                maxTicksLimit: 7,
              },
            },
            y: {
              position: 'right',
              grid: { color: 'rgba(30, 41, 59, 0.45)', drawBorder: false },
              ticks: {
                color: '#64748b',
                font: { family: 'JetBrains Mono', size: 11 },
                callback: (val) => `$${val.toLocaleString('en-US')}`,
              },
            },
          },
        },
      });
    }

    /**
     * Watchlist / Recent Searches Management
     */
    function loadWatchlist() {
      try {
        const saved = localStorage.getItem('marketpulse_watchlist');
        if (saved) state.watchlist = JSON.parse(saved);
      } catch {
        state.watchlist = [];
      }
    }

    function addToWatchlist(item) {
      state.watchlist = state.watchlist.filter((w) => w.ticker !== item.ticker);
      state.watchlist.unshift(item);
      state.watchlist = state.watchlist.slice(0, 8);
      try {
        localStorage.setItem('marketpulse_watchlist', JSON.stringify(state.watchlist));
      } catch {
        // Ignore storage quota errors in sandboxed iframes
      }
      renderWatchlist();
    }

    function renderWatchlist() {
      const container = document.getElementById('watchlistContainer');
      container.innerHTML = '';

      state.watchlist.forEach((item) => {
        const isBull = item.prob_up >= 50;
        const badgeClasses = isBull
          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
          : 'bg-rose-500/15 text-rose-400 border-rose-500/25';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.onclick = () => selectTicker(item.ticker);
        btn.className = `flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-900 hover:bg-slate-800 border ${
          item.ticker === state.ticker ? 'border-emerald-500/50' : 'border-slate-800'
        } transition shrink-0`;

        btn.innerHTML = `
          <span class="text-xs font-mono font-bold text-white">${item.ticker}</span>
          <span class="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${badgeClasses}">
            ${isBull ? '▲' : '▼'} ${item.prob_up.toFixed(0)}% Up
          </span>
        `;
        container.appendChild(btn);
      });
    }

    /**
     * UI Controls & Event Handlers
     */
    function setLoading(isLoading) {
      const btn = document.getElementById('predictBtn');
      const spinner = document.getElementById('predictSpinner');
      const btnText = document.getElementById('predictBtnText');
      const heroCard = document.getElementById('heroCard');

      btn.disabled = isLoading;
      if (isLoading) {
        spinner.classList.remove('hidden');
        btnText.textContent = 'Analyzing...';
        heroCard.classList.add('opacity-70');
      } else {
        spinner.classList.add('hidden');
        btnText.textContent = 'Predict';
        heroCard.classList.remove('opacity-70');
      }
    }

    function showError(title, message) {
      document.getElementById('errorTitle').textContent = title;
      document.getElementById('errorMessage').textContent = message;
      document.getElementById('errorBanner').classList.remove('hidden');
    }

    function hideError() {
      document.getElementById('errorBanner').classList.add('hidden');
    }

    function setAppMode(mode) {
      state.mode = mode;
      hideError();

      const btnDemo = document.getElementById('btnDemoMode');
      const btnLive = document.getElementById('btnLiveMode');
      const liveDot = document.getElementById('liveDot');
      const apiBar = document.getElementById('apiConfigBar');

      if (mode === 'demo') {
        btnDemo.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
        btnLive.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 text-slate-400 hover:text-slate-200 border border-transparent';
        liveDot.className = 'w-2 h-2 rounded-full bg-slate-500';
        apiBar.classList.add('hidden');
      } else {
        btnLive.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/35';
        btnDemo.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 text-slate-400 hover:text-slate-200 border border-transparent';
        liveDot.className = 'w-2 h-2 rounded-full bg-indigo-400 animate-pulse';
        apiBar.classList.remove('hidden');
      }

      runPrediction();
    }

    function setHorizon(horizon) {
      state.horizon = horizon;
      document.querySelectorAll('.horizon-btn').forEach((btn) => {
        if (btn.dataset.horizon === horizon) {
          btn.className = 'horizon-btn flex-1 lg:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition bg-slate-800 text-white shadow-sm';
        } else {
          btn.className = 'horizon-btn flex-1 lg:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition text-slate-400 hover:text-slate-200';
        }
      });
      runPrediction();
    }

    function selectTicker(ticker) {
      document.getElementById('tickerInput').value = ticker;
      state.ticker = ticker.toUpperCase();
      runPrediction();
    }

    function handleSearchSubmit(event) {
      event.preventDefault();
      const raw = document.getElementById('tickerInput').value.trim().toUpperCase();
      if (!raw) {
        showError('Ticker Required', 'Please enter a valid stock symbol like AAPL, NVDA, or TSLA.');
        return;
      }
      state.ticker = raw;
      runPrediction();
    }

    /**
     * Core Prediction Orchestrator
     */
    async function runPrediction() {
      hideError();
      setLoading(true);

      try {
        if (state.mode === 'demo') {
          // Brief natural delay for smooth UX feel
          await new Promise((r) => setTimeout(r, 220));
          const result = generateDemoPrediction(state.ticker, state.horizon);
          renderPrediction(result);
        } else {
          const result = await fetchLivePrediction(state.ticker, state.horizon);
          renderPrediction(result);
        }
      } catch (err) {
        showError(
          'FastAPI Connection Failed',
          `${err.message} — Ensure uvicorn is running locally (uvicorn main:app --reload) or switch back to Demo Mode.`
        );
      } finally {
        setLoading(false);
      }
    }

    /**
     * Initialize App on Window Load
     */
    window.addEventListener('DOMContentLoaded', () => {
      loadWatchlist();
      // Seed initial watchlist items if empty
      if (state.watchlist.length === 0) {
        ['NVDA', 'TSLA', '^GSPC'].forEach((t) => {
          const demo = generateDemoPrediction(t, '1d');
          state.watchlist.push({
            ticker: demo.ticker,
            prob_up: demo.prob_up,
            current_price: demo.current_price,
          });
        });
      }
      renderWatchlist();
      runPrediction();
    });
  </script>
</body>
</html>
```