# Inventory Management — Design Spec

**Date:** 2026-05-19
**Status:** Implemented — shipped on main; this doc reflects the as-built system as of 2026-06.
**Project:** InventoryMan — web-based inventory app for a 5-person restaurant

---

## 1. Problem & Goals

A 5-person restaurant needs a single source of truth for inventory across raw ingredients, prepped items, finished menu items, and non-food supplies. The current process (assumed: spreadsheets, paper, or memory) does not scale and loses signal on waste, cost-of-goods, and reorder timing.

**Primary goals**
1. Logging a routine event (purchase, prep, waste) takes **under 10 seconds on a kitchen tablet**.
2. The manager spends **less weekly time on stock-taking and ordering** than they do today.

**Non-goals (explicitly out of scope for v1)**
- POS integration / sales auto-decrement
- Multi-location / multi-tenant
- Full HACCP / temperature logging
- Native mobile app
- Offline-first / sync conflict resolution
- Purchase Order workflow (suppliers + reorder suggestions only)

---

## 2. Users & Roles

Three roles. Permissions enforced in both application logic and Postgres Row-Level Security.

| Capability | Owner | Lead | Staff |
|---|---|---|---|
| Log purchase | ✓ | ✓ | ✓ |
| Log prep batch (auto-consumes raw via recipe) | ✓ | ✓ | ✓ |
| Log waste | ✓ | ✓ | ✓ |
| View current stock & expiring-soon list | ✓ | ✓ | ✓ |
| View costs / unit prices | ✓ | ✓ | — |
| Run weekly recount | ✓ | ✓ | — |
| Waste analysis report | ✓ | ✓ | — |
| Stock / COGS / Variance reports | ✓ | view | — |
| Manage suppliers + supplier pricing | ✓ | — | — |
| **View / edit recipes (BOMs)** | ✓ | — | — |
| User management (create users, assign roles, reset PIN) | ✓ | — | — |
| Delete history (hard delete) | ✓ | — | — |

**Authentication model**
- **Owner**: Supabase Auth email + password.
- **Lead / Staff**: 6-digit PIN auth on the shared kitchen tablet. A long-lived device session is held by Supabase Auth; the active PIN selects the `performed_by` user for attribution. PIN hashes use Argon2id (provided by **`@node-rs/argon2`** — `hash`/`verify` with `ARGON2_OPTS`, see `src/infra/auth/pin-auth.ts`) and are stored in `profiles.pin_hash`. As-built, the active operator is carried in `active_operator_id` / `active_operator_role` / `active_operator_name` cookies; PIN idle handling is via the cookie `maxAge` + the `IdleLogout` client component (`src/ui/idle-logout/`) + a `src/proxy.ts` redirect to `/pin` when the cookie is absent.

---

## 3. Domain Model

### 3.1 Inventory categories
- **raw** — purchased from suppliers, single on-hand quantity, no batching.
- **prep** — produced in-house from a recipe, **tracked as batches** with prep date + expiry, FIFO consumed.
- **finished** — plated/portioned items ready for sale, batched like prep, optional.
- **supply** — non-food, single on-hand quantity (napkins, containers, cleaners).

### 3.2 Recipes (multi-level BOM)
- A recipe belongs to a parent `item` of category `prep` or `finished`.
- Components reference child `items` of any category. A child may itself be a `prep` item with its own recipe — **nesting is permitted**.
- **Cycle detection**: enforced in the domain (depth-first traversal) and again in the database via a `CHECK` trigger function that rejects insertions creating a cycle.
- **Yield**: a recipe produces a stated `yield_qty` in `yield_unit`. Component quantities scale linearly with the batch size logged at prep time.
- **Versioning**: editing a recipe creates a new row with `version + 1` and toggles `is_active`. Historical `stock_transactions` reference `recipe_id_used`, so reports against past data remain truthful even after recipe edits.
- **Unit conversion**: a recipe component may be in `cup`/`tbsp` while the inventory item is tracked in `g`/`ml`. The `unit_conversions` table holds per-item factors. Conversion is applied at consumption time.

