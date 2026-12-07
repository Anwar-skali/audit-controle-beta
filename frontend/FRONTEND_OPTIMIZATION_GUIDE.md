# Frontend Optimization, Bugfix & Improvement Guide (`AuditPulse`)

> **Audience:** Frontend Developer  
> **Scope:** `frontend/` (`React 19`, `TypeScript 5.8`, `Vite 6`, `Tailwind CSS 4`, `React Router 7`)  
> **Status:** The frontend compiles (`npm run build` passes) and works end-to-end with the Spring Boot backend via Vite proxy (`http://localhost:5173` → API Gateway `http://localhost:8085`).  
> This document lists **critical bugs to fix**, **backend-integration improvements**, **performance optimizations**, and **UX/code-quality upgrades** so you can polish the frontend independently.

---

## 1. Quick Checklist (Priority Order)

- [ ] **P0 — Fix React 19 async `setState` bug** in `AppContext.tsx` (`updateSupplier`, `updateTransaction`, `updateFinding` returning `null!`)
- [ ] **P0 — Add null-safety** in `NotificationsPage.tsx` (`n.controlCode`, `n.sentAt`, `n.findingId`)
- [ ] **P0 — Update stale UI labels** (`:8080` → `:8085`, `RabbitMQ / MailHog` → `Kafka KRaft / Mailpit`)
- [ ] **P0 — Sync modal default IDs** (`TransactionsPage`, `FindingsPage`) when live data finishes loading
- [ ] **P1 — Send `idempotencyKey` header** on `POST` requests & CSV import in `api.ts`
- [ ] **P1 — Separate `DEMO` vs `LIVE` `localStorage` persistence** in `AppContext.tsx`
- [ ] **P1 — Auto-refresh notifications** after creating a finding in `LIVE` mode (Kafka async delay)
- [ ] **P1 — Fix `checkHealth()` in `api.ts`** so it doesn't download full database tables just to check if services are up
- [ ] **P2 — Split `AppContext.tsx`** + add React Router lazy loading (`React.lazy`)
- [ ] **P2 — Replace `window.confirm()`** with custom `Modal`, add ErrorBoundary & pagination

---

## 2. Critical Bugs & Edge Cases to Fix (`P0`)

### 2.1 React 19 `setState` Updater Bug (`updatedItem!` can be `null`)
- **Where:** `src/context/AppContext.tsx`
  - `updateSupplier` (lines ~446–460)
  - `updateTransaction` (lines ~514–531)
  - `updateFinding` (lines ~603–633)
- **Problem:** In Demo mode, `updatedItem` is assigned *inside* `setSuppliers(prev => ...)` and returned immediately via `return updatedItem!;`. In React 18/19 batched/concurrent rendering, the updater callback may not execute synchronously before `return`, resulting in `null` being returned to callers.
- **Fix:** Compute the updated object *before* calling `setSuppliers(...)` (using current state `suppliers.find(...)`) and return that object directly.

### 2.2 Potential Crash in `NotificationsPage.tsx` on Null Fields
- **Where:** `src/pages/NotificationsPage.tsx` (lines 14–20, 72–98)
- **Problem:** `n.controlCode.toLowerCase()` and `n.sentAt.replace(...)` assume fields are never `null` or `undefined`. Also `<Link to={\`/findings/\${n.findingId}\`}>` assumes `findingId` is always present.
- **Fix:** Use defensive fallbacks:
  ```tsx
  (n.controlCode ?? '').toLowerCase().includes(q)
  ```
  and conditionally render the finding link only when `n.findingId != null`.

### 2.3 Stale Infrastructure Labels in UI
Because the backend migrated from RabbitMQ/MailHog to **Kafka KRaft + Mailpit** and API Gateway runs on **port `8085`** (due to Windows `httpd.exe` holding port `8080`), update the hardcoded text labels:
- `src/components/Layout.tsx` (lines 160, 191): `Gateway :8080` → `Gateway :8085`
- `src/pages/LoginPage.tsx` (line 109): `:8080` → `:8085`
- `src/pages/AdminPage.tsx` (line 45): `port: 8080` → `port: 8085` (and consider adding `Eureka :8761`, `Config :8888`, `Kafka UI :8090`, `Mailpit :8025` cards)
- `src/pages/NotificationsPage.tsx` (lines 30, 41): `RabbitMQ (FindingCreatedEvent)` → `Apache Kafka (NotificationEmailRequestedEvent)` and `MailHog UI (:8025)` → `Mailpit UI (:8025)`
- `src/pages/TransactionDetailPage.tsx` (line 245): `RabbitMQ V5` → `Apache Kafka V7`

