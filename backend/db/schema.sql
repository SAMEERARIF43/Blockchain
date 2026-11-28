PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS symbols (
    symbol TEXT PRIMARY KEY,
    company_name TEXT NOT NULL,
    sector TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    usable_rows INTEGER NOT NULL DEFAULT 0,
    min_date TEXT,
    max_date TEXT,
    quality_status TEXT NOT NULL DEFAULT 'pending',
    quality_notes TEXT
);

CREATE TABLE IF NOT EXISTS daily_ohlcv (
    symbol TEXT NOT NULL,
    trade_date TEXT NOT NULL,
    open REAL NOT NULL,
    high REAL NOT NULL,
    low REAL NOT NULL,
    close REAL NOT NULL,
    volume INTEGER NOT NULL CHECK (volume >= 0),
    source TEXT NOT NULL,
    retrieved_at TEXT NOT NULL,
    PRIMARY KEY (symbol, trade_date),
    FOREIGN KEY (symbol) REFERENCES symbols(symbol),
    CHECK (low <= open AND open <= high),
    CHECK (low <= close AND close <= high)
);

CREATE INDEX IF NOT EXISTS idx_ohlcv_symbol_date ON daily_ohlcv(symbol, trade_date);

CREATE TABLE IF NOT EXISTS model_runs (
    model_version TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    horizon INTEGER NOT NULL DEFAULT 1,
    train_start TEXT NOT NULL,
    train_end TEXT NOT NULL,
    cal_start TEXT NOT NULL,
    cal_end TEXT NOT NULL,
    cal_sample_size INTEGER NOT NULL,
    test_start TEXT NOT NULL,
    test_end TEXT NOT NULL,
    up_threshold REAL NOT NULL DEFAULT 0.55,
    down_threshold REAL NOT NULL DEFAULT 0.45,
    features_json TEXT NOT NULL,
    metrics_json TEXT NOT NULL,
    calibration_json TEXT NOT NULL,
    data_as_of TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS signals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    symbol TEXT NOT NULL,
    signal_date TEXT NOT NULL,
    target_date TEXT,
    horizon INTEGER NOT NULL DEFAULT 1,
    model_version TEXT NOT NULL,
    fold_id TEXT NOT NULL,
    probability_up REAL NOT NULL CHECK (probability_up >= 0.0 AND probability_up <= 1.0),
    direction TEXT NOT NULL CHECK (direction IN ('likely_up', 'likely_down', 'no_clear_direction')),
    entry_close REAL NOT NULL,
    resolved_close REAL,
    actual_up INTEGER,
    is_resolved INTEGER NOT NULL DEFAULT 0,
    is_correct INTEGER,
    is_out_of_sample INTEGER NOT NULL DEFAULT 1,
    UNIQUE (symbol, signal_date, horizon, model_version, fold_id),
    FOREIGN KEY (symbol) REFERENCES symbols(symbol),
    FOREIGN KEY (model_version) REFERENCES model_runs(model_version)
);

CREATE INDEX IF NOT EXISTS idx_signals_lookup ON signals(symbol, model_version, is_resolved, signal_date);