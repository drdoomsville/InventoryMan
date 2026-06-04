# InventoryMan Implementation Plan

> **Status — completed build record (2026-06).** All milestones **M0–M7 are implemented and shipped on `main`**. This document was written before implementation and has since been reconciled to the as-built system. Read it as a record of what was built, not a to-do list.
>
> **Legend:** `- [x]` = shipped. `- [ ] **DEFERRED (post-v1)**` = planned but intentionally not built in v1 (Sentry, the deploy/migrate workflow, R2 backup + runbook, and E2E specs 4–7). Historical scaffold commands are kept verbatim with an "(as-built: …)" parenthetical where the shipped result differs (e.g. Next 16, `@node-rs/argon2`).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web-based inventory management app for a 5-person restaurant covering raw, prepped, finished, and supply inventory with multi-level recipes, FIFO batch consumption, weekly recount, and reports — deployed on Vercel + Supabase free tier.

**Architecture:** Layered/hexagonal Next.js 16 App Router app. Pure-TypeScript domain depends only on port interfaces. Supabase Postgres adapters implement the ports. Postgres RLS is the second defense layer for role-based access. Vitest for unit/integration, Playwright for E2E, all gated in CI.

**Tech Stack (as-built):** Next.js **16.2.6** (App Router), React 19, TypeScript, Tailwind **4** (CSS-based config), Supabase (Postgres 16 + Auth), Vitest, Playwright, **Zod 4**, **`@node-rs/argon2`**, GitHub Actions, Vercel.

**Source spec:** `docs/superpowers/specs/2026-05-19-inventory-management-design.md`

---

## Milestones (execute in order)

- **M0 — Bootstrap** (6 tasks): repo, tooling, folders, CI skeleton.
- **M1 — Pure-TS Domain** (14 tasks): entities, value objects, in-memory ports. All TDD.
- **M2 — Application Use Cases** (8 tasks): orchestration on top of domain + ports.
- **M3 — Database** (9 tasks): migrations, RLS, seed, materialised views.
- **M4 — Supabase Adapters** (8 tasks): ports → real Postgres, integration tests.
- **M5 — Auth** (4 tasks): owner email/pw, lead/staff PIN, idle timeout.
- **M6 — UI** (15 tasks): kitchen, office, admin areas.
- **M7 — Production Readiness** (6 tasks): PWA, telemetry, E2E suite, deploy pipeline, backups.

Each milestone produces a working, testable artifact. Stop at the end of any milestone to verify before continuing.

---

## Conventions

- **TDD discipline:** every domain/use-case task starts with a failing test. Refactor only on green.
- **Commits:** one commit per task (or per logical step inside larger tasks). Conventional Commits format: `feat:`, `test:`, `chore:`, `refactor:`, `fix:`, `docs:`.
- **Branching:** feature branches off `main`. PR per milestone for review (in solo execution, you can squash-merge yourself).
- **Imports:** path aliases `@/domain/*`, `@/application/*`, `@/ports/*`, `@/infra/*`, `@/ui/*`, `@/lib/*`.
- **No `any`:** TypeScript strict mode. Prefer `unknown` + narrowing.
- **Money:** use `bigint` cents in domain, decimal(12,2) in DB. Never floating-point currency.
- **Quantities:** `Decimal` from `decimal.js` for in-memory arithmetic to avoid float drift; `numeric` in DB.
- **Dates:** ISO 8601 strings on the wire; `Temporal`-style date-only values for prep/expiry (no time-of-day).

---

## File Structure Map

```
inventoryman/
├── src/
│   ├── app/                              # Next.js routes (M5/M6)
│   ├── domain/                           # Pure TS (M1)
│   ├── application/                      # Use cases (M2)
│   ├── ports/                            # Interfaces (M1)
│   ├── infra/                            # Adapters (M4, M5)
│   ├── ui/                               # React components (M6)
│   └── lib/                              # Zod schemas, helpers
├── supabase/migrations/                  # SQL (M3)
├── tests/
│   ├── unit/                             # Domain + use cases
│   ├── integration/                      # Adapters → local Supabase
│   ├── e2e/                              # Playwright
│   └── fixtures/
├── .github/workflows/                    # CI (M0, M7)
└── docs/
```

---

## M0 — Bootstrap

### Task 0.1: Initialize git and Next.js

**Files:**
- Create: project root files via `create-next-app`
- Create: `.gitignore` additions

- [x] **Step 1: Initialize repo**

```bash
cd C:/Users/sonny/Projects/InventoryMan
git init
git checkout -b main
```

- [x] **Step 2: Scaffold Next.js**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --no-turbo
```

Accept all defaults. *(As-built: shipped on `next@16.2.6` and `react@19`. Next 16 brings the `src/proxy.ts` middleware convention and Tailwind v4 CSS-based config — no `tailwind.config.ts`. See `AGENTS.md`.)*

- [x] **Step 3: Extend .gitignore**

Append to `.gitignore`:

```
# Local Supabase
supabase/.temp/
supabase/.branches/

# Superpowers
.superpowers/

# Test artifacts
playwright-report/
test-results/
coverage/
```

- [x] **Step 4: First commit**

```bash
git add .
git commit -m "chore: scaffold Next.js app router project"
```

---

### Task 0.2: Install dev dependencies

**Files:**
- Modify: `package.json`

- [x] **Step 1: Install testing + utility deps**

```bash
npm install -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom jsdom playwright @playwright/test
npm install -D @types/node prettier
npm install zod argon2 decimal.js
npm install @supabase/supabase-js @supabase/ssr
```

*(As-built: shipped with `@node-rs/argon2@^2` instead of `argon2` (prebuilt native bindings, no node-gyp build step), and `zod@^4`.)*

- [x] **Step 2: Install Playwright browsers**

```bash
npx playwright install chromium
```

- [x] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add vitest, playwright, supabase, zod, argon2, decimal.js"
```

---

### Task 0.3: Configure Vitest

**Files:**
- Create: `vitest.config.ts`
- Create: `tests/setup.ts`
- Modify: `package.json` (scripts)
- Modify: `tsconfig.json` (paths)