### 3.3 Stock as a ledger
On-hand quantity is **always derived**, never stored as a mutable counter. Stock = `SUM(qty_delta)` from `stock_transactions` for that item (grouped by batch where applicable). This gives a full audit trail and makes corrections additive (offsetting transactions) rather than destructive.

**Transaction types:**
| `txn_type` | Sign | Triggered by |
|---|---|---|
| `purchase` | + | Logging a delivery |
| `prep_produced` | + | Logging a prep batch (creates `batches` row too) |
| `prep_consumed` | − | Auto-generated for each raw input when a prep batch is logged; links via `reference_txn_id` to the parent `prep_produced` |
| `waste` | − | Logging waste with a reason code |
| `sale` | − | (Reserved — not used in v1 since no POS integration) |
| `recount_adjust` | ± | Variance line from a completed recount |
| `transfer` | ± | (Reserved — future multi-location) |

**Invariants**
1. `stock_transactions` is append-only. No row is ever `UPDATE`'d or `DELETE`'d. Corrections are new offsetting rows.
2. A prep batch's raw consumption uses **FIFO** across the chosen item's existing batches (for nested prep inputs) and the single on-hand pool (for raw inputs).
3. A recount produces zero or more `recount_adjust` rows — one per item with non-zero variance.
4. Recipe edits never mutate past `recipe_components` rows; they create a new `recipes` version.

### 3.4 Reorder logic
Each item carries `reorder_min` (when to reorder) and `reorder_max` (target after reorder). The `suggestReorder` use case returns a list of items currently below `reorder_min`, grouped by `preferred_supplier_id`, with the suggested order quantity `(reorder_max − current_stock)` rounded to the item's purchase unit.

---

## 4. Architecture

Layered, hexagonal-ish. Dependencies point inward; the domain has zero framework imports.

```
┌─────────────────────────────────────────────────────────┐
│ 1. Presentation                                         │
│    React Server & Client Components (Next.js App Router)│
│    PWA shell · Tailwind · large touch targets · PIN UI  │
└────────────────────────┬────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────┐
│ 2. Application (Server Actions / Route Handlers)        │
│    Zod input validation → invoke use case → return      │
│    Thin. No business rules.                             │
└────────────────────────┬────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────┐
│ 3. Domain (pure TypeScript)                             │
│    Entities · value objects · use cases · invariants    │
│    No imports from Next.js, React, or Supabase.         │
└────────────────────────┬────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────┐
│ 4. Ports (interfaces)                                   │
│    ItemRepository · TransactionLedger · Clock · ...     │
└────────────────────────┬────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────┐
│ 5. Infrastructure (adapters)                            │
│    SupabaseItemRepository · SupabaseTransactionLedger   │
│    SupabaseAuthAdapter · SystemClock · UuidGenerator    │
│    In tests: InMemory* variants                         │
└─────────────────────────────────────────────────────────┘
```

**SOLID applied**
- **SRP** — each domain module owns one concept (`Recipe` does not know about transactions; `Batch` does not know about recipes).
- **OCP** — new transaction types extend the `txn_type` enum and add a handler; existing handlers untouched.
- **LSP** — in-memory and Supabase adapters are substitutable via the port interface; integration tests assert behavioral equivalence.
- **ISP** — narrow ports (`Clock` is a single method; not bundled into a "Services" god-interface).
- **DIP** — use cases depend on port interfaces, not on Supabase clients.

### As-built deviations (Next.js 16)

The shipped app runs on **Next.js 16.2.6** (the spec was drafted against 15). Three framework-driven changes are worth calling out so the rest of this document reads correctly:

- **Middleware → proxy.** Next 16 renames the middleware convention. The edge gate lives in `src/proxy.ts` and exports `proxy()` (not `src/middleware.ts` / `middleware()`). See `AGENTS.md`.
- **Tailwind v4, CSS-based config.** No `tailwind.config.ts`. Configuration is CSS-first in `src/app/globals.css` (`@import "tailwindcss"` + `@theme`), built via `@tailwindcss/postcss`.
- **`@node-rs/argon2`.** PIN hashing uses `@node-rs/argon2` (named `hash`/`verify` + `ARGON2_OPTS`) rather than the `argon2` package.

