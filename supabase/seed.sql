INSERT INTO waste_reasons (label, color) VALUES
  ('spoilage','#dc2626'), ('prep-error','#f97316'),
  ('overproduction','#eab308'), ('drop','#8b5cf6'),
  ('comp','#0ea5e9'), ('contamination','#7c2d12')
ON CONFLICT (label) DO NOTHING;