### 2.4 Stale Initial Form IDs in Modals
- **Where:** `src/pages/TransactionsPage.tsx` (line 58) & `src/pages/FindingsPage.tsx` (line 41)
- **Problem:** `useState({ supplierId: suppliers[0]?.id || 1 })` runs only on first mount before `LIVE` data loads. If `suppliers` or `transactions` updates asynchronously, the modal keeps stale IDs.
- **Fix:** Reset `supplierId` / `transactionId` to `suppliers[0]?.id` / `transactions[0]?.id` inside the `openCreateModal()` handler right when the user clicks the button.

---

## 3. Backend Integration Improvements (`P1`)

### 3.1 Send `idempotencyKey` Header on Create Calls
- **Where:** `src/services/api.ts` (`createSupplier`, `createTransaction`, `createFinding`) and `src/pages/TransactionsPage.tsx` (`handleConfirmImport` CSV import loop)
- **Why:** All 3 backend services (`supplier-service`, `transaction-service`, `finding-service`) now enforce idempotency via the `idempotencyKey` HTTP header.
- **Fix:**
  - Generate an idempotency key per form submission (e.g., `crypto.randomUUID()`) so double-clicks or network retries never create duplicate records.
  - For CSV import in `TransactionsPage.tsx`, pass a deterministic key per row (e.g., `csv-${row.reference}`) so re-importing the same CSV file is safely idempotent.

### 3.2 Lightweight Health Checks in `backendApi.checkHealth()`
- **Where:** `src/services/api.ts` (lines 93–132)
- **Problem:** `checkHealth()` currently calls `GET /api/suppliers`, `GET /api/transactions`, `GET /api/findings`, `GET /api/notifications`, downloading full JSON lists every time `LoginPage` or `AdminPage` checks health. Also `gateway` status is inferred from `suppliers || transactions || findings`.
- **Fix:** Add a Vite proxy rule for `/actuator` or `/api/auth/me` and check lightweight health endpoints (or `GET /api/auth/me` for Gateway + `HEAD`/count endpoints), avoiding transferring full entity payloads for health polling.

### 3.3 Auto-Refresh Notifications After Creating a Finding (`LIVE` Mode)
- **Where:** `src/context/AppContext.tsx` (`createFinding`, lines 541–594)
- **Problem:** In `LIVE` mode, creating a finding publishes an event to Kafka asynchronously. `notification-service` consumes it ~300–1500ms later. Currently, `createFinding` only updates `findings`, so the notification badge in the sidebar doesn't increment until the user manually hits "Actualiser".
- **Fix:** In `LIVE` mode, after `backendApi.createFinding(payload)` resolves, trigger a delayed fetch (`setTimeout(() => backendApi.getNotifications().then(setNotifications), 1500)`) so the notification counter and `NotificationsPage` update automatically.

### 3.4 Separate `DEMO` vs `LIVE` LocalStorage Persistence
- **Where:** `src/context/AppContext.tsx` (lines 119–180, 327–359)
- **Problem:** `useEffect` persists `suppliers`, `transactions`, `findings`, and `notifications` into the same `STORAGE_KEY` regardless of whether `mode === 'DEMO'` or `mode === 'LIVE'`. Switching from `LIVE` back to `DEMO` overwrites the demo dataset with live DB records, and vice versa.
- **Fix:** Only persist synthetic `suppliers/transactions/findings/notifications` when `mode === 'DEMO'` (or store `mode` in its own key `audit_platform_mode_v1` and keep demo data isolated).

---

## 4. Performance & Architecture Optimizations (`P2`)