---

## 5. Database Schema (Postgres / Supabase)

All tables use `uuid` primary keys, `created_at timestamptz` defaults, and explicit foreign-key constraints.

```sql
-- Profile linked 1:1 to Supabase auth.users
CREATE TYPE user_role AS ENUM ('owner', 'lead', 'staff');

CREATE TABLE profiles (
  user_id     uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  full_name   text NOT NULL,
  role        user_role NOT NULL,
  pin_hash    text,                       -- argon2id; null for owner
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE suppliers (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  contact     text,
  notes       text,
  archived    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE item_category AS ENUM ('raw', 'prep', 'finished', 'supply');

CREATE TABLE items (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                   text UNIQUE,
  name                  text NOT NULL,
  category              item_category NOT NULL,
  unit                  text NOT NULL,             -- canonical inventory unit
  preferred_supplier_id uuid REFERENCES suppliers,
  reorder_min           numeric,
  reorder_max           numeric,
  shelf_life_days       integer,                   -- non-null for prep/finished
  archived              boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (reorder_max IS NULL OR reorder_min IS NULL OR reorder_max >= reorder_min)
);

CREATE TABLE unit_conversions (
  item_id    uuid REFERENCES items ON DELETE CASCADE,
  from_unit  text NOT NULL,
  to_unit    text NOT NULL,
  factor     numeric NOT NULL CHECK (factor > 0),
  PRIMARY KEY (item_id, from_unit, to_unit)
);

CREATE TABLE recipes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_item_id  uuid NOT NULL REFERENCES items,
  version         integer NOT NULL,
  is_active       boolean NOT NULL DEFAULT false,
  yield_qty       numeric NOT NULL CHECK (yield_qty > 0),
  yield_unit      text NOT NULL,
  created_by      uuid NOT NULL REFERENCES profiles(user_id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_item_id, version)
);

-- Exactly one active version per item
CREATE UNIQUE INDEX one_active_recipe_per_item
  ON recipes(parent_item_id) WHERE is_active;

CREATE TABLE recipe_components (
  recipe_id     uuid REFERENCES recipes ON DELETE CASCADE,
  child_item_id uuid NOT NULL REFERENCES items,
  qty           numeric NOT NULL CHECK (qty > 0),
  unit          text NOT NULL,
  sort_order    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (recipe_id, child_item_id)
);

CREATE TABLE batches (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  prep_date         date NOT NULL,
  expiry_date       date NOT NULL,
  qty_initial       numeric NOT NULL CHECK (qty_initial > 0),
  qty_remaining     numeric NOT NULL,                -- denormalized for fast FIFO
  prepped_by        uuid NOT NULL REFERENCES profiles(user_id),
  recipe_id_used    uuid REFERENCES recipes,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (qty_remaining >= 0 AND qty_remaining <= qty_initial),
  CHECK (expiry_date >= prep_date)
);

CREATE INDEX batches_fifo_idx ON batches(item_id, prep_date)
  WHERE qty_remaining > 0;

CREATE TYPE txn_type AS ENUM (
  'purchase', 'prep_produced', 'prep_consumed',
  'waste', 'sale', 'recount_adjust', 'transfer'
);

CREATE TABLE stock_transactions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  batch_id          uuid REFERENCES batches,
  txn_type          txn_type NOT NULL,
  qty_delta         numeric NOT NULL,                -- signed
  unit_cost         numeric,                         -- only on 'purchase'
  supplier_id       uuid REFERENCES suppliers,
  reference_txn_id  uuid REFERENCES stock_transactions,
  reason_code       text,                            -- waste reasons
  notes             text,
  performed_by      uuid NOT NULL REFERENCES profiles(user_id),
  performed_at      timestamptz NOT NULL DEFAULT now()
);
-- Append-only: revoke UPDATE and DELETE for all roles.
REVOKE UPDATE, DELETE ON stock_transactions FROM PUBLIC;

CREATE INDEX stock_txn_item_time_idx
  ON stock_transactions(item_id, performed_at);

CREATE TABLE recounts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz,
  performed_by    uuid NOT NULL REFERENCES profiles(user_id),
  signed_off_by   uuid REFERENCES profiles(user_id),
  notes           text
);

CREATE TABLE recount_lines (
  recount_id      uuid REFERENCES recounts ON DELETE CASCADE,
  item_id         uuid NOT NULL REFERENCES items,
  system_qty      numeric NOT NULL,
  counted_qty     numeric NOT NULL,
  variance        numeric GENERATED ALWAYS AS (counted_qty - system_qty) STORED,
  variance_value  numeric,                          -- variance * latest unit_cost
  notes           text,
  PRIMARY KEY (recount_id, item_id)
);

CREATE TABLE waste_reasons (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label  text NOT NULL UNIQUE,
  color  text
);
-- Seed: spoilage, prep-error, overproduction, drop, comp, contamination

-- Materialized view for fast "current stock" reads
CREATE MATERIALIZED VIEW item_stock AS
SELECT
  i.id AS item_id,
  COALESCE(SUM(st.qty_delta), 0) AS on_hand,
  MAX(st.performed_at) AS last_movement
FROM items i
LEFT JOIN stock_transactions st ON st.item_id = i.id
WHERE i.archived = false
GROUP BY i.id;

CREATE UNIQUE INDEX item_stock_pk ON item_stock(item_id);
-- As-built (migrations/20260520000008_item_stock.sql): refresh is driven by a
-- SECURITY DEFINER function refresh_item_stock() with a locked
-- search_path = pg_catalog, public, fired by an
--   CREATE TRIGGER refresh_item_stock_on_txn AFTER INSERT ON stock_transactions
--   FOR EACH STATEMENT EXECUTE FUNCTION refresh_item_stock();
-- doing REFRESH MATERIALIZED VIEW CONCURRENTLY item_stock. SECURITY DEFINER is
-- required because the matview is owned by postgres while the caller is
-- service_role/authenticated (otherwise: "permission denied for materialized
-- view"). Grants: REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role;
-- then GRANT SELECT TO authenticated, service_role.
```

