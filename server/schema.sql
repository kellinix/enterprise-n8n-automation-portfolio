PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS project_state (
  project TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK(revision >= 0),
  state_json TEXT NOT NULL CHECK(json_valid(state_json)),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
  project TEXT NOT NULL,
  run_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  revision INTEGER NOT NULL,
  report_json TEXT NOT NULL CHECK(json_valid(report_json)),
  response_json TEXT NOT NULL CHECK(json_valid(response_json)),
  committed_at TEXT NOT NULL,
  PRIMARY KEY(project, run_id)
);
CREATE TABLE IF NOT EXISTS outbox (
  project TEXT NOT NULL,
  action_id TEXT NOT NULL,
  action_type TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  payload_hash TEXT NOT NULL,
  run_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SIMULATED_NOT_DISPATCHED' CHECK(status = 'SIMULATED_NOT_DISPATCHED'),
  created_at TEXT NOT NULL,
  PRIMARY KEY(project, action_id),
  FOREIGN KEY(project, run_id) REFERENCES runs(project, run_id)
);
CREATE INDEX IF NOT EXISTS idx_outbox_type ON outbox(project,action_type);
CREATE INDEX IF NOT EXISTS idx_runs_revision ON runs(project,revision);