### 4.1 Route-Based Code Splitting (`React.lazy`)
- **Where:** `src/App.tsx` (lines 5–15)
- **Observation:** Production build currently produces a single ~441 kB JS bundle (`dist/assets/index-*.js`) because all 11 pages are statically imported.
- **Optimization:** Lazy-load heavy pages (`SupervisorBiPage`, `AdminPage`, `FindingDetailPage`, `TransactionDetailPage`, `ControlsPage`) with `React.lazy()` and wrap `<Outlet />` in `<Suspense fallback={<PageLoader />}>`.

### 4.2 Split Monolithic `AppContext.tsx` (873 lines)
- **Where:** `src/context/AppContext.tsx`
- **Problem:** One single context holds `session`, `toast`, `health`, `suppliers`, `transactions`, `findings`, `notifications`, `workflowMeta`, `controlRules`, `controlLogs`, `auditLogs`, and `etlRuns`. Any toast popup or audit log event re-renders every subscribed component across the entire app.
- **Optimization:** Split into focused contexts (or adopt `@tanstack/react-query` for server state):
  1. `AuthContext` (`session`, `login`, `logout`, `role`, `mode`)
  2. `ToastContext` (`toast`, `notifyToast`)
  3. `AuditDataContext` (business entities + health + refresh)
  4. `WorkflowContext` (`workflowMeta`, `controlRules`, `etlRuns`, `auditLogs`)

### 4.3 Add Table Pagination & Virtualization Prep
- **Where:** `TransactionsPage.tsx`, `FindingsPage.tsx`, `SuppliersPage.tsx`
- **Optimization:** Add simple client-side pagination (e.g., 15–25 rows per page) so large CSV imports or growing PostgreSQL tables don't slow down DOM rendering.

---

## 5. UX, Accessibility & Tooling Polish (`P2`)

1. **Replace `window.confirm()` (`SuppliersPage.tsx` line 133):** Use the existing `Modal` component (`src/components/Modal.tsx`) for delete confirmations so the UI stays consistent and non-blocking.
2. **Add React `ErrorBoundary`:** Wrap `<Routes>` in `src/App.tsx` with a clean Error Boundary fallback UI so an unexpected error shows a recovery button instead of a blank screen.
3. **Add `DELETE` Actions for Transactions & Findings (if role permits):** `backendApi.deleteTransaction` and `backendApi.deleteFinding` already exist in `src/services/api.ts` and `AppContext.tsx`, so you can expose delete/archive controls for `ADMIN` / `SUPERVISOR` if desired.
4. **Verify ESLint & Add Unit Tests:**
   - `package.json` defines `"lint": "eslint ."`, ensure an ESLint config exists and passes with 0 warnings.
   - Add `vitest` + `@testing-library/react` tests covering `controlEngine.ts` (all 5 deterministic rules), `auth.ts` (JWT parsing & RBAC route matrix), and `RouteGuards.tsx`.

---

## 6. Reference: Verified Live Endpoints Available via Vite Proxy (`http://localhost:5173`)

All routes proxy to **API Gateway (`http://localhost:8085`)** with `Authorization: Bearer <token>`:

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/login` | Authenticate & receive HS256 JWT + user profile |
| `GET` | `/api/auth/me` | Validate current JWT & retrieve user claims |
| `GET/POST` | `/api/suppliers` | List / create suppliers (supports `idempotencyKey` header) |
| `GET/PUT/DELETE` | `/api/suppliers/:id` | Get / update / delete supplier |
| `GET/POST` | `/api/transactions` | List (optional `?supplierId=`) / create transactions |
| `GET` | `/api/transactions/:id/details` | Enriched Transaction + Supplier (OpenFeign) |
| `GET/POST` | `/api/findings` | List (optional `?transactionId=`, `?severity=`) / create findings (triggers Kafka) |
| `GET/PUT/DELETE` | `/api/findings/:id` | Get / update status / delete finding |
| `GET` | `/api/findings/:id/details` | Enriched Finding + Transaction + Supplier (OpenFeign) |
| `GET` | `/api/notifications` | List notifications (optional `?findingId=`) |