### 5.1 Row-Level Security policies (summary)

```sql
-- As-built: migrations/20260520000007_rls.sql. RLS is enabled with one
-- ALTER TABLE per table (ALTER TABLE does not accept a comma list — the
-- comma-list form drafted earlier is invalid SQL), and every write policy
-- carries an explicit WITH CHECK. The shipped set also covers items,
-- waste_reasons, and unit_conversions, which the early draft omitted.

-- Enable RLS — one statement per table
ALTER TABLE items              ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_components  ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches            ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE recounts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE recount_lines      ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_reasons      ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_conversions   ENABLE ROW LEVEL SECURITY;

-- Helper: get the caller's role from JWT claims
CREATE FUNCTION auth_role() RETURNS user_role AS $$
  SELECT role FROM profiles WHERE user_id = auth.uid();
$$ LANGUAGE sql STABLE;

-- Recipes: owner only (read + write)
CREATE POLICY recipes_owner_only ON recipes FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');
CREATE POLICY components_owner_only ON recipe_components FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Items: read all authenticated; write owner
CREATE POLICY items_read_all ON items FOR SELECT USING (true);
CREATE POLICY items_owner_write ON items FOR INSERT WITH CHECK (auth_role() = 'owner');
CREATE POLICY items_owner_update ON items FOR UPDATE USING (auth_role() = 'owner');

-- Suppliers: read all; write owner
CREATE POLICY suppliers_read_all ON suppliers FOR SELECT USING (true);
CREATE POLICY suppliers_owner_write ON suppliers FOR INSERT WITH CHECK (auth_role() = 'owner');
CREATE POLICY suppliers_owner_update ON suppliers FOR UPDATE USING (auth_role() = 'owner');

-- Batches: read all; write owner+lead+staff
CREATE POLICY batches_read_all ON batches FOR SELECT USING (true);
CREATE POLICY batches_write_staff ON batches FOR INSERT WITH CHECK (auth_role() IN ('owner','lead','staff'));
CREATE POLICY batches_update_staff ON batches FOR UPDATE USING (auth_role() IN ('owner','lead','staff'));

-- stock_transactions: INSERT only; recount_adjust restricted to owner+lead;
-- nobody can UPDATE/DELETE (also revoked at table level — see §3.3 / §7).
CREATE POLICY txn_insert ON stock_transactions FOR INSERT WITH CHECK (
  auth_role() IN ('owner','lead','staff')
  AND (txn_type <> 'recount_adjust' OR auth_role() IN ('owner','lead'))
);

-- Recounts: owner+lead (read + write)
CREATE POLICY recounts_lead_all ON recounts FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));
CREATE POLICY recount_lines_lead_all ON recount_lines FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));

-- Profiles: self-read; owner manages all
CREATE POLICY profiles_self_read ON profiles FOR SELECT USING (user_id = auth.uid() OR auth_role() = 'owner');
CREATE POLICY profiles_owner_write ON profiles FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Waste reasons + unit conversions: read all; write owner
CREATE POLICY waste_reasons_read ON waste_reasons FOR SELECT USING (true);
CREATE POLICY waste_reasons_owner ON waste_reasons FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');
CREATE POLICY uconv_read ON unit_conversions FOR SELECT USING (true);
CREATE POLICY uconv_owner ON unit_conversions FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Hide unit_cost from staff via a definer-rights view.
CREATE OR REPLACE VIEW stock_transactions_safe
  WITH (security_invoker = false) AS  -- runs as definer (postgres)
  SELECT id, item_id, batch_id, txn_type, qty_delta,
         CASE WHEN auth_role() = 'staff' THEN NULL ELSE unit_cost END AS unit_cost,
         supplier_id, reference_txn_id, reason_code, notes,
         performed_by, performed_at
  FROM stock_transactions;

-- Supabase default privileges grant ALL on new views/matviews to
-- anon/authenticated/service_role; PUBLIC alone does not cover them, so revoke
-- those named roles explicitly, then grant only what we want.
REVOKE ALL ON stock_transactions_safe FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON stock_transactions_safe TO authenticated;
REVOKE SELECT ON stock_transactions FROM authenticated;
GRANT INSERT ON stock_transactions TO authenticated;  -- governed by RLS above
```