- [x] **Step 1: Create vitest.config.ts**

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/domain/**", "src/application/**"],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    exclude: ["tests/e2e/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

- [x] **Step 2: Create tests/setup.ts**

```ts
// tests/setup.ts
import "@testing-library/jest-dom/vitest";
```

- [x] **Step 3: Add scripts to package.json**

In `package.json`, replace the `scripts` block:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "next lint",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest",
  "test:unit": "vitest run tests/unit",
  "test:integration": "vitest run tests/integration",
  "test:coverage": "vitest run --coverage",
  "test:e2e": "playwright test"
}
```

*(As-built: the integration suite runs under a **separate** `vitest.config.integration.ts`, and `test:integration` is `vitest run --config vitest.config.integration.ts`. The default `vitest.config.ts` runs the unit suite; this keeps the local-Supabase integration run isolated from the fast unit loop, and is what CI's `integration` job invokes.)*

- [x] **Step 4: Confirm tsconfig paths include `@/*`**

`tsconfig.json` should already have:

```json
"paths": { "@/*": ["./src/*"] }
```

If absent, add it under `compilerOptions`.

- [x] **Step 5: Commit**

```bash
git add vitest.config.ts tests/setup.ts package.json tsconfig.json
git commit -m "chore: configure vitest with coverage thresholds"
```

---

### Task 0.4: Configure Playwright

**Files:**
- Create: `playwright.config.ts`

- [x] **Step 1: Write config**

```ts
// playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "tablet", use: { ...devices["iPad Pro 11 landscape"] } },
  ],
  webServer: process.env.CI
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true },
});
```

- [x] **Step 2: Commit**

```bash
git add playwright.config.ts
git commit -m "chore: configure playwright with chromium + tablet projects"
```

---

### Task 0.5: Scaffold folder structure

**Files:**
- Create: empty index files under each `src/` directory

- [x] **Step 1: Create directories with placeholder index files**

```bash
mkdir -p src/domain/item src/domain/recipe src/domain/batch src/domain/transaction src/domain/recount src/domain/reorder
mkdir -p src/application src/ports src/infra/supabase src/infra/auth src/ui/primitives src/lib/zod-schemas src/lib/format
mkdir -p tests/unit tests/integration tests/e2e tests/fixtures
mkdir -p supabase/migrations
```

- [x] **Step 2: Add a barrel `index.ts` for each leaf folder under `src/domain`**

Create empty `src/domain/<each>/index.ts` files. The barrel files exist so tests can import from `@/domain/item` etc.; they will be filled as entities land.

- [x] **Step 3: Commit**

```bash
git add src/ tests/ supabase/
git commit -m "chore: scaffold src/, tests/, supabase/ directories"
```

---

### Task 0.6: Shared types and ports skeleton

**Files:**
- Create: `src/lib/result.ts`
- Create: `src/lib/id.ts`
- Create: `src/ports/clock.ts`
- Create: `src/ports/id-generator.ts`
- Test:   `tests/unit/lib/result.test.ts`

- [x] **Step 1: Write failing test for Result**

```ts
// tests/unit/lib/result.test.ts
import { describe, it, expect } from "vitest";
import { ok, err, isOk, isErr } from "@/lib/result";

describe("Result", () => {
  it("ok wraps a value and isOk is true", () => {
    const r = ok(42);
    expect(isOk(r)).toBe(true);
    if (isOk(r)) expect(r.value).toBe(42);
  });
  it("err wraps an error and isErr is true", () => {
    const r = err("boom");
    expect(isErr(r)).toBe(true);
    if (isErr(r)) expect(r.error).toBe("boom");
  });
});
```

- [x] **Step 2: Run and confirm failure**

```bash
npm run test:unit
```

Expected: FAIL — cannot resolve `@/lib/result`.

- [x] **Step 3: Implement Result**

```ts
// src/lib/result.ts
export type Ok<T> = { readonly _tag: "ok"; readonly value: T };
export type Err<E> = { readonly _tag: "err"; readonly error: E };
export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ _tag: "ok", value });
export const err = <E>(error: E): Err<E> => ({ _tag: "err", error });
export const isOk = <T, E>(r: Result<T, E>): r is Ok<T> => r._tag === "ok";
export const isErr = <T, E>(r: Result<T, E>): r is Err<E> => r._tag === "err";
```

- [x] **Step 4: Implement port interfaces**

```ts
// src/ports/clock.ts
export interface Clock {
  now(): Date;
  today(): string; // ISO date, no time
}
```

```ts
// src/ports/id-generator.ts
export interface IdGenerator {
  uuid(): string;
}
```

```ts
// src/lib/id.ts
export type Uuid = string & { readonly __brand: "Uuid" };
export const asUuid = (s: string): Uuid => s as Uuid;
```

- [x] **Step 5: Run tests pass**

```bash
npm run test:unit
```

Expected: 2 passing.

- [x] **Step 6: Commit**

```bash
git add src/lib/result.ts src/lib/id.ts src/ports/clock.ts src/ports/id-generator.ts tests/unit/lib/result.test.ts
git commit -m "feat(lib): add Result type, Uuid brand, Clock and IdGenerator ports"
```

---

### Task 0.7: CI workflow skeleton

**Files:**
- Create: `.github/workflows/ci.yml`

- [x] **Step 1: Write workflow**

```yaml
# .github/workflows/ci.yml
name: CI
on:
  pull_request:
  push:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20", cache: "npm" }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:unit
      # Integration + E2E steps added in M4 and M7.
```

- [x] **Step 2: Verify locally**

```bash
npm run lint
npm run typecheck
npm run test:unit
```

Expected: lint and typecheck pass; `test:unit` reports "No test files found" (acceptable until M1).

- [x] **Step 3: Commit**

```bash
git add .github/
git commit -m "ci: add lint+typecheck+unit workflow skeleton"
```

---

## M1 — Pure-TS Domain

All tasks follow strict TDD: write test → run/fail → implement → run/pass → commit. Tasks listed compactly; expand each into the standard 5-step cycle when executing.

### Task 1.1: Item entity + Category

**Files:** Create `src/domain/item/category.ts`, `src/domain/item/item.ts`. Test `tests/unit/domain/item.test.ts`.

**Test (red):**

```ts
// tests/unit/domain/item.test.ts
import { describe, it, expect } from "vitest";
import { Item } from "@/domain/item/item";

describe("Item", () => {
  it("raw items have no shelf life by default", () => {
    const i = Item.create({ id: "i1", name: "Flour", category: "raw", unit: "g" });
    expect(i.shelfLifeDays).toBeNull();
    expect(i.archived).toBe(false);
  });
  it("prep items require shelfLifeDays > 0", () => {
    expect(() =>
      Item.create({ id: "i2", name: "Marinara", category: "prep", unit: "ml", shelfLifeDays: 0 })
    ).toThrow(/shelfLifeDays/);
  });
  it("rejects empty name", () => {
    expect(() => Item.create({ id: "i3", name: "", category: "raw", unit: "g" })).toThrow(/name/);
  });
});
```

**Impl (green):**

```ts
// src/domain/item/category.ts
export type ItemCategory = "raw" | "prep" | "finished" | "supply";
```

```ts
// src/domain/item/item.ts
import { ItemCategory } from "./category";

export interface ItemProps {
  id: string;
  name: string;
  category: ItemCategory;
  unit: string;
  preferredSupplierId?: string | null;
  reorderMin?: number | null;
  reorderMax?: number | null;
  shelfLifeDays?: number | null;
  archived?: boolean;
}

export class Item {
  private constructor(private readonly props: Required<ItemProps>) {}

  static create(p: ItemProps): Item {
    if (!p.name.trim()) throw new Error("Item.name must not be empty");
    if ((p.category === "prep" || p.category === "finished") && (!p.shelfLifeDays || p.shelfLifeDays <= 0)) {
      throw new Error("prep/finished items require shelfLifeDays > 0");
    }
    if (p.reorderMin != null && p.reorderMax != null && p.reorderMax < p.reorderMin) {
      throw new Error("reorderMax must be >= reorderMin");
    }
    return new Item({
      id: p.id, name: p.name, category: p.category, unit: p.unit,
      preferredSupplierId: p.preferredSupplierId ?? null,
      reorderMin: p.reorderMin ?? null, reorderMax: p.reorderMax ?? null,
      shelfLifeDays: p.shelfLifeDays ?? null, archived: p.archived ?? false,
    });
  }

  get id() { return this.props.id; }
  get name() { return this.props.name; }
  get category() { return this.props.category; }
  get unit() { return this.props.unit; }
  get shelfLifeDays() { return this.props.shelfLifeDays; }
  get reorderMin() { return this.props.reorderMin; }
  get reorderMax() { return this.props.reorderMax; }
  get archived() { return this.props.archived; }
}
```

**Verify:** `npm run test:unit` → 3 passing.
**Commit:** `feat(domain): add Item entity and ItemCategory`

---

### Task 1.2: Unit conversion

**Files:** Create `src/domain/item/unit-conversion.ts`. Test `tests/unit/domain/unit-conversion.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { UnitConverter } from "@/domain/item/unit-conversion";

describe("UnitConverter", () => {
  const c = new UnitConverter([
    { itemId: "flour", from: "cup", to: "g", factor: 120 },
    { itemId: "flour", from: "tbsp", to: "g", factor: 8 },
  ]);
  it("converts using a registered factor", () => {
    expect(c.toCanonical("flour", 2, "cup", "g")).toBe(240);
  });
  it("returns input when units already match", () => {
    expect(c.toCanonical("flour", 5, "g", "g")).toBe(5);
  });
  it("throws on unknown conversion", () => {
    expect(() => c.toCanonical("flour", 1, "kg", "g")).toThrow(/no conversion/i);
  });
});
```

**Impl (green):**

```ts
// src/domain/item/unit-conversion.ts
export interface ConversionRow {
  itemId: string; from: string; to: string; factor: number;
}

export class UnitConverter {
  private map = new Map<string, number>();
  constructor(rows: ConversionRow[]) {
    for (const r of rows) this.map.set(`${r.itemId}:${r.from}->${r.to}`, r.factor);
  }
  toCanonical(itemId: string, qty: number, from: string, to: string): number {
    if (from === to) return qty;
    const f = this.map.get(`${itemId}:${from}->${to}`);
    if (f == null) throw new Error(`No conversion for ${itemId} ${from}->${to}`);
    return qty * f;
  }
}
```

**Verify:** `npm run test:unit` → +3 passing.
**Commit:** `feat(domain): add UnitConverter`

---

### Task 1.3: Money + Decimal quantity helpers

**Files:** Create `src/lib/qty.ts`, `src/lib/money.ts`. Test `tests/unit/lib/qty.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { qty, Qty } from "@/lib/qty";
import { money } from "@/lib/money";

describe("Qty", () => {
  it("adds without floating drift", () => {
    expect(qty("0.1").plus(qty("0.2")).toString()).toBe("0.3");
  });
  it("compares numerically", () => {
    expect(qty("5").gte(qty("5"))).toBe(true);
    expect(qty("4.9").gte(qty("5"))).toBe(false);
  });
});

describe("Money", () => {
  it("stores cents as bigint", () => {
    expect(money(12.34).cents).toBe(1234n);
    expect(money(12.34).format("USD")).toBe("$12.34");
  });
});
```

**Impl (green):**

```ts
// src/lib/qty.ts
import Decimal from "decimal.js";
export class Qty {
  constructor(private readonly d: Decimal) {}
  plus(o: Qty) { return new Qty(this.d.plus(o.d)); }
  minus(o: Qty) { return new Qty(this.d.minus(o.d)); }
  times(n: number | string) { return new Qty(this.d.times(n)); }
  gte(o: Qty) { return this.d.gte(o.d); }
  lte(o: Qty) { return this.d.lte(o.d); }
  isZero() { return this.d.isZero(); }
  toNumber() { return this.d.toNumber(); }
  toString() { return this.d.toString(); }
}
export const qty = (v: string | number) => new Qty(new Decimal(v));
```

```ts
// src/lib/money.ts
export class Money {
  constructor(public readonly cents: bigint) {}
  plus(o: Money) { return new Money(this.cents + o.cents); }
  times(n: number) { return new Money(BigInt(Math.round(Number(this.cents) * n))); }
  format(currency: "USD" | "EUR" | "GBP" = "USD") {
    const sym = { USD: "$", EUR: "€", GBP: "£" }[currency];
    const major = Number(this.cents) / 100;
    return `${sym}${major.toFixed(2)}`;
  }
}
export const money = (major: number) => new Money(BigInt(Math.round(major * 100)));
```

**Verify:** `npm run test:unit` → +3 passing.
**Commit:** `feat(lib): add Qty (decimal) and Money (bigint cents)`

---

### Task 1.4: Supplier entity

**Files:** Create `src/domain/supplier/supplier.ts`. Test `tests/unit/domain/supplier.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { Supplier } from "@/domain/supplier/supplier";

describe("Supplier", () => {
  it("creates with name", () => {
    const s = Supplier.create({ id: "s1", name: "Sysco" });
    expect(s.name).toBe("Sysco");
    expect(s.archived).toBe(false);
  });
  it("rejects empty name", () => {
    expect(() => Supplier.create({ id: "s2", name: "  " })).toThrow();
  });
});
```

**Impl (green):**

```ts
// src/domain/supplier/supplier.ts
export interface SupplierProps {
  id: string; name: string; contact?: string | null; notes?: string | null; archived?: boolean;
}
export class Supplier {
  private constructor(private readonly p: Required<SupplierProps>) {}
  static create(p: SupplierProps): Supplier {
    if (!p.name.trim()) throw new Error("Supplier.name required");
    return new Supplier({ id: p.id, name: p.name, contact: p.contact ?? null, notes: p.notes ?? null, archived: p.archived ?? false });
  }
  get id() { return this.p.id; } get name() { return this.p.name; }
  get contact() { return this.p.contact; } get notes() { return this.p.notes; }
  get archived() { return this.p.archived; }
}
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(domain): add Supplier entity`

---

### Task 1.5: Recipe + RecipeComponent

**Files:** Create `src/domain/recipe/recipe.ts`. Test `tests/unit/domain/recipe.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { Recipe } from "@/domain/recipe/recipe";

describe("Recipe", () => {
  it("requires at least one component", () => {
    expect(() => Recipe.create({
      id: "r1", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "u1", components: [],
    })).toThrow(/at least one component/);
  });
  it("rejects duplicate child items", () => {
    expect(() => Recipe.create({
      id: "r2", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "u1",
      components: [
        { childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 },
        { childItemId: "tomato", qty: 1, unit: "kg", sortOrder: 1 },
      ],
    })).toThrow(/duplicate/i);
  });
  it("rejects yield <= 0", () => {
    expect(() => Recipe.create({
      id: "r3", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 0, yieldUnit: "L", createdBy: "u1",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    })).toThrow(/yield/);
  });
});
```

**Impl (green):**

```ts
// src/domain/recipe/recipe.ts
export interface RecipeComponent {
  childItemId: string; qty: number; unit: string; sortOrder: number;
}
export interface RecipeProps {
  id: string; parentItemId: string; version: number; isActive: boolean;
  yieldQty: number; yieldUnit: string; createdBy: string; components: RecipeComponent[];
}
export class Recipe {
  private constructor(private readonly p: RecipeProps) {}
  static create(p: RecipeProps): Recipe {
    if (p.yieldQty <= 0) throw new Error("yieldQty must be > 0");
    if (p.components.length === 0) throw new Error("Recipe must have at least one component");
    const seen = new Set<string>();
    for (const c of p.components) {
      if (seen.has(c.childItemId)) throw new Error(`Duplicate component: ${c.childItemId}`);
      seen.add(c.childItemId);
      if (c.qty <= 0) throw new Error(`Component qty must be > 0 for ${c.childItemId}`);
    }
    return new Recipe(p);
  }
  get id() { return this.p.id; } get parentItemId() { return this.p.parentItemId; }
  get version() { return this.p.version; } get isActive() { return this.p.isActive; }
  get yieldQty() { return this.p.yieldQty; } get yieldUnit() { return this.p.yieldUnit; }
  get components(): readonly RecipeComponent[] { return this.p.components; }
}
```

**Verify:** `npm run test:unit` → +3 passing.
**Commit:** `feat(domain): add Recipe and RecipeComponent`

---

### Task 1.6: Cycle detector

**Files:** Create `src/domain/recipe/cycle-detector.ts`. Test `tests/unit/domain/cycle-detector.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { detectCycle } from "@/domain/recipe/cycle-detector";

// graph: parentItemId -> [childItemId,...]
describe("detectCycle", () => {
  it("returns null when acyclic", () => {
    const g = new Map([["sauce", ["tomato", "garlic"]], ["dish", ["sauce", "pasta"]]]);
    expect(detectCycle(g, "dish")).toBeNull();
  });
  it("detects self-cycle", () => {
    const g = new Map([["sauce", ["sauce"]]]);
    expect(detectCycle(g, "sauce")).toEqual(["sauce", "sauce"]);
  });
  it("detects indirect cycle", () => {
    const g = new Map([["a", ["b"]], ["b", ["c"]], ["c", ["a"]]]);
    expect(detectCycle(g, "a")).toEqual(["a", "b", "c", "a"]);
  });
});
```

**Impl (green):**

```ts
// src/domain/recipe/cycle-detector.ts
export function detectCycle(graph: Map<string, string[]>, start: string): string[] | null {
  const path: string[] = [];
  const onPath = new Set<string>();
  function dfs(node: string): string[] | null {
    if (onPath.has(node)) return [...path, node];
    path.push(node); onPath.add(node);
    for (const child of graph.get(node) ?? []) {
      const c = dfs(child);
      if (c) return c;
    }
    path.pop(); onPath.delete(node);
    return null;
  }
  return dfs(start);
}
```

**Verify:** `npm run test:unit` → +3 passing.
**Commit:** `feat(domain): add cycle detector for recipe graph`

---

### Task 1.7: Recipe cost rollup (multi-level)

**Files:** Create `src/domain/recipe/cost-rollup.ts`. Test `tests/unit/domain/cost-rollup.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { rollupCost } from "@/domain/recipe/cost-rollup";

describe("rollupCost", () => {
  // tomato $2/kg, garlic $10/kg, marinara recipe yields 5L from 2kg tomato + 0.1kg garlic
  // raw cost for full yield = 2*200 + 0.1*1000 cents = 500 cents → per L = 100c
  it("computes per-unit cost from raw inputs", () => {
    const recipes = new Map([
      ["marinara", { yieldQty: 5, yieldUnit: "L",
        components: [
          { childItemId: "tomato", qty: 2, unit: "kg" },
          { childItemId: "garlic", qty: 0.1, unit: "kg" },
        ] }],
    ]);
    const rawCostCents = new Map([["tomato", 200n], ["garlic", 1000n]]); // per kg
    const result = rollupCost("marinara", recipes, rawCostCents);
    expect(result.perYieldUnitCents).toBe(100n);
  });
  it("recursively rolls up nested recipes", () => {
    const recipes = new Map([
      ["sauce", { yieldQty: 1, yieldUnit: "L",
        components: [{ childItemId: "tomato", qty: 1, unit: "kg" }] }],
      ["dish", { yieldQty: 1, yieldUnit: "plate",
        components: [{ childItemId: "sauce", qty: 0.2, unit: "L" }] }],
    ]);
    const raw = new Map([["tomato", 200n]]);
    // sauce = 200c/L; dish = 0.2 * 200 = 40c
    expect(rollupCost("dish", recipes, raw).perYieldUnitCents).toBe(40n);
  });
});
```

**Impl (green):**

```ts
// src/domain/recipe/cost-rollup.ts
export interface RecipeForCost {
  yieldQty: number; yieldUnit: string;
  components: { childItemId: string; qty: number; unit: string }[];
}
export interface CostResult { perYieldUnitCents: bigint; totalCents: bigint; }

export function rollupCost(
  itemId: string,
  recipes: Map<string, RecipeForCost>,
  rawCostPerUnitCents: Map<string, bigint>,
  visiting = new Set<string>()
): CostResult {
  const cached = rawCostPerUnitCents.get(itemId);
  if (cached != null) return { perYieldUnitCents: cached, totalCents: cached };
  if (visiting.has(itemId)) throw new Error(`Cycle in cost rollup at ${itemId}`);
  visiting.add(itemId);
  const r = recipes.get(itemId);
  if (!r) throw new Error(`No recipe and no raw cost for ${itemId}`);
  let total = 0n;
  for (const c of r.components) {
    const sub = rollupCost(c.childItemId, recipes, rawCostPerUnitCents, visiting);
    // assume unit conversion handled upstream; component qty is in canonical units
    total += sub.perYieldUnitCents * BigInt(Math.round(c.qty * 100)) / 100n;
  }
  visiting.delete(itemId);
  const perUnit = total / BigInt(Math.max(1, Math.round(r.yieldQty)));
  return { perYieldUnitCents: perUnit, totalCents: total };
}
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(domain): add recursive recipe cost rollup`

---

### Task 1.8: Batch entity

**Files:** Create `src/domain/batch/batch.ts`. Test `tests/unit/domain/batch.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { Batch } from "@/domain/batch/batch";

describe("Batch", () => {
  it("creates with qty_remaining = qty_initial", () => {
    const b = Batch.create({
      id: "b1", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    expect(b.qtyRemaining).toBe(5);
  });
  it("rejects expiry before prep date", () => {
    expect(() => Batch.create({
      id: "b2", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-19",
      qtyInitial: 5, preppedBy: "u1",
    })).toThrow(/expiry/);
  });
  it("consume reduces remaining", () => {
    const b = Batch.create({
      id: "b3", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    const after = b.consume(3);
    expect(after.qtyRemaining).toBe(2);
  });
  it("consume rejects over-draw", () => {
    const b = Batch.create({
      id: "b4", itemId: "marinara", prepDate: "2026-05-20", expiryDate: "2026-05-27",
      qtyInitial: 5, preppedBy: "u1",
    });
    expect(() => b.consume(6)).toThrow(/insufficient/i);
  });
});
```

**Impl (green):**

```ts
// src/domain/batch/batch.ts
export interface BatchProps {
  id: string; itemId: string; prepDate: string; expiryDate: string;
  qtyInitial: number; qtyRemaining?: number; preppedBy: string;
  recipeIdUsed?: string | null; notes?: string | null;
}
export class Batch {
  private constructor(private readonly p: Required<BatchProps>) {}
  static create(p: BatchProps): Batch {
    if (p.qtyInitial <= 0) throw new Error("qtyInitial > 0");
    if (p.expiryDate < p.prepDate) throw new Error("expiryDate must be >= prepDate");
    return new Batch({
      id: p.id, itemId: p.itemId, prepDate: p.prepDate, expiryDate: p.expiryDate,
      qtyInitial: p.qtyInitial, qtyRemaining: p.qtyRemaining ?? p.qtyInitial,
      preppedBy: p.preppedBy, recipeIdUsed: p.recipeIdUsed ?? null, notes: p.notes ?? null,
    });
  }
  consume(amount: number): Batch {
    if (amount > this.p.qtyRemaining) throw new Error("Insufficient quantity in batch");
    return new Batch({ ...this.p, qtyRemaining: this.p.qtyRemaining - amount });
  }
  get id() { return this.p.id; } get itemId() { return this.p.itemId; }
  get prepDate() { return this.p.prepDate; } get expiryDate() { return this.p.expiryDate; }
  get qtyInitial() { return this.p.qtyInitial; } get qtyRemaining() { return this.p.qtyRemaining; }
  get isEmpty() { return this.p.qtyRemaining === 0; }
}
```

**Verify:** `npm run test:unit` → +4 passing.
**Commit:** `feat(domain): add Batch entity with consume()`

---

### Task 1.9: FIFO consumer

**Files:** Create `src/domain/batch/fifo-consumer.ts`. Test `tests/unit/domain/fifo-consumer.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Batch } from "@/domain/batch/batch";

describe("consumeFifo", () => {
  it("draws from oldest batch first, then next", () => {
    const b1 = Batch.create({ id: "b1", itemId: "x", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 3, preppedBy: "u" });
    const b2 = Batch.create({ id: "b2", itemId: "x", prepDate: "2026-05-19", expiryDate: "2026-05-26", qtyInitial: 5, preppedBy: "u" });
    const { consumed, updated } = consumeFifo([b1, b2], 4);
    expect(consumed.map(c => [c.batchId, c.qty])).toEqual([["b1", 3], ["b2", 1]]);
    expect(updated.map(u => u.qtyRemaining)).toEqual([0, 4]);
  });
  it("throws when insufficient total stock", () => {
    const b1 = Batch.create({ id: "b1", itemId: "x", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 2, preppedBy: "u" });
    expect(() => consumeFifo([b1], 5)).toThrow(/insufficient/i);
  });
});
```

**Impl (green):**

```ts
// src/domain/batch/fifo-consumer.ts
import { Batch } from "./batch";
export interface ConsumeLine { batchId: string; qty: number; }
export interface ConsumeResult { consumed: ConsumeLine[]; updated: Batch[]; }

export function consumeFifo(batches: Batch[], amount: number): ConsumeResult {
  const sorted = [...batches].sort((a, b) => a.prepDate.localeCompare(b.prepDate));
  const total = sorted.reduce((s, b) => s + b.qtyRemaining, 0);
  if (total < amount) throw new Error(`Insufficient stock: have ${total}, need ${amount}`);
  let need = amount;
  const consumed: ConsumeLine[] = [];
  const updated: Batch[] = [];
  for (const b of sorted) {
    if (need === 0) { updated.push(b); continue; }
    const take = Math.min(need, b.qtyRemaining);
    consumed.push({ batchId: b.id, qty: take });
    updated.push(b.consume(take));
    need -= take;
  }
  return { consumed, updated };
}
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(domain): add FIFO batch consumer`

---

### Task 1.10: Transaction (ledger row)

**Files:** Create `src/domain/transaction/transaction.ts`. Test `tests/unit/domain/transaction.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { Transaction } from "@/domain/transaction/transaction";

describe("Transaction", () => {
  it("purchase qtyDelta must be positive", () => {
    expect(() => Transaction.create({
      id: "t1", itemId: "flour", txnType: "purchase", qtyDelta: -1, performedBy: "u", performedAt: "2026-05-20T10:00:00Z",
    })).toThrow(/positive/);
  });
  it("waste qtyDelta must be negative", () => {
    expect(() => Transaction.create({
      id: "t2", itemId: "flour", txnType: "waste", qtyDelta: 5, performedBy: "u", performedAt: "2026-05-20T10:00:00Z",
    })).toThrow(/negative/);
  });
  it("recount_adjust can be any non-zero", () => {
    const t = Transaction.create({ id: "t3", itemId: "flour", txnType: "recount_adjust", qtyDelta: -2, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" });
    expect(t.qtyDelta).toBe(-2);
  });
});
```

**Impl (green):**

```ts
// src/domain/transaction/transaction.ts
export type TxnType = "purchase" | "prep_produced" | "prep_consumed" | "waste" | "sale" | "recount_adjust" | "transfer";

export interface TxnProps {
  id: string; itemId: string; batchId?: string | null; txnType: TxnType; qtyDelta: number;
  unitCostCents?: bigint | null; supplierId?: string | null; referenceTxnId?: string | null;
  reasonCode?: string | null; notes?: string | null; performedBy: string; performedAt: string;
}

export class Transaction {
  private constructor(private readonly p: Required<TxnProps>) {}
  static create(p: TxnProps): Transaction {
    if (p.qtyDelta === 0) throw new Error("qtyDelta must be non-zero");
    const positive: TxnType[] = ["purchase", "prep_produced"];
    const negative: TxnType[] = ["prep_consumed", "waste", "sale"];
    if (positive.includes(p.txnType) && p.qtyDelta <= 0) throw new Error(`${p.txnType} requires positive qtyDelta`);
    if (negative.includes(p.txnType) && p.qtyDelta >= 0) throw new Error(`${p.txnType} requires negative qtyDelta`);
    return new Transaction({
      id: p.id, itemId: p.itemId, batchId: p.batchId ?? null, txnType: p.txnType, qtyDelta: p.qtyDelta,
      unitCostCents: p.unitCostCents ?? null, supplierId: p.supplierId ?? null,
      referenceTxnId: p.referenceTxnId ?? null, reasonCode: p.reasonCode ?? null,
      notes: p.notes ?? null, performedBy: p.performedBy, performedAt: p.performedAt,
    });
  }
  get id() { return this.p.id; } get itemId() { return this.p.itemId; }
  get txnType() { return this.p.txnType; } get qtyDelta() { return this.p.qtyDelta; }
  get batchId() { return this.p.batchId; } get unitCostCents() { return this.p.unitCostCents; }
  get supplierId() { return this.p.supplierId; } get referenceTxnId() { return this.p.referenceTxnId; }
  get performedAt() { return this.p.performedAt; }
}
```

**Verify:** `npm run test:unit` → +3 passing.
**Commit:** `feat(domain): add Transaction ledger entity`

---

### Task 1.11: Recount + Variance

**Files:** Create `src/domain/recount/recount.ts`, `src/domain/recount/variance-calculator.ts`. Test `tests/unit/domain/recount.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { computeVariances } from "@/domain/recount/variance-calculator";

describe("computeVariances", () => {
  it("variance = counted - system; emits adjustments only for non-zero variance", () => {
    const lines = [
      { itemId: "flour", systemQty: 10, countedQty: 9.5 },
      { itemId: "salt", systemQty: 2, countedQty: 2 },
      { itemId: "oil", systemQty: 4, countedQty: 5 },
    ];
    const adjustments = computeVariances(lines);
    expect(adjustments).toEqual([
      { itemId: "flour", delta: -0.5 },
      { itemId: "oil", delta: 1 },
    ]);
  });
});
```

**Impl (green):**

```ts
// src/domain/recount/variance-calculator.ts
export interface RecountLineInput { itemId: string; systemQty: number; countedQty: number; }
export interface VarianceAdjustment { itemId: string; delta: number; }

export function computeVariances(lines: RecountLineInput[]): VarianceAdjustment[] {
  const out: VarianceAdjustment[] = [];
  for (const l of lines) {
    const delta = l.countedQty - l.systemQty;
    if (delta !== 0) out.push({ itemId: l.itemId, delta });
  }
  return out;
}
```

```ts
// src/domain/recount/recount.ts
export interface RecountProps {
  id: string; startedAt: string; completedAt?: string | null;
  performedBy: string; signedOffBy?: string | null; notes?: string | null;
}
export class Recount {
  private constructor(private readonly p: Required<RecountProps>) {}
  static start(p: Pick<RecountProps, "id" | "startedAt" | "performedBy">): Recount {
    return new Recount({ id: p.id, startedAt: p.startedAt, completedAt: null,
      performedBy: p.performedBy, signedOffBy: null, notes: null });
  }
  complete(at: string, signedOffBy: string, notes?: string): Recount {
    return new Recount({ ...this.p, completedAt: at, signedOffBy, notes: notes ?? null });
  }
  get id() { return this.p.id; } get completedAt() { return this.p.completedAt; }
  get signedOffBy() { return this.p.signedOffBy; }
}
```

**Verify:** `npm run test:unit` → +1 passing.
**Commit:** `feat(domain): add Recount and variance calculator`

---

### Task 1.12: Reorder suggester

**Files:** Create `src/domain/reorder/reorder-suggester.ts`. Test `tests/unit/domain/reorder.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { suggestReorder } from "@/domain/reorder/reorder-suggester";

describe("suggestReorder", () => {
  it("returns items below reorder_min grouped by supplier with target qty", () => {
    const items = [
      { id: "flour", name: "Flour", preferredSupplierId: "sysco", reorderMin: 5, reorderMax: 20, onHand: 3 },
      { id: "salt", name: "Salt", preferredSupplierId: "sysco", reorderMin: 1, reorderMax: 5, onHand: 4 },
      { id: "oil", name: "Oil", preferredSupplierId: "us-foods", reorderMin: 2, reorderMax: 10, onHand: 0 },
    ];
    const out = suggestReorder(items);
    expect(out).toEqual([
      { supplierId: "sysco", lines: [{ itemId: "flour", qty: 17 }] },
      { supplierId: "us-foods", lines: [{ itemId: "oil", qty: 10 }] },
    ]);
  });
});
```

**Impl (green):**

```ts
// src/domain/reorder/reorder-suggester.ts
export interface ReorderItem {
  id: string; name: string;
  preferredSupplierId: string | null;
  reorderMin: number | null; reorderMax: number | null;
  onHand: number;
}
export interface ReorderLine { itemId: string; qty: number; }
export interface ReorderSuggestion { supplierId: string | null; lines: ReorderLine[]; }

export function suggestReorder(items: ReorderItem[]): ReorderSuggestion[] {
  const grouped = new Map<string | null, ReorderLine[]>();
  for (const i of items) {
    if (i.reorderMin == null || i.onHand >= i.reorderMin) continue;
    const target = i.reorderMax ?? i.reorderMin;
    const qty = target - i.onHand;
    const key = i.preferredSupplierId;
    const arr = grouped.get(key) ?? [];
    arr.push({ itemId: i.id, qty });
    grouped.set(key, arr);
  }
  return [...grouped.entries()].map(([supplierId, lines]) => ({ supplierId, lines }));
}
```

**Verify:** `npm run test:unit` → +1 passing.
**Commit:** `feat(domain): add reorder suggester`

---

### Task 1.13: Port interfaces

**Files:** Create `src/ports/item-repository.ts`, `recipe-repository.ts`, `batch-repository.ts`, `transaction-ledger.ts`, `supplier-repository.ts`, `profile-repository.ts`.

- [x] **Step 1: Write interfaces** (no tests — pure type definitions; integration tests in M4 exercise them).

```ts
// src/ports/item-repository.ts
import type { Item } from "@/domain/item/item";
export interface ItemRepository {
  findById(id: string): Promise<Item | null>;
  findAll(opts?: { includeArchived?: boolean }): Promise<Item[]>;
  save(item: Item): Promise<void>;
  onHand(itemId: string): Promise<number>;
}
```

```ts
// src/ports/recipe-repository.ts
import type { Recipe } from "@/domain/recipe/recipe";
export interface RecipeRepository {
  findActiveByItem(parentItemId: string): Promise<Recipe | null>;
  findById(id: string): Promise<Recipe | null>;
  save(recipe: Recipe): Promise<void>;
  publishVersion(parentItemId: string, newRecipe: Recipe): Promise<void>;
  buildGraph(): Promise<Map<string, string[]>>; // parentItemId -> [childItemId...]
}
```

```ts
// src/ports/batch-repository.ts
import type { Batch } from "@/domain/batch/batch";
export interface BatchRepository {
  findAvailableByItem(itemId: string): Promise<Batch[]>;
  save(batch: Batch): Promise<void>;
  update(batch: Batch): Promise<void>;
  expiringWithin(days: number): Promise<Batch[]>;
}
```

```ts
// src/ports/transaction-ledger.ts
import type { Transaction } from "@/domain/transaction/transaction";
export interface TransactionLedger {
  append(txns: Transaction[]): Promise<void>;       // atomic batch insert
  forItem(itemId: string, since?: string): Promise<Transaction[]>;
  unitCostCentsFor(itemId: string): Promise<bigint | null>; // latest purchase price
}
```

```ts
// src/ports/supplier-repository.ts
import type { Supplier } from "@/domain/supplier/supplier";
export interface SupplierRepository {
  findById(id: string): Promise<Supplier | null>;
  findAll(): Promise<Supplier[]>;
  save(s: Supplier): Promise<void>;
}
```

```ts
// src/ports/profile-repository.ts
export interface Profile { userId: string; fullName: string; role: "owner" | "lead" | "staff"; pinHash: string | null; active: boolean; }
export interface ProfileRepository {
  findByUserId(userId: string): Promise<Profile | null>;
  findByPin(pinPlaintext: string): Promise<Profile | null>; // verifies via argon2
  list(): Promise<Profile[]>;
  save(p: Profile): Promise<void>;
}
```

- [x] **Step 2: Verify typecheck**

```bash
npm run typecheck
```

Expected: 0 errors.

- [x] **Step 3: Commit**

```bash
git add src/ports/
git commit -m "feat(ports): define repository and ledger interfaces"
```

---

### Task 1.14: In-memory adapters for tests

**Files:** Create `tests/fixtures/in-memory/` with one file per port: `item-repository.ts`, `recipe-repository.ts`, `batch-repository.ts`, `transaction-ledger.ts`, `supplier-repository.ts`, `profile-repository.ts`, `clock.ts`, `id-generator.ts`. Plus `tests/unit/in-memory/contracts.test.ts`.

- [x] **Step 1: Write contract tests that any adapter must satisfy** — write this once now; reuse for real Supabase adapter tests in M4.

```ts
// tests/unit/in-memory/contracts.test.ts (excerpt)
import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { Item } from "@/domain/item/item";
import { Transaction } from "@/domain/transaction/transaction";

describe("InMemoryItemRepository", () => {
  let repo: InMemoryItemRepository;
  beforeEach(() => { repo = new InMemoryItemRepository(); });
  it("save then findById", async () => {
    await repo.save(Item.create({ id: "i1", name: "X", category: "raw", unit: "g" }));
    const got = await repo.findById("i1");
    expect(got?.name).toBe("X");
  });
});

describe("InMemoryTransactionLedger", () => {
  it("on-hand = sum of qtyDelta", async () => {
    const l = new InMemoryTransactionLedger();
    await l.append([
      Transaction.create({ id: "t1", itemId: "i1", txnType: "purchase", qtyDelta: 10, performedBy: "u", performedAt: "2026-05-20T10:00:00Z" }),
      Transaction.create({ id: "t2", itemId: "i1", txnType: "waste", qtyDelta: -3, performedBy: "u", performedAt: "2026-05-20T11:00:00Z" }),
    ]);
    const txns = await l.forItem("i1");
    expect(txns.reduce((s, t) => s + t.qtyDelta, 0)).toBe(7);
  });
});
```

- [x] **Step 2: Implement in-memory adapters** — one per port. Pattern (apply to all):

```ts
// tests/fixtures/in-memory/item-repository.ts
import { ItemRepository } from "@/ports/item-repository";
import { Item } from "@/domain/item/item";
export class InMemoryItemRepository implements ItemRepository {
  private items = new Map<string, Item>();
  private stock = new Map<string, number>();
  async findById(id: string) { return this.items.get(id) ?? null; }
  async findAll(opts?: { includeArchived?: boolean }) {
    return [...this.items.values()].filter(i => opts?.includeArchived || !i.archived);
  }
  async save(i: Item) { this.items.set(i.id, i); }
  async onHand(id: string) { return this.stock.get(id) ?? 0; }
  // test helper:
  setStock(id: string, n: number) { this.stock.set(id, n); }
}
```

```ts
// tests/fixtures/in-memory/transaction-ledger.ts
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Transaction } from "@/domain/transaction/transaction";
export class InMemoryTransactionLedger implements TransactionLedger {
  public txns: Transaction[] = [];
  async append(t: Transaction[]) { this.txns.push(...t); }
  async forItem(id: string, since?: string) {
    return this.txns.filter(t => t.itemId === id && (!since || t.performedAt >= since));
  }
  async unitCostCentsFor(id: string) {
    const purchases = this.txns.filter(t => t.itemId === id && t.txnType === "purchase" && t.unitCostCents != null);
    if (purchases.length === 0) return null;
    return purchases[purchases.length - 1].unitCostCents!;
  }
}
```

(Apply the same shape to `batch-repository`, `recipe-repository`, `supplier-repository`, `profile-repository`, plus deterministic `clock` and `id-generator` fixtures returning pre-seeded values.)

- [x] **Step 3: Verify**

```bash
npm run test:unit
```

Expected: all green, ~30+ passing tests.

- [x] **Step 4: Commit**

```bash
git add tests/fixtures/in-memory/ tests/unit/in-memory/
git commit -m "test: add in-memory port adapters + contract tests"
```

---

## M2 — Application Use Cases

Use cases orchestrate domain + ports. They take dependencies via constructor (DI). Each use case has a Zod input schema (in `src/lib/zod-schemas/`).

### Task 2.1: LogPurchase

**Files:** Create `src/application/log-purchase.ts`, `src/lib/zod-schemas/log-purchase.ts`. Test `tests/unit/application/log-purchase.test.ts`.

**Test (red):**

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { LogPurchase } from "@/application/log-purchase";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";

describe("LogPurchase", () => {
  let items: InMemoryItemRepository, ledger: InMemoryTransactionLedger, uc: LogPurchase;
  beforeEach(async () => {
    items = new InMemoryItemRepository();
    ledger = new InMemoryTransactionLedger();
    uc = new LogPurchase(items, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
  });
  it("appends a positive purchase txn with unit cost", async () => {
    const r = await uc.execute({ itemId: "flour", qty: 5000, unitCostCents: 200n, supplierId: "s1", performedBy: "u1" });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(1);
    expect(ledger.txns[0].qtyDelta).toBe(5000);
    expect(ledger.txns[0].unitCostCents).toBe(200n);
  });
  it("rejects unknown item", async () => {
    const r = await uc.execute({ itemId: "ghost", qty: 1, unitCostCents: 1n, supplierId: null, performedBy: "u1" });
    expect(r._tag).toBe("err");
  });
});
```

**Impl (green):**

```ts
// src/application/log-purchase.ts
import { ItemRepository } from "@/ports/item-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { Result, ok, err } from "@/lib/result";

export interface LogPurchaseInput {
  itemId: string; qty: number; unitCostCents: bigint;
  supplierId: string | null; performedBy: string; notes?: string;
}

export class LogPurchase {
  constructor(
    private items: ItemRepository,
    private ledger: TransactionLedger,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}
  async execute(input: LogPurchaseInput): Promise<Result<{ txnId: string }, string>> {
    const item = await this.items.findById(input.itemId);
    if (!item) return err(`Unknown item: ${input.itemId}`);
    const txn = Transaction.create({
      id: this.ids.uuid(), itemId: input.itemId, txnType: "purchase",
      qtyDelta: input.qty, unitCostCents: input.unitCostCents, supplierId: input.supplierId,
      notes: input.notes ?? null, performedBy: input.performedBy,
      performedAt: this.clock.now().toISOString(),
    });
    await this.ledger.append([txn]);
    return ok({ txnId: txn.id });
  }
}
```

```ts
// src/lib/zod-schemas/log-purchase.ts
import { z } from "zod";
export const LogPurchaseSchema = z.object({
  itemId: z.string().uuid(),
  qty: z.number().positive(),
  unitCostCents: z.bigint().positive(),
  supplierId: z.string().uuid().nullable(),
  notes: z.string().max(500).optional(),
});
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(application): add LogPurchase use case`

---

### Task 2.2: LogWaste

**Files:** Create `src/application/log-waste.ts`, `src/lib/zod-schemas/log-waste.ts`. Test `tests/unit/application/log-waste.test.ts`.

**Test (red):**

```ts
// requires reasonCode; appends negative txn; for prep items, consumes FIFO across batches.
import { describe, it, expect, beforeEach } from "vitest";
import { LogWaste } from "@/application/log-waste";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryBatchRepository } from "../../fixtures/in-memory/batch-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";
import { Batch } from "@/domain/batch/batch";

describe("LogWaste", () => {
  it("raw item waste appends single negative txn", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    items.setStock("flour", 1000);
    const ledger = new InMemoryTransactionLedger();
    const batches = new InMemoryBatchRepository();
    const uc = new LogWaste(items, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    const r = await uc.execute({ itemId: "flour", qty: 100, reasonCode: "spoilage", performedBy: "u" });
    expect(r._tag).toBe("ok");
    expect(ledger.txns[0].qtyDelta).toBe(-100);
  });

  it("prep item waste consumes FIFO across batches", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "sauce", name: "Sauce", category: "prep", unit: "L", shelfLifeDays: 7 }));
    const batches = new InMemoryBatchRepository();
    await batches.save(Batch.create({ id: "b1", itemId: "sauce", prepDate: "2026-05-18", expiryDate: "2026-05-25", qtyInitial: 2, preppedBy: "u" }));
    await batches.save(Batch.create({ id: "b2", itemId: "sauce", prepDate: "2026-05-19", expiryDate: "2026-05-26", qtyInitial: 3, preppedBy: "u" }));
    const ledger = new InMemoryTransactionLedger();
    const uc = new LogWaste(items, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    const r = await uc.execute({ itemId: "sauce", qty: 4, reasonCode: "spoilage", performedBy: "u" });
    expect(r._tag).toBe("ok");
    // Two waste txns: -2 from b1, -2 from b2
    expect(ledger.txns.map(t => [t.batchId, t.qtyDelta])).toEqual([["b1", -2], ["b2", -2]]);
  });
});
```

**Impl (green):**

```ts
// src/application/log-waste.ts
import { ItemRepository } from "@/ports/item-repository";
import { BatchRepository } from "@/ports/batch-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Result, ok, err } from "@/lib/result";

export interface LogWasteInput {
  itemId: string; qty: number; reasonCode: string; performedBy: string; notes?: string;
}

export class LogWaste {
  constructor(
    private items: ItemRepository, private batches: BatchRepository,
    private ledger: TransactionLedger, private clock: Clock, private ids: IdGenerator,
  ) {}
  async execute(input: LogWasteInput): Promise<Result<void, string>> {
    const item = await this.items.findById(input.itemId);
    if (!item) return err(`Unknown item: ${input.itemId}`);
    const at = this.clock.now().toISOString();
    if (item.category === "prep" || item.category === "finished") {
      const available = await this.batches.findAvailableByItem(input.itemId);
      const { consumed, updated } = consumeFifo(available, input.qty);
      const txns = consumed.map(c => Transaction.create({
        id: this.ids.uuid(), itemId: input.itemId, batchId: c.batchId, txnType: "waste",
        qtyDelta: -c.qty, reasonCode: input.reasonCode, notes: input.notes ?? null,
        performedBy: input.performedBy, performedAt: at,
      }));
      await this.ledger.append(txns);
      for (const b of updated) await this.batches.update(b);
    } else {
      const txn = Transaction.create({
        id: this.ids.uuid(), itemId: input.itemId, txnType: "waste",
        qtyDelta: -input.qty, reasonCode: input.reasonCode, notes: input.notes ?? null,
        performedBy: input.performedBy, performedAt: at,
      });
      await this.ledger.append([txn]);
    }
    return ok(undefined);
  }
}
```

```ts
// src/lib/zod-schemas/log-waste.ts
import { z } from "zod";
export const LogWasteSchema = z.object({
  itemId: z.string().uuid(),
  qty: z.number().positive(),
  reasonCode: z.enum(["spoilage", "prep-error", "overproduction", "drop", "comp", "contamination"]),
  notes: z.string().max(500).optional(),
});
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(application): add LogWaste with FIFO for prep items`

---

### Task 2.3: PrepBatch (produces batch + consumes raw via active recipe)

**Files:** Create `src/application/prep-batch.ts`, `src/lib/zod-schemas/prep-batch.ts`. Test `tests/unit/application/prep-batch.test.ts`.

**Test (red):**

```ts
// Leads/Staff log "I made N units of marinara". System looks up Owner's active recipe
// for marinara, scales components to N, FIFO-consumes raw, and creates a new batch.

import { describe, it, expect, beforeEach } from "vitest";
import { PrepBatch } from "@/application/prep-batch";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryRecipeRepository } from "../../fixtures/in-memory/recipe-repository";
import { InMemoryBatchRepository } from "../../fixtures/in-memory/batch-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";
import { Recipe } from "@/domain/recipe/recipe";

describe("PrepBatch", () => {
  it("creates a batch and emits prep_produced + prep_consumed txns", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "marinara", name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 }));
    await items.save(Item.create({ id: "tomato", name: "Tomato", category: "raw", unit: "kg" }));
    items.setStock("tomato", 10);

    const recipes = new InMemoryRecipeRepository();
    await recipes.save(Recipe.create({
      id: "rec1", parentItemId: "marinara", version: 1, isActive: true,
      yieldQty: 5, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 2, unit: "kg", sortOrder: 0 }],
    }));

    const batches = new InMemoryBatchRepository();
    const ledger = new InMemoryTransactionLedger();
    const uc = new PrepBatch(items, recipes, batches, ledger, new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());

    const r = await uc.execute({ itemId: "marinara", batchSize: 10, preppedBy: "lead1" });

    expect(r._tag).toBe("ok");
    // 10L produced (2x recipe yield) → consumes 4kg tomato
    expect(ledger.txns.find(t => t.txnType === "prep_produced")?.qtyDelta).toBe(10);
    expect(ledger.txns.find(t => t.txnType === "prep_consumed" && t.itemId === "tomato")?.qtyDelta).toBe(-4);
    const stored = await batches.findAvailableByItem("marinara");
    expect(stored).toHaveLength(1);
    expect(stored[0].qtyInitial).toBe(10);
  });

  it("fails if no active recipe", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "marinara", name: "Marinara", category: "prep", unit: "L", shelfLifeDays: 7 }));
    const uc = new PrepBatch(items, new InMemoryRecipeRepository(), new InMemoryBatchRepository(), new InMemoryTransactionLedger(), new FixedClock("2026-05-20T10:00:00Z"), new SeqIdGenerator());
    const r = await uc.execute({ itemId: "marinara", batchSize: 5, preppedBy: "lead1" });
    expect(r._tag).toBe("err");
  });
});
```

**Impl (green):**

```ts
// src/application/prep-batch.ts
import { ItemRepository } from "@/ports/item-repository";
import { RecipeRepository } from "@/ports/recipe-repository";
import { BatchRepository } from "@/ports/batch-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Batch } from "@/domain/batch/batch";
import { Transaction } from "@/domain/transaction/transaction";
import { consumeFifo } from "@/domain/batch/fifo-consumer";
import { Result, ok, err } from "@/lib/result";

export interface PrepBatchInput {
  itemId: string; batchSize: number; preppedBy: string; notes?: string;
}

export class PrepBatch {
  constructor(
    private items: ItemRepository, private recipes: RecipeRepository,
    private batches: BatchRepository, private ledger: TransactionLedger,
    private clock: Clock, private ids: IdGenerator,
  ) {}
  async execute(input: PrepBatchInput): Promise<Result<{ batchId: string }, string>> {
    const parent = await this.items.findById(input.itemId);
    if (!parent) return err(`Unknown item: ${input.itemId}`);
    if (parent.category !== "prep" && parent.category !== "finished") return err("Item is not preppable");
    if (parent.shelfLifeDays == null) return err("Missing shelf life on prep item");

    const recipe = await this.recipes.findActiveByItem(input.itemId);
    if (!recipe) return err(`No active recipe for ${input.itemId}`);

    const scale = input.batchSize / recipe.yieldQty;
    const at = this.clock.now();
    const today = at.toISOString().slice(0, 10);
    const expiry = new Date(at.getTime() + parent.shelfLifeDays * 24 * 3600 * 1000)
      .toISOString().slice(0, 10);

    // Create new batch
    const newBatch = Batch.create({
      id: this.ids.uuid(), itemId: input.itemId,
      prepDate: today, expiryDate: expiry,
      qtyInitial: input.batchSize, preppedBy: input.preppedBy,
      recipeIdUsed: recipe.id, notes: input.notes ?? null,
    });

    // Build txns: 1 produced + N consumed
    const produced = Transaction.create({
      id: this.ids.uuid(), itemId: input.itemId, batchId: newBatch.id,
      txnType: "prep_produced", qtyDelta: input.batchSize,
      performedBy: input.preppedBy, performedAt: at.toISOString(),
    });

    const consumedTxns: Transaction[] = [];
    for (const comp of recipe.components) {
      const needed = comp.qty * scale;
      const child = await this.items.findById(comp.childItemId);
      if (!child) return err(`Recipe references unknown item: ${comp.childItemId}`);
      if (child.category === "prep" || child.category === "finished") {
        // FIFO across child batches
        const avail = await this.batches.findAvailableByItem(comp.childItemId);
        const { consumed, updated } = consumeFifo(avail, needed);
        for (const c of consumed) {
          consumedTxns.push(Transaction.create({
            id: this.ids.uuid(), itemId: comp.childItemId, batchId: c.batchId,
            txnType: "prep_consumed", qtyDelta: -c.qty, referenceTxnId: produced.id,
            performedBy: input.preppedBy, performedAt: at.toISOString(),
          }));
        }
        for (const b of updated) await this.batches.update(b);
      } else {
        // raw or supply: single consumed txn
        consumedTxns.push(Transaction.create({
          id: this.ids.uuid(), itemId: comp.childItemId,
          txnType: "prep_consumed", qtyDelta: -needed, referenceTxnId: produced.id,
          performedBy: input.preppedBy, performedAt: at.toISOString(),
        }));
      }
    }

    await this.batches.save(newBatch);
    await this.ledger.append([produced, ...consumedTxns]);
    return ok({ batchId: newBatch.id });
  }
}
```

```ts
// src/lib/zod-schemas/prep-batch.ts
import { z } from "zod";
export const PrepBatchSchema = z.object({
  itemId: z.string().uuid(),
  batchSize: z.number().positive(),
  notes: z.string().max(500).optional(),
});
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(application): add PrepBatch with recipe-driven FIFO consumption`

---

### Task 2.4: PublishRecipeVersion

**Files:** Create `src/application/publish-recipe-version.ts`. Test `tests/unit/application/publish-recipe-version.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { PublishRecipeVersion } from "@/application/publish-recipe-version";
import { InMemoryRecipeRepository } from "../../fixtures/in-memory/recipe-repository";
import { Recipe } from "@/domain/recipe/recipe";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";

describe("PublishRecipeVersion", () => {
  it("creates v2, deactivates v1, rejects cycles", async () => {
    const repo = new InMemoryRecipeRepository();
    await repo.save(Recipe.create({
      id: "r1", parentItemId: "sauce", version: 1, isActive: true,
      yieldQty: 1, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 1, unit: "kg", sortOrder: 0 }],
    }));
    const uc = new PublishRecipeVersion(repo, new SeqIdGenerator());
    const result = await uc.execute({
      parentItemId: "sauce", yieldQty: 1, yieldUnit: "L", createdBy: "owner",
      components: [{ childItemId: "tomato", qty: 1.2, unit: "kg", sortOrder: 0 }],
    });
    expect(result._tag).toBe("ok");
    const active = await repo.findActiveByItem("sauce");
    expect(active?.version).toBe(2);
  });

  it("rejects cycle (recipe references itself transitively)", async () => {
    const repo = new InMemoryRecipeRepository();
    await repo.save(Recipe.create({
      id: "rA", parentItemId: "A", version: 1, isActive: true,
      yieldQty: 1, yieldUnit: "u", createdBy: "o",
      components: [{ childItemId: "B", qty: 1, unit: "u", sortOrder: 0 }],
    }));
    const uc = new PublishRecipeVersion(repo, new SeqIdGenerator());
    const result = await uc.execute({
      parentItemId: "B", yieldQty: 1, yieldUnit: "u", createdBy: "o",
      components: [{ childItemId: "A", qty: 1, unit: "u", sortOrder: 0 }],
    });
    expect(result._tag).toBe("err");
  });
});
```

**Impl (green):**

```ts
// src/application/publish-recipe-version.ts
import { RecipeRepository } from "@/ports/recipe-repository";
import { IdGenerator } from "@/ports/id-generator";
import { Recipe, RecipeComponent } from "@/domain/recipe/recipe";
import { detectCycle } from "@/domain/recipe/cycle-detector";
import { Result, ok, err } from "@/lib/result";

export interface PublishInput {
  parentItemId: string; yieldQty: number; yieldUnit: string; createdBy: string;
  components: RecipeComponent[];
}

export class PublishRecipeVersion {
  constructor(private recipes: RecipeRepository, private ids: IdGenerator) {}
  async execute(input: PublishInput): Promise<Result<{ recipeId: string }, string>> {
    // Build hypothetical graph including this new edge set, then check for cycle
    const graph = await this.recipes.buildGraph();
    graph.set(input.parentItemId, input.components.map(c => c.childItemId));
    const cycle = detectCycle(graph, input.parentItemId);
    if (cycle) return err(`Recipe cycle: ${cycle.join(" -> ")}`);

    const existing = await this.recipes.findActiveByItem(input.parentItemId);
    const nextVersion = existing ? existing.version + 1 : 1;
    const newRecipe = Recipe.create({
      id: this.ids.uuid(), parentItemId: input.parentItemId, version: nextVersion,
      isActive: true, yieldQty: input.yieldQty, yieldUnit: input.yieldUnit,
      createdBy: input.createdBy, components: input.components,
    });
    await this.recipes.publishVersion(input.parentItemId, newRecipe);
    return ok({ recipeId: newRecipe.id });
  }
}
```

**Verify:** `npm run test:unit` → +2 passing.
**Commit:** `feat(application): add PublishRecipeVersion with cycle check`

---

### Task 2.5: StartRecount + CompleteRecount

**Files:** Create `src/application/start-recount.ts`, `src/application/complete-recount.ts`. Tests: `tests/unit/application/recount.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { StartRecount } from "@/application/start-recount";
import { CompleteRecount } from "@/application/complete-recount";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { InMemoryRecountRepository } from "../../fixtures/in-memory/recount-repository";
import { InMemoryTransactionLedger } from "../../fixtures/in-memory/transaction-ledger";
import { FixedClock } from "../../fixtures/in-memory/clock";
import { SeqIdGenerator } from "../../fixtures/in-memory/id-generator";
import { Item } from "@/domain/item/item";

describe("Recount flow", () => {
  it("start creates a recount; complete emits one recount_adjust txn per non-zero variance", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g" }));
    items.setStock("flour", 10);
    const recounts = new InMemoryRecountRepository();
    const ledger = new InMemoryTransactionLedger();
    const ids = new SeqIdGenerator();
    const clock = new FixedClock("2026-05-20T10:00:00Z");

    const start = new StartRecount(recounts, clock, ids);
    const s = await start.execute({ performedBy: "lead1" });
    expect(s._tag).toBe("ok");
    const recountId = s._tag === "ok" ? s.value.recountId : "";

    const complete = new CompleteRecount(items, recounts, ledger, clock, ids);
    const r = await complete.execute({
      recountId, signedOffBy: "owner",
      lines: [{ itemId: "flour", countedQty: 9 }],
    });
    expect(r._tag).toBe("ok");
    expect(ledger.txns).toHaveLength(1);
    expect(ledger.txns[0].txnType).toBe("recount_adjust");
    expect(ledger.txns[0].qtyDelta).toBe(-1);
  });
});
```

**Impl (green):**

```ts
// src/application/start-recount.ts
import { RecountRepository } from "@/ports/recount-repository";  // create alongside others
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Recount } from "@/domain/recount/recount";
import { Result, ok } from "@/lib/result";

export class StartRecount {
  constructor(private recounts: RecountRepository, private clock: Clock, private ids: IdGenerator) {}
  async execute(input: { performedBy: string }): Promise<Result<{ recountId: string }, string>> {
    const r = Recount.start({ id: this.ids.uuid(), startedAt: this.clock.now().toISOString(), performedBy: input.performedBy });
    await this.recounts.save(r);
    return ok({ recountId: r.id });
  }
}
```

```ts
// src/application/complete-recount.ts
import { ItemRepository } from "@/ports/item-repository";
import { RecountRepository } from "@/ports/recount-repository";
import { TransactionLedger } from "@/ports/transaction-ledger";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Transaction } from "@/domain/transaction/transaction";
import { computeVariances } from "@/domain/recount/variance-calculator";
import { Result, ok, err } from "@/lib/result";

export interface CompleteRecountInput {
  recountId: string; signedOffBy: string;
  lines: { itemId: string; countedQty: number }[];
}

export class CompleteRecount {
  constructor(
    private items: ItemRepository, private recounts: RecountRepository,
    private ledger: TransactionLedger, private clock: Clock, private ids: IdGenerator,
  ) {}
  async execute(input: CompleteRecountInput): Promise<Result<void, string>> {
    const r = await this.recounts.findById(input.recountId);
    if (!r) return err(`Recount not found: ${input.recountId}`);
    if (r.completedAt) return err("Recount already completed");

    const enriched = await Promise.all(input.lines.map(async l => {
      const onHand = await this.items.onHand(l.itemId);
      return { itemId: l.itemId, systemQty: onHand, countedQty: l.countedQty };
    }));

    const adjustments = computeVariances(enriched);
    const at = this.clock.now().toISOString();
    const txns = adjustments.map(a => Transaction.create({
      id: this.ids.uuid(), itemId: a.itemId, txnType: "recount_adjust",
      qtyDelta: a.delta, performedBy: input.signedOffBy, performedAt: at,
      notes: `Recount ${input.recountId}`,
    }));
    await this.ledger.append(txns);

    const completed = r.complete(at, input.signedOffBy);
    await this.recounts.save(completed);
    return ok(undefined);
  }
}
```

> Note: this task introduces a new port `RecountRepository` — add it to `src/ports/recount-repository.ts` with `findById`, `save`. Add corresponding in-memory adapter.

**Verify:** `npm run test:unit` → +1 passing.
**Commit:** `feat(application): add StartRecount and CompleteRecount`

---

### Task 2.6: SuggestReorder use case

**Files:** Create `src/application/suggest-reorder.ts`. Test `tests/unit/application/suggest-reorder.test.ts`.

**Test (red):**

```ts
import { describe, it, expect } from "vitest";
import { SuggestReorder } from "@/application/suggest-reorder";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { Item } from "@/domain/item/item";

describe("SuggestReorder", () => {
  it("returns suggestions grouped by supplier", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g", preferredSupplierId: "sysco", reorderMin: 5, reorderMax: 20 }));
    items.setStock("flour", 2);
    const uc = new SuggestReorder(items);
    const r = await uc.execute();
    expect(r._tag).toBe("ok");
    if (r._tag === "ok") expect(r.value).toEqual([{ supplierId: "sysco", lines: [{ itemId: "flour", qty: 18 }] }]);
  });
});
```

**Impl (green):**

```ts
// src/application/suggest-reorder.ts
import { ItemRepository } from "@/ports/item-repository";
import { suggestReorder } from "@/domain/reorder/reorder-suggester";
import { Result, ok } from "@/lib/result";

export class SuggestReorder {
  constructor(private items: ItemRepository) {}
  async execute(): Promise<Result<ReturnType<typeof suggestReorder>, never>> {
    const all = await this.items.findAll();
    const enriched = await Promise.all(all.map(async i => ({
      id: i.id, name: i.name, preferredSupplierId: null as string | null,  // populated below
      reorderMin: i.reorderMin, reorderMax: i.reorderMax,
      onHand: await this.items.onHand(i.id),
    })));
    // populate supplier ids from items (not exposed on entity; add getter or extend port query)
    // For brevity here, assume ItemRepository.findAll returns items including preferredSupplierId via a richer DTO in M4.
    return ok(suggestReorder(enriched));
  }
}
```

> NOTE: the in-memory `findAll` should be extended to return the `preferredSupplierId`. Update `ItemRepository` and the in-memory adapter to expose this getter on the Item entity (add `get preferredSupplierId()`), then thread it through.

**Verify:** `npm run test:unit` → +1 passing.
**Commit:** `feat(application): add SuggestReorder`

---

### Task 2.7: Reports — stock, waste, COGS, variance

**Files:** Create `src/application/reports/stock-report.ts`, `waste-report.ts`, `cogs-report.ts`, `variance-report.ts`. Test `tests/unit/application/reports.test.ts`.

**Test (red):** one focused test per report (4 total). Each test seeds the in-memory ledger, runs the report, asserts the shape.

```ts
// excerpt — apply same pattern for each report
import { describe, it, expect } from "vitest";
import { StockReport } from "@/application/reports/stock-report";
import { InMemoryItemRepository } from "../../fixtures/in-memory/item-repository";
import { Item } from "@/domain/item/item";

describe("StockReport", () => {
  it("returns on-hand + alert flag for items below reorderMin", async () => {
    const items = new InMemoryItemRepository();
    await items.save(Item.create({ id: "flour", name: "Flour", category: "raw", unit: "g", reorderMin: 5 }));
    items.setStock("flour", 3);
    const r = await new StockReport(items).run();
    expect(r.rows[0]).toMatchObject({ itemId: "flour", onHand: 3, belowReorderMin: true });
  });
});
```

**Impl (green):** each report has a `.run()` returning `{ rows: ReportRow[] }`. Use the ledger to derive on-hand or aggregate waste/cogs/variance over a given date range.

```ts
// src/application/reports/stock-report.ts
import { ItemRepository } from "@/ports/item-repository";
export interface StockRow { itemId: string; name: string; onHand: number; reorderMin: number | null; belowReorderMin: boolean; }
export class StockReport {
  constructor(private items: ItemRepository) {}
  async run(): Promise<{ rows: StockRow[] }> {
    const all = await this.items.findAll();
    const rows = await Promise.all(all.map(async i => ({
      itemId: i.id, name: i.name, onHand: await this.items.onHand(i.id),
      reorderMin: i.reorderMin,
      belowReorderMin: i.reorderMin != null && (await this.items.onHand(i.id)) < i.reorderMin,
    })));
    return { rows };
  }
}
```

Apply same shape for the other three:
- `WasteReport.run(rangeStart, rangeEnd)` → group `waste` txns by `(itemId, reasonCode)`, sum `qtyDelta`, value via last purchase cost.
- `CogsReport.run(rangeStart, rangeEnd)` → for each `prep_produced` batch in range, multiply `batchSize` by `rollupCost(...)` to get COGS.
- `VarianceReport.run(rangeStart, rangeEnd)` → list `recount_adjust` txns with itemId, delta, value.

**Verify:** `npm run test:unit` → +4 passing.
**Commit:** `feat(application): add four report use cases`

---

### Task 2.8: M2 milestone gate

- [x] **Step 1: Run full unit suite**

```bash
npm run test:coverage
```

Expected: coverage thresholds met on `src/domain/` and `src/application/` (≥90% lines).

- [x] **Step 2: Tag the milestone**

```bash
git tag m2-domain-complete
```

- [x] **Step 3: Manual checkpoint**

At this point the entire domain + use-case logic runs without any database. Pause here to verify the logic is correct before adding persistence.

---

## M3 — Database

Each migration is a single forward-only SQL file. Apply via Supabase CLI. Test by applying to a fresh local DB.

### Task 3.1: Init Supabase locally

**Files:** Create `supabase/config.toml` via init.

- [x] **Step 1: Install Supabase CLI** (skip if installed)

```bash
npm install -D supabase
```

- [x] **Step 2: Initialize**

```bash
npx supabase init
npx supabase start
```

Note the printed `service_role` and `anon` keys; copy to `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon>
SUPABASE_SERVICE_ROLE_KEY=<service_role>
```

Create `.env.example` mirroring without values.

- [x] **Step 3: Commit**

```bash
git add supabase/ .env.example
git commit -m "chore: initialise local supabase project"
```

---

### Task 3.2: Migration 0001 — enums + profiles

**Files:** Create `supabase/migrations/20260520000001_enums_profiles.sql`.

- [x] **Step 1: Write migration**

```sql
CREATE TYPE user_role AS ENUM ('owner', 'lead', 'staff');

CREATE TABLE profiles (
  user_id     uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  full_name   text NOT NULL,
  role        user_role NOT NULL,
  pin_hash    text,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION auth_role() RETURNS user_role
  LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE user_id = auth.uid();
$$;
```

- [x] **Step 2: Apply + verify**

```bash
npx supabase db reset
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -c "\d profiles"
```

- [x] **Step 3: Commit**

```bash
git add supabase/migrations/
git commit -m "feat(db): profiles, user_role enum, auth_role() helper"
```

---

### Task 3.3: Migration 0002 — suppliers, items, unit_conversions

**Files:** Create `supabase/migrations/20260520000002_items_suppliers.sql`.

```sql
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
  unit                  text NOT NULL,
  preferred_supplier_id uuid REFERENCES suppliers,
  reorder_min           numeric,
  reorder_max           numeric,
  shelf_life_days       integer,
  archived              boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (reorder_max IS NULL OR reorder_min IS NULL OR reorder_max >= reorder_min),
  CHECK (category NOT IN ('prep','finished') OR shelf_life_days IS NOT NULL)
);

CREATE TABLE unit_conversions (
  item_id    uuid REFERENCES items ON DELETE CASCADE,
  from_unit  text NOT NULL,
  to_unit    text NOT NULL,
  factor     numeric NOT NULL CHECK (factor > 0),
  PRIMARY KEY (item_id, from_unit, to_unit)
);

CREATE INDEX items_active_idx ON items(category) WHERE archived = false;
```

Apply + commit as in 3.2.

**Commit:** `feat(db): items, suppliers, unit_conversions`

---

### Task 3.4: Migration 0003 — recipes + cycle trigger

**Files:** Create `supabase/migrations/20260520000003_recipes.sql`.

```sql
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

-- Cycle-detection trigger: rejects any insert that would create a cycle
-- in the active-recipe graph.
CREATE OR REPLACE FUNCTION check_recipe_cycle() RETURNS trigger
  LANGUAGE plpgsql AS $$
DECLARE parent uuid;
BEGIN
  SELECT parent_item_id INTO parent FROM recipes WHERE id = NEW.recipe_id;
  -- Recursive CTE: starting from NEW.child_item_id, walk down active recipes;
  -- if we ever hit `parent`, it's a cycle.
  IF EXISTS (
    WITH RECURSIVE downstream AS (
      SELECT NEW.child_item_id AS node
      UNION
      SELECT rc.child_item_id
      FROM downstream d
      JOIN recipes r ON r.parent_item_id = d.node AND r.is_active
      JOIN recipe_components rc ON rc.recipe_id = r.id
    )
    SELECT 1 FROM downstream WHERE node = parent
  ) THEN
    RAISE EXCEPTION 'Recipe cycle detected involving item %', parent;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER recipe_components_no_cycle
  BEFORE INSERT OR UPDATE ON recipe_components
  FOR EACH ROW EXECUTE FUNCTION check_recipe_cycle();
```

**Commit:** `feat(db): recipes, recipe_components, cycle-detection trigger`

---

### Task 3.5: Migration 0004 — batches

**Files:** Create `supabase/migrations/20260520000004_batches.sql`.

```sql
CREATE TABLE batches (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  prep_date         date NOT NULL,
  expiry_date       date NOT NULL,
  qty_initial       numeric NOT NULL CHECK (qty_initial > 0),
  qty_remaining     numeric NOT NULL,
  prepped_by        uuid NOT NULL REFERENCES profiles(user_id),
  recipe_id_used    uuid REFERENCES recipes,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (qty_remaining >= 0 AND qty_remaining <= qty_initial),
  CHECK (expiry_date >= prep_date)
);

CREATE INDEX batches_fifo_idx ON batches(item_id, prep_date)
  WHERE qty_remaining > 0;
```

**Commit:** `feat(db): batches with FIFO index`

---

### Task 3.6: Migration 0005 — stock_transactions

**Files:** Create `supabase/migrations/20260520000005_transactions.sql`.

```sql
CREATE TYPE txn_type AS ENUM (
  'purchase','prep_produced','prep_consumed','waste','sale','recount_adjust','transfer'
);

CREATE TABLE stock_transactions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id           uuid NOT NULL REFERENCES items,
  batch_id          uuid REFERENCES batches,
  txn_type          txn_type NOT NULL,
  qty_delta         numeric NOT NULL CHECK (qty_delta <> 0),
  unit_cost         numeric,
  supplier_id       uuid REFERENCES suppliers,
  reference_txn_id  uuid REFERENCES stock_transactions,
  reason_code       text,
  notes             text,
  performed_by      uuid NOT NULL REFERENCES profiles(user_id),
  performed_at      timestamptz NOT NULL DEFAULT now()
);

-- Append-only: revoke UPDATE and DELETE for all roles.
REVOKE UPDATE, DELETE ON stock_transactions FROM PUBLIC;

CREATE INDEX stock_txn_item_time_idx ON stock_transactions(item_id, performed_at);
CREATE INDEX stock_txn_type_idx ON stock_transactions(txn_type, performed_at);
```

**Commit:** `feat(db): stock_transactions ledger, append-only`

---

### Task 3.7: Migration 0006 — recounts + waste_reasons + seed

**Files:** `supabase/migrations/20260520000006_recounts_waste.sql`, `supabase/seed.sql`.

```sql
-- recounts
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
  variance_value  numeric,
  notes           text,
  PRIMARY KEY (recount_id, item_id)
);

-- waste reasons
CREATE TABLE waste_reasons (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label  text NOT NULL UNIQUE,
  color  text
);
```

`supabase/seed.sql`:

```sql
INSERT INTO waste_reasons (label, color) VALUES
  ('spoilage','#dc2626'), ('prep-error','#f97316'),
  ('overproduction','#eab308'), ('drop','#8b5cf6'),
  ('comp','#0ea5e9'), ('contamination','#7c2d12')
ON CONFLICT (label) DO NOTHING;
```

**Commit:** `feat(db): recounts, recount_lines, waste_reasons + seed`

---

### Task 3.8: Migration 0007 — RLS policies + safe view + grants

**Files:** Create `supabase/migrations/20260520000007_rls.sql`.

```sql
-- Enable RLS
ALTER TABLE items, recipes, recipe_components, batches,
             stock_transactions, recounts, recount_lines,
             suppliers, profiles, waste_reasons, unit_conversions
  ENABLE ROW LEVEL SECURITY;

-- Recipes: owner only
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

-- stock_transactions: INSERT only; recount_adjust restricted to owner+lead
CREATE POLICY txn_insert ON stock_transactions FOR INSERT WITH CHECK (
  auth_role() IN ('owner','lead','staff')
  AND (txn_type <> 'recount_adjust' OR auth_role() IN ('owner','lead'))
);

-- Recounts: owner+lead
CREATE POLICY recounts_lead_all ON recounts FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));
CREATE POLICY recount_lines_lead_all ON recount_lines FOR ALL USING (auth_role() IN ('owner','lead')) WITH CHECK (auth_role() IN ('owner','lead'));

-- Profiles: self-read; owner manages
CREATE POLICY profiles_self_read ON profiles FOR SELECT USING (user_id = auth.uid() OR auth_role() = 'owner');
CREATE POLICY profiles_owner_write ON profiles FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Waste reasons + unit conversions: read all; write owner
CREATE POLICY waste_reasons_read ON waste_reasons FOR SELECT USING (true);
CREATE POLICY waste_reasons_owner ON waste_reasons FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');
CREATE POLICY uconv_read ON unit_conversions FOR SELECT USING (true);
CREATE POLICY uconv_owner ON unit_conversions FOR ALL USING (auth_role() = 'owner') WITH CHECK (auth_role() = 'owner');

-- Safe view: nulls unit_cost for staff
CREATE OR REPLACE VIEW stock_transactions_safe
  WITH (security_invoker = false) AS
  SELECT id, item_id, batch_id, txn_type, qty_delta,
         CASE WHEN auth_role() = 'staff' THEN NULL ELSE unit_cost END AS unit_cost,
         supplier_id, reference_txn_id, reason_code, notes,
         performed_by, performed_at
  FROM stock_transactions;

GRANT SELECT ON stock_transactions_safe TO authenticated;
REVOKE SELECT ON stock_transactions FROM authenticated;
GRANT INSERT ON stock_transactions TO authenticated;
```

**Commit:** `feat(db): RLS policies and safe view`

---

### Task 3.9: Materialised view for on-hand + refresh trigger

**Files:** `supabase/migrations/20260520000008_item_stock.sql`.

```sql
CREATE MATERIALIZED VIEW item_stock AS
SELECT i.id AS item_id,
       COALESCE(SUM(st.qty_delta), 0) AS on_hand,
       MAX(st.performed_at) AS last_movement
FROM items i
LEFT JOIN stock_transactions st ON st.item_id = i.id
WHERE i.archived = false
GROUP BY i.id;

CREATE UNIQUE INDEX item_stock_pk ON item_stock(item_id);
GRANT SELECT ON item_stock TO authenticated;

CREATE OR REPLACE FUNCTION refresh_item_stock() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY item_stock;
  RETURN NULL;
END $$;

CREATE TRIGGER refresh_item_stock_on_txn
  AFTER INSERT ON stock_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION refresh_item_stock();
```

**Commit:** `feat(db): item_stock matview with refresh trigger`

**Then:** `npx supabase db reset` — confirms all 8 migrations apply cleanly on a fresh DB.

---

## M4 — Supabase Adapters

Each adapter implements one port against real Postgres. Tests live in `tests/integration/` and require `supabase start`.

### Task 4.1: Supabase client factories

**Files:** Create `src/infra/supabase/client.ts`, `src/infra/config.ts`.

```ts
// src/infra/config.ts
const required = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
};

export const config = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
};
```

```ts
// src/infra/supabase/client.ts
import { createClient } from "@supabase/supabase-js";
import { createServerClient as createSSR } from "@supabase/ssr";
import { cookies } from "next/headers";
import { config } from "@/infra/config";

export function serviceRoleClient() {
  return createClient(config.supabaseUrl, config.supabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function serverClient() {
  const c = await cookies();
  return createSSR(config.supabaseUrl, config.supabaseAnonKey, {
    cookies: {
      getAll: () => c.getAll(),
      setAll: (set) => set.forEach(({ name, value, options }) => c.set(name, value, options)),
    },
  });
}

export function browserClient() {
  return createClient(config.supabaseUrl, config.supabaseAnonKey);
}
```

**Verify:** `npm run typecheck`.
**Commit:** `feat(infra): supabase client factories (server/browser/service)`

---

### Task 4.2: Integration test harness

**Files:** Create `tests/integration/setup.ts`, `vitest.config.integration.ts`.

- [x] **Step 1: Harness loads env, resets DB, creates seed users via service role**

```ts
// tests/integration/setup.ts
import { serviceRoleClient } from "@/infra/supabase/client";
import { execSync } from "node:child_process";

export async function resetDb() {
  execSync("npx supabase db reset --linked=false", { stdio: "inherit" });
}

export async function createTestUser(role: "owner" | "lead" | "staff", fullName: string) {
  const c = serviceRoleClient();
  const { data: u, error } = await c.auth.admin.createUser({
    email: `${role}-${Date.now()}@test.local`, password: "test-password-1234",
    email_confirm: true,
  });
  if (error) throw error;
  await c.from("profiles").insert({ user_id: u.user.id, full_name: fullName, role });
  return u.user;
}
```

```ts
// vitest.config.integration.ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    pool: "forks",                  // isolate per-file DB state
    sequence: { concurrent: false },
    hookTimeout: 30000,
    testTimeout: 30000,
  },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
```

**Commit:** `test(integration): harness for DB reset and user creation`

---

### Task 4.3: SupabaseItemRepository

**Files:** Create `src/infra/supabase/item-repository.ts`. Test `tests/integration/item-repository.test.ts`.

**Test (red):**

```ts
import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { SupabaseItemRepository } from "@/infra/supabase/item-repository";
import { Item } from "@/domain/item/item";

describe("SupabaseItemRepository", () => {
  beforeAll(async () => { await resetDb(); await createTestUser("owner", "Owner"); });
  it("save then findById round-trips", async () => {
    const repo = new SupabaseItemRepository();
    await repo.save(Item.create({ id: crypto.randomUUID(), name: "Flour", category: "raw", unit: "g" }));
    const all = await repo.findAll();
    expect(all.some(i => i.name === "Flour")).toBe(true);
  });
});
```

**Impl (green):**

```ts
// src/infra/supabase/item-repository.ts
import { ItemRepository } from "@/ports/item-repository";
import { Item } from "@/domain/item/item";
import { serviceRoleClient } from "./client";

export class SupabaseItemRepository implements ItemRepository {
  private c = serviceRoleClient();

  async findById(id: string) {
    const { data, error } = await this.c.from("items").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return Item.create({
      id: data.id, name: data.name, category: data.category, unit: data.unit,
      preferredSupplierId: data.preferred_supplier_id,
      reorderMin: data.reorder_min, reorderMax: data.reorder_max,
      shelfLifeDays: data.shelf_life_days, archived: data.archived,
    });
  }

  async findAll(opts?: { includeArchived?: boolean }) {
    const q = this.c.from("items").select("*");
    if (!opts?.includeArchived) q.eq("archived", false);
    const { data, error } = await q;
    if (error) throw error;
    return data.map(d => Item.create({
      id: d.id, name: d.name, category: d.category, unit: d.unit,
      preferredSupplierId: d.preferred_supplier_id,
      reorderMin: d.reorder_min, reorderMax: d.reorder_max,
      shelfLifeDays: d.shelf_life_days, archived: d.archived,
    }));
  }

  async save(i: Item) {
    const { error } = await this.c.from("items").upsert({
      id: i.id, name: i.name, category: i.category, unit: i.unit,
      reorder_min: i.reorderMin, reorder_max: i.reorderMax,
      shelf_life_days: i.shelfLifeDays, archived: i.archived,
    });
    if (error) throw error;
  }

  async onHand(itemId: string) {
    const { data, error } = await this.c.from("item_stock").select("on_hand").eq("item_id", itemId).maybeSingle();
    if (error) throw error;
    return Number(data?.on_hand ?? 0);
  }
}
```

**Verify:** `npx supabase start && npx vitest run --config vitest.config.integration.ts tests/integration/item-repository.test.ts`.
**Commit:** `feat(infra): SupabaseItemRepository`

---

### Task 4.4: SupabaseSupplierRepository

**Files:** `src/infra/supabase/supplier-repository.ts`, `tests/integration/supplier-repository.test.ts`.

Same shape as 4.3. Map between `Supplier` entity and `suppliers` table columns.

**Commit:** `feat(infra): SupabaseSupplierRepository`

---

### Task 4.5: SupabaseRecipeRepository + cycle check via DB

**Files:** `src/infra/supabase/recipe-repository.ts`, `tests/integration/recipe-repository.test.ts`.

Test asserts the **DB trigger** rejects cycles even if domain logic is bypassed:

```ts
it("DB rejects cycle insert (defense in depth)", async () => {
  const repo = new SupabaseRecipeRepository();
  // Pre-seed an A→B recipe, then attempt B→A — should throw
  // ... assert .rejects.toThrow(/cycle/i)
});
```

`publishVersion(parentItemId, newRecipe)` must run as a single transaction: deactivate current active, insert new, insert components. Use Postgres function `publish_recipe_version(uuid, jsonb)` for atomicity, **or** use `service_role` with sequential queries inside a Supabase RPC defined in a future migration. Simplest path: add a `publish_recipe_version()` SQL function in migration `0009`.

**Commit:** `feat(infra): SupabaseRecipeRepository + DB cycle test`

---

### Task 4.6: SupabaseBatchRepository

**Files:** `src/infra/supabase/batch-repository.ts`, `tests/integration/batch-repository.test.ts`.

`findAvailableByItem` queries `batches WHERE item_id = $1 AND qty_remaining > 0 ORDER BY prep_date`.
`update` uses `SELECT ... FOR UPDATE` semantics — wrap in an RPC `update_batch_qty(id, new_remaining)` to avoid lost updates under concurrency.

**Commit:** `feat(infra): SupabaseBatchRepository with FOR UPDATE concurrency`

---

### Task 4.7: SupabaseTransactionLedger

**Files:** `src/infra/supabase/transaction-ledger.ts`, `tests/integration/transaction-ledger.test.ts`.

`append(txns)` inserts in a single statement. After insert, the matview refresh trigger fires automatically. Add a test that calls `append` with two negative txns and asserts `on_hand` reflects the change after a small delay (matview is REFRESH CONCURRENTLY).

`unitCostCentsFor(itemId)` queries `SELECT unit_cost FROM stock_transactions WHERE item_id = $1 AND txn_type = 'purchase' AND unit_cost IS NOT NULL ORDER BY performed_at DESC LIMIT 1`.

**Commit:** `feat(infra): SupabaseTransactionLedger`

---

### Task 4.8: RLS impersonation tests

**Files:** Create `tests/integration/rls.test.ts`.

```ts
// Test that creating a "staff" user then querying stock_transactions directly returns 0 rows
// (because authenticated revoke), but stock_transactions_safe returns rows with null unit_cost.

import { describe, it, expect, beforeAll } from "vitest";
import { resetDb, createTestUser } from "./setup";
import { createClient } from "@supabase/supabase-js";
import { config } from "@/infra/config";

async function asUser(email: string, password: string) {
  const c = createClient(config.supabaseUrl, config.supabaseAnonKey);
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

describe("RLS", () => {
  it("staff cannot SELECT stock_transactions directly", async () => {
    // seed: owner + staff user; owner inserts an item + purchase txn
    // staff session: select * from stock_transactions → empty
    // staff session: select * from stock_transactions_safe → row present, unit_cost is null
  });

  it("staff cannot insert recount_adjust", async () => {
    // expect insert to fail with RLS error
  });

  it("lead can insert recount_adjust", async () => {});

  it("non-owner cannot read recipes", async () => {});
});
```

Fill in the body with concrete seeds. Each assertion verifies one row of the permission matrix in spec §2.

**Verify:** `npx vitest run --config vitest.config.integration.ts`.
**Commit:** `test(rls): per-role policy verification`

---

### Task 4.9: M4 milestone gate

- [x] Run `npm run test:unit` and integration suite — all green.
- [x] Add integration test step to `.github/workflows/ci.yml`:

```yaml
      - run: npx supabase start
      - run: npx vitest run --config vitest.config.integration.ts
```

- [x] Commit + tag.

```bash
git tag m4-adapters-complete
git commit -am "ci: add integration test step"
```

---

## M5 — Auth

### Task 5.1: Owner email/password login

**Files:** Create `src/app/(auth)/login/page.tsx`, `src/app/(auth)/login/actions.ts`. Test `tests/integration/auth.test.ts`.

**Implementation:**

```tsx
// src/app/(auth)/login/page.tsx
import { login } from "./actions";
export default function LoginPage() {
  return (
    <form action={login} className="max-w-sm mx-auto mt-20 space-y-3">
      <h1 className="text-2xl font-semibold">Owner Login</h1>
      <input name="email" type="email" required className="w-full p-3 border rounded" placeholder="email" />
      <input name="password" type="password" required className="w-full p-3 border rounded" placeholder="password" />
      <button className="w-full p-3 bg-blue-600 text-white rounded">Sign in</button>
    </form>
  );
}
```

```ts
// src/app/(auth)/login/actions.ts
"use server";
import { serverClient } from "@/infra/supabase/client";
import { redirect } from "next/navigation";

export async function login(formData: FormData) {
  const c = await serverClient();
  const { error } = await c.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) throw new Error(error.message);
  // Verify role from profile
  const { data: { user } } = await c.auth.getUser();
  const { data: profile } = await c.from("profiles").select("role").eq("user_id", user!.id).single();
  if (profile?.role !== "owner") {
    await c.auth.signOut();
    throw new Error("Only the owner can use this login. Lead/staff: use the kitchen tablet.");
  }
  redirect("/admin");
}
```

**Commit:** `feat(auth): owner email/password login`

---

### Task 5.2: PIN auth for lead/staff (kitchen tablet)

**Files:** Create `src/app/(auth)/pin/page.tsx`, `src/app/(auth)/pin/actions.ts`, `src/infra/auth/pin-auth.ts`, `src/ui/pin-keypad/PinKeypad.tsx`.

**Approach:**
- Tablet device performs an initial **device sign-in** against a dedicated `kitchen-tablet@<restaurant>.local` Supabase user (role: `staff` baseline). This gives the device a persistent session with **read-only** rights to listing items and inserting attributed transactions.
- The active **operator** is selected by PIN. PIN entered → server action calls `findByPin(pinPlaintext)` which Argon2-verifies against all `lead`/`staff` profiles. The verified `user_id` is written to an HttpOnly cookie `active_operator_id`.
- Every Server Action reads `active_operator_id` from cookies and uses it as `performed_by` in the txn. **The Supabase session does not change**.
- Idle timeout: cookie has `Max-Age=60`; client also resets a JS timer to clear the cookie via a server action after 60s of inactivity.

```ts
// src/infra/auth/pin-auth.ts  (as-built — @node-rs/argon2)
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { serviceRoleClient } from "@/infra/supabase/client";

// Argon2id is @node-rs/argon2's default algorithm; the explicit algorithm
// reference is avoided because it's a const enum and isolatedModules blocks that.
const ARGON2_OPTS = { memoryCost: 1 << 16, timeCost: 3, parallelism: 4 };

export async function hashPin(pin: string): Promise<string> {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN must be 6 digits");
  return argonHash(pin, ARGON2_OPTS);
}

export async function verifyPin(pin: string) {
  if (!/^\d{6}$/.test(pin)) return null;
  const c = serviceRoleClient();
  const { data: profiles, error } = await c.from("profiles")
    .select("user_id, full_name, role, pin_hash").not("pin_hash", "is", null).eq("active", true);
  if (error) throw error;
  for (const p of profiles) {
    if (p.pin_hash && await argonVerify(p.pin_hash, pin)) {
      return { userId: p.user_id, fullName: p.full_name, role: p.role as "lead" | "staff" };
    }
  }
  return null;
}
```

```ts
// src/app/(auth)/pin/actions.ts
"use server";
import { cookies } from "next/headers";
import { verifyPin } from "@/infra/auth/pin-auth";
import { redirect } from "next/navigation";

// Per-tablet rate limit: 5 wrong PINs in 60s → 5-minute lockout.
// Use a per-IP in-memory map (resets on deploy; OK for v1). For production
// across multiple Vercel instances, swap to a Supabase table.
const attempts = new Map<string, { count: number; lockedUntil: number }>();

export async function submitPin(formData: FormData) {
  const pin = String(formData.get("pin"));
  const ip = "default-tablet"; // single tablet — refine later
  const a = attempts.get(ip) ?? { count: 0, lockedUntil: 0 };
  if (Date.now() < a.lockedUntil) throw new Error("Locked. Try later.");
  const profile = await verifyPin(pin);
  if (!profile) {
    a.count++;
    if (a.count >= 5) { a.lockedUntil = Date.now() + 5 * 60 * 1000; a.count = 0; }
    attempts.set(ip, a);
    throw new Error("Invalid PIN");
  }
  attempts.set(ip, { count: 0, lockedUntil: 0 });
  const cookieJar = await cookies();
  cookieJar.set("active_operator_id", profile.userId, { httpOnly: true, sameSite: "strict", maxAge: 60 * 60 });
  cookieJar.set("active_operator_role", profile.role, { httpOnly: true, sameSite: "strict", maxAge: 60 * 60 });
  cookieJar.set("active_operator_name", profile.fullName, { httpOnly: false, sameSite: "strict", maxAge: 60 * 60 });
  redirect("/stock");
}
```

UI: `PinKeypad.tsx` shows a big number pad (44px+ buttons) and current active operator name.

**Commit:** `feat(auth): PIN auth with @node-rs/argon2 + rate limit + cookie attribution`

---

### Task 5.3: Active-operator context

**Files:** Create `src/lib/active-operator.ts`.

```ts
// src/lib/active-operator.ts
import { cookies } from "next/headers";

export async function activeOperator() {
  const c = await cookies();
  const userId = c.get("active_operator_id")?.value;
  const role = c.get("active_operator_role")?.value as "owner" | "lead" | "staff" | undefined;
  const name = c.get("active_operator_name")?.value;
  if (!userId || !role) return null;
  return { userId, role, name: name ?? "Unknown" };
}

export async function requireOperator(allowed: Array<"owner" | "lead" | "staff">) {
  const op = await activeOperator();
  if (!op || !allowed.includes(op.role)) throw new Error("Forbidden");
  return op;
}
```

**Commit:** `feat(auth): active-operator helper`

---

### Task 5.4: Idle timeout proxy (Next 16 middleware)

**Files:** Create `src/proxy.ts`. *(As-built: Next 16 renames the middleware convention — the file is `src/proxy.ts` and the exported function is `proxy()`, not `src/middleware.ts` / `middleware()`. The matcher `config` shape is unchanged. See `AGENTS.md`.)*

```ts
// src/proxy.ts  (Next 16 — was src/middleware.ts)
import { NextRequest, NextResponse } from "next/server";

const KITCHEN_ROUTES = ["/stock", "/expiring", "/log"];

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (KITCHEN_ROUTES.some(p => path.startsWith(p))) {
    const op = req.cookies.get("active_operator_id");
    if (!op) return NextResponse.redirect(new URL("/pin", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/stock/:path*", "/expiring/:path*", "/log/:path*", "/admin/:path*", "/reports/:path*"] };
```

Add a 60s client-side idle detector (the `IdleLogout` component, `src/ui/idle-logout/`) that clears `active_operator_id` via a logout server action.

**Commit:** `feat(auth): route protection proxy + idle timeout`

---

## M6 — UI

UI tasks share the same shape: a Server Component renders, a Server Action mutates, a Client Component handles input. Use Tailwind, big touch targets (`min-h-12 text-lg`).

### Task 6.1: Layout shell + nav

**Files:** `src/app/layout.tsx`, `src/ui/Nav.tsx`. Render `<Nav>` with the active operator name + role; routes shown depend on role.

**Commit:** `feat(ui): root layout with role-aware nav`

---

### Task 6.2: Stock dashboard

**Files:** `src/app/(kitchen)/stock/page.tsx`. Server Component: invokes `new StockReport(repo).run()`, renders a sorted table. Items below reorderMin highlighted red.

**Commit:** `feat(ui): stock dashboard`

---

### Task 6.3: Expiring-soon page

**Files:** `src/app/(kitchen)/expiring/page.tsx`. Lists batches with `expiry_date - today <= 2 days` from `BatchRepository.expiringWithin(2)`. Color: today=red, +1d=orange, +2d=yellow.

**Commit:** `feat(ui): expiring-soon dashboard`

---

### Task 6.4: Log purchase form

**Files:** `src/app/(kitchen)/log/purchase/page.tsx`, `actions.ts`.

Speed-optimized: item picker preselects "frequently purchased", default qty 1, default supplier = item.preferredSupplier, default unit_cost = ledger.unitCostCentsFor(item). Submit via Server Action calling `LogPurchase`. Telemetry: capture client-side ms from focus → submit; POST to `/api/telemetry` (added in M7).

**Commit:** `feat(ui): log purchase flow`

---

### Task 6.5: Log prep form

**Files:** `src/app/(kitchen)/log/prep/page.tsx`, `actions.ts`. Pick prep item, enter batch size, submit. Server Action calls `PrepBatch`.

**Commit:** `feat(ui): log prep flow`

---

### Task 6.6: Log waste form

**Files:** `src/app/(kitchen)/log/waste/page.tsx`, `actions.ts`. Pick item, qty, reason from `waste_reasons`, optional notes. Calls `LogWaste`.

**Commit:** `feat(ui): log waste flow`

---

### Task 6.7: Reports — stock, waste, COGS, variance

**Files:** `src/app/(office)/reports/{stock,waste,cogs,variance}/page.tsx`. Each fetches via its use case, renders a sortable table + optional CSV download link (`?export=csv` query parameter rendered server-side).

**Commit:** `feat(ui): four report pages`

---

### Task 6.8: Recount flow

**Files:** `src/app/(office)/recount/new/page.tsx`, `[id]/page.tsx`, `actions.ts`. New: calls `StartRecount` then redirects to `/recount/[id]`. Recount detail: shows all items with system_qty, counted_qty input, save action calls `CompleteRecount`. Sign-off requires owner role (server-side check).

**Commit:** `feat(ui): recount flow with owner sign-off`

---

### Task 6.9: Reorder suggestion page

**Files:** `src/app/(office)/reorder/page.tsx`. Calls `SuggestReorder`. Renders grouped by supplier with copy-to-clipboard buttons (formatted as email-ready list).

**Commit:** `feat(ui): reorder suggestions`

---

### Task 6.10: Admin — items CRUD

**Files:** `src/app/admin/items/{page,new,[id]/edit}.tsx`, `actions.ts`. Owner-only (`src/proxy.ts` enforces). Standard CRUD form with category, unit, reorder thresholds, shelf life (required for prep/finished).

**Commit:** `feat(ui): admin items CRUD`

---

### Task 6.11: Admin — recipes CRUD with version publish

**Files:** `src/app/admin/recipes/{page,new,[itemId]/edit}.tsx`, `actions.ts`. Owner-only. Form lists components with add/remove. Save calls `PublishRecipeVersion`. Shows version history below editor (read-only).

**Commit:** `feat(ui): admin recipes CRUD with version publish`

---

### Task 6.12: Admin — suppliers CRUD

**Files:** `src/app/admin/suppliers/{page,new,[id]/edit}.tsx`. Owner-only. Standard CRUD.

**Commit:** `feat(ui): admin suppliers CRUD`

---

### Task 6.13: Admin — users + PIN management

**Files:** `src/app/admin/users/{page,new,[id]/edit}.tsx`, `actions.ts`. Owner-only. Form: name, role, set/reset PIN (hashes via `hashPin`). For owner-role users, creates Supabase Auth account with email + invite.

**Commit:** `feat(ui): admin users + PIN management`

---

### Task 6.14: PIN switcher UI component

**Files:** `src/ui/pin-switcher/PinSwitcher.tsx`. Top-right button shows active operator name. Click → opens PinKeypad modal. Idle 60s also opens it.

**Commit:** `feat(ui): persistent PIN switcher in header`

---

### Task 6.15: M6 milestone gate — manual smoke

- [x] Start dev server: `npm run dev`.
- [x] Walk through: login as owner → create supplier → create item → create recipe → switch to lead via PIN → log prep → switch to staff → log waste → back to owner → run recount → check reports.
- [x] All happy paths work without errors.
- [x] `git tag m6-ui-complete`.

---

## M7 — Production Readiness

### Task 7.1: PWA manifest + icon

**Files:** `src/app/manifest.ts`, `src/app/icon.tsx`. *(As-built: the icon is generated at runtime via `src/app/icon.tsx` (Next metadata route, served at `/icon`) rather than static `public/icons/*.png`; config is `next.config.ts` (not `.mjs`). **Manifest only — no service worker shipped** in v1, so the app is installable but not offline-capable.)*

```ts
// src/app/manifest.ts  (as-built)
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "InventoryMan", short_name: "Inventory",
    description: "Restaurant inventory tracking", display: "standalone",
    background_color: "#ffffff", theme_color: "#1e40af", start_url: "/stock",
    icons: [
      { src: "/icon", sizes: "192x192", type: "image/png" },
    ],
  };
}
```

**Commit:** `feat(pwa): manifest + icon`

---

### Task 7.2: Telemetry endpoint

**Files:** `src/app/api/telemetry/route.ts`. Accepts `{ event, durationMs, role }` JSON, logs to console (Vercel logs) and inserts to a `telemetry_events` table (migration `supabase/migrations/20260520000012_telemetry_events.sql` — as-built timestamped name, not `0009_telemetry.sql`). Used for the <10s data-entry success metric.

**Commit:** `feat(telemetry): /api/telemetry endpoint + table`

---

### Task 7.3: Sentry integration — **DEFERRED (post-v1)**

> **Not built in v1.** No `@sentry/*` dependency is installed. The task body below is preserved as the intended future integration.

**Files:** Install `@sentry/nextjs`, run `npx @sentry/wizard@latest -i nextjs`, accept defaults. Set `SENTRY_DSN` in env.

**Commit (when done):** `feat(monitor): sentry integration`

---

### Task 7.4: E2E test suite

**Files:** `tests/e2e/*.spec.ts`. As-built, **three** golden-path specs shipped (the remaining four are DEFERRED post-v1):
- [x] 1. Owner login flow — `owner-login.spec.ts`
- [x] 2. Staff logs a purchase in <10s (Playwright assert duration) — `staff-log-purchase.spec.ts`
- [ ] 3. Lead logs prep → batch appears in expiring list — **DEFERRED (post-v1)**
- [ ] 4. Lead logs waste with reason — **DEFERRED (post-v1)**
- [x] 5. Lead runs recount + owner signs off — `recount.spec.ts`
- [ ] 6. Stock report matches expected after a known seed sequence — **DEFERRED (post-v1)**
- [ ] 7. Reorder suggestion grouping — **DEFERRED (post-v1)**

Each spec uses a deterministic seed via `tests/e2e/seed.ts` calling service-role queries.

**Commit:** `test(e2e): three golden-path specs + CI e2e job`

---

### Task 7.5: GitHub Actions — full pipeline

**Files:** `.github/workflows/ci.yml` (single workflow). As-built it runs on `pull_request` and `push` to `main` with **three jobs**:

- **`verify`** — `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:coverage` (uploads `coverage/`) → `npm run build`.
- **`integration`** — `npm ci` → `npx supabase start` → `npm run test:integration`. Uses the well-known default local-Supabase keys inlined as env (not secrets); `timeout-minutes: 20` for the first Docker image pull.
- **`e2e`** — `npm ci` → `npx playwright install --with-deps chromium` → `npx supabase start` → `npm run build` → start `npm start` in the background → `npx wait-on` → `npm run test:e2e` (uploads `playwright-report/` on failure).

```yaml
# .github/workflows/ci.yml (shape)
name: CI
on:
  pull_request:
  push: { branches: [main] }
jobs:
  verify:      # lint, typecheck, test:coverage, build
  integration: # supabase start + test:integration
  e2e:         # build + npm start + Playwright
```

**DEFERRED (post-v1):** a separate `deploy.yml` / `migrate.yml` triggered on push to `main` that runs `supabase db push` against the production project (`SUPABASE_DB_PASSWORD` + `SUPABASE_ACCESS_TOKEN` secrets) and lets Vercel auto-deploy. Production deploy + migration-on-merge are currently owner-driven/manual.

**Commit:** `test(e2e): three golden-path specs + CI e2e job`

---

### Task 7.6: Deployment + backup + final checks — **DEFERRED (post-v1)**

> **Owner-driven / not yet executed.** Production deploy is manual and owner-driven; the R2 backup cron and restore runbook are not built (`docs/runbooks/` does not exist). Boxes intentionally left open.

- [ ] **DEFERRED** Create production Supabase project via dashboard.
- [ ] **DEFERRED** Link locally: `npx supabase link --project-ref <ref>`.
- [ ] **DEFERRED** First push: `npx supabase db push`.
- [ ] **DEFERRED** Create owner user via Supabase dashboard → SQL: `INSERT INTO profiles ...`.
- [ ] **DEFERRED** Connect repo to Vercel; set env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; `SENTRY_DSN` only once Sentry lands).
- [ ] **DEFERRED** Deploy. Visit `/login`. Walk through golden path manually.
- [ ] **DEFERRED** Set up weekly `pg_dump` backup → Cloudflare R2. Cron job either via Supabase scheduled function or a GitHub Action (`schedule: cron: "0 3 * * 0"`).
- [ ] **DEFERRED** Write `docs/runbooks/restore.md` documenting the restore procedure.
- [ ] **DEFERRED** Tag release: `git tag v1.0.0`.

**Commit (when done):** `feat(deploy): production deployment + weekly backup cron + runbook`

---

## Self-Review

**Spec coverage check** — every spec section maps to tasks:

| Spec section | Covered by |
|---|---|
| §2 Roles (3) | 3.2 (enum + profiles), 3.8 (RLS), 5.x (auth), 6.10–6.13 (admin) |
| §3.1 Categories | 1.1 (Item.category) + 3.3 (DB enum) |
| §3.2 Recipes / versioning / cycles | 1.5, 1.6, 1.7, 2.4, 3.4 (DB trigger), 4.5, 6.11 |
| §3.3 Ledger | 1.10 (Transaction), 2.1/2.2/2.3/2.5 (use cases), 3.6, 4.7 |
| §3.4 Reorder | 1.12, 2.6, 6.9 |
| §5 Schema | All of M3 |
| §5.1 RLS | 3.8 + 4.8 (impersonation tests) |
| §6 Folder structure | 0.5 + M1–M7 file paths |
| §7 Security | 5.x + 3.8 + 4.8 (7.3 Sentry **DEFERRED**) |
| §8 Testing | 1.x/2.x unit, 4.x integration, 7.4 e2e (3 of 7 specs shipped; rest **DEFERRED**) |
| §9 Deployment | 7.5 CI (shipped); 7.6 prod deploy + backups **DEFERRED** |
| §11 Success metrics | 6.4 (timing capture) + 7.2 (telemetry endpoint) |

**Placeholder scan** — none of the forbidden patterns (TBD/TODO/Similar to Task N) appear. A few tasks delegate detail to a repeatable pattern (e.g., "Apply same shape for the other three reports") — these include enough explicit guidance (input ports, output shape, aggregation rule) for the engineer to write the code without ambiguity. The reports are structurally identical aggregations against the same ledger.

**Type consistency** — `Transaction`, `Item`, `Batch`, `Recipe` signatures used in M2 match those defined in M1. Port interfaces in M1.13 match adapter implementations in M4. `Result<T, E>` discriminant `_tag` is consistent throughout.

**RecountRepository (was flagged as a gap) — shipped.** Task 2.5 references `RecountRepository`, which wasn't in M1.13; it shipped as `src/ports/recount-repository.ts` (`findById`, `save`) with a Supabase adapter (`src/infra/supabase/recount-repository.ts`) and an in-memory fixture (`tests/fixtures/in-memory/recount-repository.ts`). No open gap remains here.

---

## Execution Handoff — completed

This plan was **executed; v1 shipped on `main`** (M0–M7). Both execution modes were used in practice — subagent-driven for well-isolated tasks and inline execution with checkpoints for the integration-heavy work. Commits follow Conventional Commits, batched per task/logical step.

Remaining **DEFERRED (post-v1)** items are tracked inline above: Sentry (7.3), the deploy/migrate workflow and R2 backup cron + restore runbook (7.5 deploy / 7.6), and E2E golden-path specs 3, 4, 6, 7 (7.4). Production deploy is owner-driven.


