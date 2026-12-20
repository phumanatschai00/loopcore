---
name: loopcore-guardrails
description: Enforce LOOPCORE architecture, Obsidian Monochrome + QC Green design tokens, Pure CSS rules, WCAG 2.2 AA accessibility, Dual-Mode (Dynamic + Static Export) compatibility, security/business guardrails, and QA verification gates across all UI, API, database, and documentation edits.
---

# LOOPCORE Engineering & Design Guardrails

Apply these standards whenever planning, implementing, or verifying changes in the LOOPCORE repository.

## 1. Tech Stack & Single Sources of Truth
- **Stack:** Next.js `16.4.6` (App Router + Turbopack), React `19.3.0`, TypeScript `5`, Tailwind CSS `v4`, `shadcn/ui`, `lucide-react`, PostgreSQL (`pg` parameterized queries—no ORM), `zod`.
- **Design Tokens:** `src/app/globals.css` is the **Single Source of Truth** (**Obsidian Monochrome + QC Green**: `#07080A`, `#111318`, `#22C55E`). Never revert to legacy Navy/Orange tokens.
- **Warranty Policy:** `src/lib/standards.ts` is the **Single Source of Truth** (`Grade A: 90d`, `Grade B: 60d`, `Grade C: 30d`, `Clearance: 0d store warranty, 7-day return window`).
- **Project Reference:** `docs/LOOPCORE_AGENT_HANDOVER.md`.

## 2. UI, CSS & Accessibility Hard Guardrails
- **Pure CSS Motion Only:** Never install or import Framer Motion, WebGL, Three.js, or Canvas 3D.
- **Forbidden CSS:** Never use `transition-all`, `backdrop-blur` / `blur()`, `infinite pulse`, or `scale(0)` (minimum scale is `0.94`).
- **WCAG 2.2 AA:** Maintain compliant contrast, semantic HTML (`<button>`, `<nav>`, `<main>`), visible `focus-visible` rings, and keyboard accessibility. Every status/grade badge must include a visible text label (never color-only).
- **Icons:** Use **Lucide SVG** (`lucide-react`) only. Never use emojis in storefront or admin UI.
- **Product Imagery:**
  - Brand-new hardware: transparent background with `object-contain`.
  - LOOP Certified used hardware: ESD Lab photos with `object-cover` (`is_actual_photo = FALSE` until serial-specific photo is uploaded).
  - Never delete existing `.jpg` files in `public/images/hardware/`.

## 3. Dual-Deployment Compatibility (Critical)
Every UI or data change must work in **both** modes:
1. **Dynamic Full-Stack Mode:** `src/app/api/**` backed by PostgreSQL.
2. **Static Export Demo Mode:** `STATIC_EXPORT=true` built via `scripts/prepare-static-export.mjs`, powered by `src/lib/static-demo-shim.ts` and `public/demo-api.json`.
- Guard any client-only auth/role/cart state to prevent SSR/CSR **hydration mismatches**.

## 4. Business Logic, Security & Database Rules
- **Commerce & Checkout:** Compute installment amounts in **satang** (add rounding remainder to the final installment); disallow combining coupons with 0% installment; enforce Fragile shipping for GPU/Monitor/Pre-built PCs; cap COD at `฿10,000`; OS installation fee must state *"ลูกค้ามี License เอง"*.
- **RBAC (6 Roles):** `super_admin`, `admin`, `sales`, `technician`, `warehouse`, `customer`. Never expose `/admin` links in the public storefront Footer; gate staff shortcuts strictly by role.
- **KYC & PDPA:** Preserve AES-256-GCM encryption + HMAC-SHA256 blind index (`KYC_HMAC_PEPPER` is immutable), fail-closed `503` on KYC endpoints, 20/hr/user reveal limit with `audit_logs`, 60-second signed URLs, PDPA Retention Hold (no auto-deletion), GA4 only when `analytics: true`, and `/api/health` returning only `{ "status": "ok" | "fail" }`.
- **Database Migrations:** New migrations must start at `014_<name>.sql` and be **idempotent** (`IF NOT EXISTS` / `ON CONFLICT`).
- **Git Hygiene:** Never commit `.env*` (except `.env.example`), `storage/`, `used-photos/`, or `pg.log`.

## 5. Multi-Agent (`/swarm`) & Verification Gates
- **File Ownership:** Assign strictly non-overlapping file scopes to parallel workers. Never let two workers concurrently edit `public/demo-api.json`, `src/lib/static-demo-shim.ts`, or `database/seed.mjs`.
- **Mandatory Quality Gates (run before finishing any phase):**
  1. `npx tsc --noEmit`
  2. `npx eslint src`
  3. `npm run build`
  4. Relevant QA scripts in `scripts/verify-phase*.mjs` and `scripts/verify-ui-phase1..6.mjs`