---

## 6. Folder Structure

As-built `src/` layout (matches the repository; the early draft's tree has been
reconciled). Note: `(auth)`, `(kitchen)`, `(office)` shipped as route groups, but
the admin area shipped as a **plain `admin/` segment** (no parentheses). Several
draft component folders (`numpad/`, `item-picker/`, `quantity-input/`,
`primitives/`, `lib/format/`, `lib/tailwind/`) were not built as named; the real
shared UI and lib are listed below.

```
inventoryman/
├── src/
│   ├── app/                              # Next.js 16 App Router
│   │   ├── (auth)/
│   │   │   ├── error.tsx
│   │   │   ├── login/                    # Owner email/password (page + actions)
│   │   │   └── pin/                      # Lead/Staff PIN entry (page + actions)
│   │   ├── (kitchen)/                    # All roles, touch-optimized
│   │   │   ├── stock/                    # Live stock dashboard
│   │   │   ├── expiring/                 # Expiring-soon list
│   │   │   └── log/{purchase,prep,waste}/ # each: page.tsx + actions.ts
│   │   ├── (office)/                     # Owner + Lead
│   │   │   ├── reports/                  # cogs, stock, variance, waste (+ _helpers, _ReportNav, _DateRangePicker)
│   │   │   ├── recount/                  # new/, [id]/, actions.ts
│   │   │   └── reorder/
│   │   ├── admin/                        # Owner-only — PLAIN segment (not (admin))
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                  # admin index
│   │   │   ├── items/                    # list, new/, [id]/edit/, _ItemForm, actions
│   │   │   ├── recipes/                  # list, [itemId]/edit/, _RecipeForm, actions
│   │   │   ├── suppliers/                # list, new/, [id]/edit/, _SupplierForm, actions
│   │   │   └── users/                    # list, new/, [id]/edit/, actions
│   │   ├── api/
│   │   │   └── telemetry/route.ts        # POST client timing → telemetry_events
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css                   # Tailwind v4 (@import "tailwindcss" + @theme)
│   │   ├── icon.tsx                      # generated PWA icon
│   │   ├── manifest.ts                   # PWA manifest (manifest only — no service worker)
│   │   └── favicon.ico
│   │
│   ├── domain/                           # PURE TypeScript — no React/Supabase
│   │   ├── item/                         # item, category, unit-conversion, index
│   │   ├── recipe/                       # recipe, cost-rollup, cycle-detector, index
│   │   ├── batch/                        # batch, fifo-consumer, index
│   │   ├── transaction/                  # transaction, index
│   │   ├── recount/                      # recount, variance-calculator, index
│   │   ├── reorder/                      # reorder-suggester, index
│   │   └── supplier/                     # supplier, index
│   │
│   ├── application/                      # Use cases — orchestration
│   │   ├── log-purchase.ts
│   │   ├── log-waste.ts
│   │   ├── prep-batch.ts                 # produces batch + consumes raw FIFO
│   │   ├── start-recount.ts
│   │   ├── complete-recount.ts
│   │   ├── publish-recipe-version.ts
│   │   ├── suggest-reorder.ts
│   │   └── reports/                      # stock-, waste-, cogs-, variance-report
│   │
│   ├── ports/                            # Interfaces only — no impl
│   │   ├── item-repository.ts
│   │   ├── recipe-repository.ts
│   │   ├── batch-repository.ts
│   │   ├── recount-repository.ts         # findById, save
│   │   ├── transaction-ledger.ts
│   │   ├── supplier-repository.ts
│   │   ├── profile-repository.ts
│   │   ├── clock.ts
│   │   └── id-generator.ts
│   │
│   ├── infra/                            # Adapters
│   │   ├── supabase/                     # client + item/recipe/batch/recount/supplier repos, transaction-ledger
│   │   ├── auth/
│   │   │   └── pin-auth.ts               # @node-rs/argon2 hash/verify
│   │   ├── clock.ts
│   │   ├── id-generator.ts
│   │   └── config.ts
│   │
│   ├── ui/                               # Shared React components (no biz logic)
│   │   ├── Nav.tsx
│   │   ├── CopyButton.tsx
│   │   ├── idle-logout/IdleLogout.tsx
│   │   ├── pin-keypad/PinKeypad.tsx
│   │   └── pin-switcher/PinSwitcher.tsx  # persistent PIN switcher in header
│   │
│   ├── lib/
│   │   ├── active-operator.ts            # active_operator_* cookie helpers
│   │   ├── id.ts · money.ts · qty.ts · result.ts
│   │   └── zod-schemas/                  # log-purchase, log-waste, prep-batch
│   │
│   └── proxy.ts                          # Next 16 edge gate (was src/middleware.ts)
│
├── supabase/
│   ├── migrations/                       # *.sql forward-only (000001…000012)
│   ├── seed.sql
│   ├── snippets/
│   └── config.toml
│
├── tests/
│   ├── unit/                             # domain/ + application/ + lib/ + infra/, in-memory ports
│   ├── integration/                      # adapters → local Supabase (+ rls.test.ts, pin-auth.test.ts)
│   ├── e2e/                              # Playwright — owner-login, recount, staff-log-purchase (+ seed.ts)
│   └── fixtures/in-memory/               # in-memory port implementations
│
├── public/
├── docs/
│   └── superpowers/
│       ├── specs/                        # This file
│       └── plans/                        # Implementation plan (build record)
│   # docs/runbooks/ — DEFERRED (post-v1), not yet created
│
├── .github/workflows/
│   └── ci.yml                            # verify + integration + e2e (migrate.yml/deploy.yml DEFERRED)
│
├── package.json
├── tsconfig.json
├── next.config.ts                        # (not next.config.mjs)
├── postcss.config.mjs                    # @tailwindcss/postcss (no tailwind.config.ts)
├── eslint.config.mjs
├── playwright.config.ts
├── vitest.config.ts
├── vitest.config.integration.ts          # separate integration runner
└── .env.example
```

