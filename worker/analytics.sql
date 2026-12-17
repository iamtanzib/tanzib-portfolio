-- Apply with: npx wrangler d1 execute tanzib-analytics --remote --file worker/analytics.sql
CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY, ts INTEGER NOT NULL, updated INTEGER,
  path TEXT, ref TEXT, source TEXT, country TEXT, city TEXT,
  device TEXT, browser TEXT, os TEXT, lang TEXT, width INTEGER,
  ttfb INTEGER, load_ms INTEGER, lcp INTEGER, active INTEGER, scroll INTEGER,
  acts TEXT, errs TEXT
);
CREATE INDEX IF NOT EXISTS visits_ts ON visits(ts);
