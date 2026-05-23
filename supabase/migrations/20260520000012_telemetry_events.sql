-- Lightweight ops table: append-only record of client-side timings so we can
-- track the spec §11 success metric ("kitchen entry under 10s"). Insertable
-- by any signed-in role; only owner can read aggregates back. Not part of
-- the domain model.
CREATE TABLE telemetry_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event         text NOT NULL,
  duration_ms   integer,
  role          text,
  performed_by  uuid REFERENCES profiles(user_id),
  performed_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE telemetry_events ENABLE ROW LEVEL SECURITY;

-- Authenticated users can insert their own events; owner can read all.
CREATE POLICY telemetry_insert_authed ON telemetry_events
  FOR INSERT WITH CHECK (auth_role() IN ('owner','lead','staff'));
CREATE POLICY telemetry_read_owner ON telemetry_events
  FOR SELECT USING (auth_role() = 'owner');

-- Append-only: keep with the same pattern as stock_transactions.
REVOKE UPDATE, DELETE ON telemetry_events
  FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX telemetry_event_time_idx ON telemetry_events (event, performed_at);