---

## 7. Security Considerations

1. **Defense in depth**: Application-layer authorization in every use case **plus** Postgres RLS. A bug in either layer is not catastrophic on its own.
2. **PIN auth**: Argon2id via **`@node-rs/argon2`** with `ARGON2_OPTS` (`memoryCost = 1 << 16` ≈ 64MB, `timeCost = 3`, `parallelism = 4`; see `src/infra/auth/pin-auth.ts`). Brute-force protection via a per-tablet rate limiter (max 5 wrong PINs in 60s → 5-minute lockout). PINs are never logged.
3. **Session attribution**: The tablet's long-lived Supabase session belongs to a "device user" with the role of the highest-PIN-authenticated person. Each mutation also writes `performed_by` from the current PIN session → individual attribution survives even when the underlying Supabase session is shared.
4. **Append-only transactions**: `UPDATE` and `DELETE` revoked at the table level for `stock_transactions`. Corrections are offsetting transactions.
5. **Server-side validation**: Every Server Action wraps its inputs in a Zod schema. Schema parse failure returns a typed error to the UI; nothing reaches the use case.
6. **Secrets**: Service-role key used only in server-side code (Server Actions, Route Handlers, scheduled jobs). The browser uses the anon key, behind which RLS does the real work.
7. **Cost data isolation**: `stock_transactions_safe` view nulls `unit_cost` for staff. UI never queries the raw table for staff sessions.
8. **CSRF**: Next.js Server Actions provide built-in CSRF protection via origin checks.
9. **Audit log**: All writes carry `performed_by` + `performed_at`. Reports include who-did-what columns.
10. **Backups** — **DEFERRED (post-v1).** Planned: Supabase nightly backup (7-day retention on free tier) + a weekly logical dump (`pg_dump`) pushed to a free Cloudflare R2 bucket, with a restore drill in `docs/runbooks/restore.md`. Not built in v1 — `docs/runbooks/` does not yet exist.
11. **Dependency hygiene**: Dependabot weekly PRs (grouped minor/patch + actions) are live. (`npm audit` in CI is not yet wired — DEFERRED.)
12. **Error monitoring** — **DEFERRED (post-v1).** Sentry is not installed (no `@sentry/*` dependency). The intended integration is described in §7/§9 for future work.

---

## 8. Testing Strategy (TDD)

**Pyramid**

- **Unit (≈80% of tests, Vitest)** — Domain entities, value objects, and use cases. In-memory port implementations are wired up in test setup. Sub-second feedback loop. Target ≥90% line coverage on `src/domain/` and `src/application/`.

  *Examples:*
  - `Recipe.rollupCost()` with nested children
  - `FifoConsumer.consume()` across multiple batches
  - `CycleDetector.detect()` rejects A→B→A
  - `RecountVarianceCalculator.compute()` produces one adjust per item with non-zero variance
  - `LogWaste` use case rejects negative quantities

- **Integration (≈15%, Vitest + `supabase start`)** — Adapters against a real local Postgres seeded from migrations. RLS policies are tested by impersonating each role and asserting allowed/forbidden operations. Adapter contracts mirror the in-memory port behavior — same test suite runs against both.

- **End-to-end (≈5%, Playwright)** — Golden paths only:
  1. Owner logs in, creates an item + recipe, runs through the full prep flow as a Lead.
  2. Staff logs a purchase in <10 seconds (timed assertion).
  3. Lead logs waste with a reason.
  4. Lead runs a recount that produces variance, owner signs off.
  5. Stock report shows expected on-hand after a known sequence.
  6. Reorder suggestion list groups correctly by supplier.
  7. Staff cannot reach `/admin` or `/reports/cogs` (assert redirect).

**TDD discipline**
- Every use case begins with a failing test in `tests/unit/`.
- Refactor freely once green; ports protect callers from infra churn.
- Code review checklist enforces: "is there a failing test that motivated this change?"

**CI gates** (PR must pass to merge):
1. `tsc --noEmit`
2. `eslint`
3. `vitest run` (unit + integration)
4. `playwright test`
5. Coverage threshold on domain + application.

---

## 9. Deployment Strategy

**Stack**
- **Frontend/backend**: Next.js **16.2.6** (App Router) on Vercel Hobby (free).
- **Database**: Supabase free tier (Postgres 16, 500MB, 2GB egress/mo — plenty for 5 users).
- **Auth**: Supabase Auth.
- **Storage**: Supabase Storage (free tier — only used for occasional item photos in v1; optional).
- **CI**: GitHub Actions free tier.
- **Error monitoring**: Sentry free tier — **DEFERRED (post-v1)**, not installed.
- **Backups**: Supabase nightly + weekly `pg_dump` → Cloudflare R2 free tier — **DEFERRED (post-v1)**.

**Environments**
| Env | Purpose | Hosting |
|---|---|---|
| `local` | Developer machine | `supabase start` + `next dev` |
| `preview` | Per-PR | Vercel preview deployment + shared "preview" Supabase project |
| `production` | Real restaurant | Vercel production + Supabase production project |

**Pipeline (as-built — `.github/workflows/ci.yml`, three jobs):**
1. **`verify`** — `eslint`, `tsc --noEmit`, `test:coverage` (Vitest unit + coverage), `next build`.
2. **`integration`** — `supabase start` then `test:integration` (Vitest against local Postgres, separate `vitest.config.integration.ts`).
3. **`e2e`** — `next build` + `npm start`, then Playwright (`test:e2e`).

**DEFERRED (post-v1):** automatic Vercel production deploy on `main`, a `migrate.yml`/deploy-hook job that applies `supabase/migrations/*.sql` before the deploy goes live, and the R2 backup cron. Production deploy is currently owner-driven/manual.

**Migrations**
- Forward-only. No `DROP COLUMN` without a two-step deprecation (rename → app stops referencing → drop a release later).
- Every migration reviewed in PR. Risky ones rehearsed against a restored production backup in the preview project.

**Cost ceiling**
- v1 target: **$0/month**.
- If we exhaust the free tier, escalation path is documented: Supabase Pro ($25) + Vercel Pro ($20) = ~$45/month.

**Observability**
- Custom telemetry is **live**: the client posts log-event timings to `POST /api/telemetry`, persisted in the `telemetry_events` table (see §11).
- Vercel Analytics for page-load timing — **DEFERRED (post-v1)**, not installed.
- Sentry for errors with source maps — **DEFERRED (post-v1)**, not installed.

---

## 10. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Free-tier limits hit | Med | Low | Documented upgrade path; alerting at 80% of quotas. |
| Recipe cycles slip past domain validator | Low | Med | Second validator in DB trigger; integration test injects malicious payload. |
| FIFO consumption race under concurrent prep | Low | Med | Use `SELECT ... FOR UPDATE` inside the consume transaction; integration test for concurrent claims. |
| Owner forgets PIN, locked out of admin | Med | High | Magic-link email recovery on the email/password Owner account; Owner is never PIN-only. |
| Staff bypass cost hiding by inspecting client | Low | High | Cost data filtered server-side via `stock_transactions_safe` view; column-level RLS. Verified by integration test. |
| Tablet shared across staff → wrong attribution | Med | Med | 60-second PIN-idle returns to PIN picker; UI labels active user prominently. |
| Recipe version edit causes stale historical reports | Low | High | `stock_transactions.reference_txn_id` + `batches.recipe_id_used` pin the version; report queries always join through these. |

---

## 11. Success Metrics

Measured at the 30-day and 90-day marks post-launch.

1. **Log-event latency**: Median time from "tap Log Purchase" to "submitted" on the kitchen tablet ≤ 10 seconds. Telemetry mechanism is **live as-built**: a client-side timing event is sent via `POST /api/telemetry` and persisted to the `telemetry_events` table (`supabase/migrations/20260520000012_telemetry_events.sql`).
2. **Manager time on inventory**: Self-reported weekly time on stock-taking + ordering ≤ 50% of pre-launch baseline. Telemetry: short survey at launch and at 30/90 days.

---

## 12. Out of Scope (revisit post-v1)

- POS integration / auto-sales decrement
- Multi-location
- HACCP / temperature logs
- Native apps
- Offline support
- Purchase Order workflow
- Allergen tracking
- Accounting integration / journal export
- Supplier API ingestion of invoices

---
