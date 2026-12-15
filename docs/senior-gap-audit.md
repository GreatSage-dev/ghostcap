# Senior gap audit: GhostCap

2026-12-15 · Pre-submission hackathon beta (live at `https://useghostcap.vercel.app/`, no customer PII, read-only RPC + signable Memo Blinks) · Read fully: `src/lib/*`, `src/app/api/*`, `src/app/actions.json`, `src/app/page.tsx`, `src/app/app/page.tsx`, `src/app/globals.css`, `src/app/app/cockpit.css`, `tests/ghostcap.test.ts`; inspected live production endpoints + Desktop (`1440×900`) and Mobile (`390×844`) Playwright screenshots.

> This is a gap-finding self-check, not an assurance audit. Closing these gaps brings
> the app close to what a senior engineer and designer would build; it doesn't certify
> that it is secure, production-ready or well designed.

## Verdict

**Senior Engineer:** The core constant-product math (`src/lib/ghostcap.ts`), clean 12-test Vitest invariant suite, and live end-to-end production routes (`200 OK` across CoinGecko, Solana Mainnet-Beta RPC, and Memo Blinks) are genuinely solid for a hackathon build. The biggest gap is operational edge-case discipline: a leftover icon URL from another project (`cutover-sigma.vercel.app`) is hardcoded inside the live Solana Blink, dragging the sell slider spams `/api/token` on every tick, and a silent `.catch(() => ({ data: [] }))` on `/pools` can falsely brand a liquid token as `100% GHOST_CAP` during a CoinGecko `429`.

**Senior Designer:** The obsidian-emerald landing page (`/`) has strong editorial hierarchy, zero carded-text bloat, smooth GPU-composited scroll motion (with working reduced-motion fallback), and a real interactive liquidity tape. The cockpit (`/app`) has real workflow value (watchlist, 5-tier slippage ladder, CSV/Markdown exports), but shows small polish tells: duplicate CSV download buttons in the same view, `Copy Audit Link` wrapping onto a second line on desktop, and the empty Watchlist prompt clipping at the right edge on `390px` phones.

**Engineering: 6.5/10 · Design: 7.5/10**

| Engineering area | Score | One-line reason |
|---|---|---|
| Architecture & boundaries | 8 | Clean separation of pure AMM math (`ghostcap.ts`), CoinGecko client, Solana RPC, and thin API routes. |
| Correctness & data integrity | 6 | Silent `/pools` catch can falsely report `100%` Ghost Cap on rate limits; Token-2022 SPL holdings are missed. |
| Security & input validation | 6 | No `PublicKey` validation on `?mint=`, unclamped `tradeSize`, raw upstream error strings leaked to clients. |
| Reliability & error handling | 6 | No `AbortSignal.timeout` on upstream CoinGecko fetches; slider fires live API requests on every drag tick. |
| Solana Actions / Blinks spec | 5 | Hardcoded leftover icon from `cutover-sigma.vercel.app`; missing `X-Action-Version` / `X-Blockchain-Ids` headers. |
| Tests & verification | 8 | 12/12 Vitest invariants + `tsc --noEmit` (`exit 0`) + live prod probes pass; no API-route integration tests. |
| Operations & hygiene | 6 | No GitHub Actions CI; `npm audit --omit=dev` flags transitive `postcss`/`stream-json` advisories; untracked `tsconfig.tsbuildinfo`. |

| Design and UX area | Score | One-line reason |
|---|---|---|
| Visual hierarchy & open ground | 8.5 | Clean cardless landing page with strong typography, 1px hairline ledgers, and restrained emerald accent. |
| Motion & reduced-motion | 8.5 | GPU-composited ribbon drift, staggered reveals, scroll-linked SVG pearl glide, `0` elements stuck hidden in reduced motion. |
| Cockpit workflow & controls | 7 | Strong watchlist, exit ladder, and export workflow, but two duplicate CSV buttons compete in the same viewport. |
| Responsive / mobile (`390×844`) | 7 | Zero horizontal overflow, but empty Watchlist hint clips slightly on 390px and `Copy Audit Link` wraps awkwardly on desktop. |
| Brand & shareability polish | 6.5 | Missing dedicated app `icon.svg`/`favicon.ico` and Open Graph social card for X/Discord link previews. |

---

## Fix first

1. **[Engineering · High · Tell · Effort: S] Leftover cross-project image in Solana Blink metadata**
   - **What's wrong:** `src/app/api/actions/audit/route.ts:25` hardcodes `icon: 'https://cutover-sigma.vercel.app/assets/hero-brake-rig.jpg'` — an image from an unrelated automotive project. Anyone opening the Blink on `dial.to` or Phantom sees a brake caliper instead of GhostCap.
   - **Fix:** Add a crisp GhostCap PNG/SVG icon in `public/blink-icon.png` (or `public/icon.svg`) and resolve `icon` dynamically from `req.nextUrl.origin`.

2. **[Engineering · High · Effort: S] Slider drags hammer `/api/token` and CoinGecko rate limits (`429`)**
   - **What's wrong:** In `src/app/app/page.tsx`, moving the sell slider calls `runTokenAudit(audit.token.mint, val)` on every `onChange` tick. Dragging from `$5k` to `$25k` fires 20+ redundant server requests to CoinGecko even though the pool reserves haven't changed.
   - **Fix:** Recompute `computeGhostCap(audit.token.fdvUsd, audit.token.pools, val)` locally in `0ms` when sliding (same deterministic library already imported!), and only hit `/api/token` when the mint changes.

3. **[Engineering · High · Effort: S] Silent `/pools` failure falsely labels liquid tokens `100% GHOST_CAP`**
   - **What's wrong:** `src/lib/coingecko.ts:119` does `fetchJson(poolsUrl, headers).catch(() => ({ data: [] }))`. If CoinGecko returns `429` or `503` on `/pools`, GhostCap treats pool liquidity as `$0` and displays a false `100% Ghost Cap` verdict.
   - **Fix:** Propagate `/pools` errors (or return an explicit `503` retryable error) and add `AbortSignal.timeout(8000)` to `fetchJson` (`src/lib/coingecko.ts:53`).

4. **[Engineering · High · Effort: S] Validate `?mint=` as a Solana `PublicKey`, clamp `tradeSize`, and add Solana Actions v2.2 headers**
   - **What's wrong:** `src/app/api/token/route.ts:6-7` passes arbitrary unvalidated `?mint=` straight to CoinGecko and accepts negative/infinite `tradeSize`. `src/app/api/actions/audit/route.ts:7-11` omits `X-Action-Version: 2.2`, `X-Blockchain-Ids`, and `Access-Control-Expose-Headers`.
   - **Fix:** Validate `new PublicKey(mint)` with `400` on failure, clamp `tradeSize` to `[1, 10_000_000]`, sanitize error responses, and add official Solana Actions headers to both `/actions.json` and `/api/actions/audit`.

5. **[Engineering · Medium · Effort: S] Wallet scan misses Solana Token-2022 (`TokenzQd...`) holdings**
   - **What's wrong:** `src/lib/solana.ts:7,23` only queries legacy `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`, missing modern Token-2022 long-tail/pump tokens.
   - **Fix:** Query both `TOKEN_PROGRAM_ID` and `TOKEN_2022_PROGRAM_ID` (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) in `Promise.all` and merge non-zero balances.

6. **[Design · Medium · Effort: S] Clean up duplicate CSV buttons + desktop search wrap + mobile Watchlist clip**
   - **What's wrong:** Desktop `/app` (`05_cockpit_desktop.png`) shows both `Export Pools CSV` (left) and `Download CSV` (right), and `Copy Audit Link` drops to a second row under the mint input. Mobile (`07_cockpit_mobile.png`) clips the empty `WATCHLIST` hint text on the right.
   - **Fix:** Keep one `Download CSV` button on the DEX Pool Depth panel, keep the top search bar + `Audit` + `Copy Audit Link` aligned cleanly on one row on desktop, and let the Watchlist empty hint wrap cleanly on `390px` screens.

---

## Engineering findings

### Solana Actions / Blinks
- **High · Tell · S** — Cross-project icon URL (`src/app/api/actions/audit/route.ts:25`): points to `https://cutover-sigma.vercel.app/assets/hero-brake-rig.jpg`. Replace with GhostCap's own hosted icon asset.
- **High · S** — Missing Solana Actions v2.2 headers (`src/app/api/actions/audit/route.ts:7-11`): add `X-Action-Version: 2.2`, `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`, and `Access-Control-Expose-Headers: X-Action-Version, X-Blockchain-Ids`.

### Data Integrity & Reliability
- **High · S** — Silent error swallow on `/pools` (`src/lib/coingecko.ts:119`): `.catch(() => ({ data: [] }))` converts rate-limit/network failures into false `100% GHOST_CAP` results.
- **High · S** — Unthrottled API calls on slider drag (`src/app/app/page.tsx`): compute slider changes locally via `computeGhostCap` in `0ms`.
- **Medium · S** — No fetch timeout (`src/lib/coingecko.ts:53`): add `signal: AbortSignal.timeout(8000)` to prevent hung serverless invocations.
- **Medium · S** — Token-2022 blind spot (`src/lib/solana.ts:23`): add `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` alongside legacy SPL Token Program.

### Security & Input Validation
- **High · S** — Missing Solana mint validation & `tradeSize` bounds (`src/app/api/token/route.ts:6-7`, `src/app/api/actions/audit/route.ts:18,37`): validate with `new PublicKey(mint)` and clamp `tradeSize`.
- **Medium · S** — Raw upstream error strings returned in API JSON (`src/app/api/token/route.ts:19`, `src/app/api/actions/audit/route.ts:32,68`): return clean user-facing error messages instead of raw upstream URLs.
- **Low · M** — `npm audit --omit=dev` reports transitive advisories in `postcss` (via `next@15.5.31`) and `stream-json`/`uuid` (via `@solana/web3.js@1.x`); both require major breaking upgrades (`next@16`, `@solana/web3.js@3`). Acceptable for hackathon submission, track post-launch.

### Operations & Hygiene
- **Medium · S** — No CI workflow (`.github/workflows/ci.yml`) running `npm test` + `npx tsc --noEmit` on push.

---

## Design and UX findings

- **Medium · Tell · S** — Duplicate CSV actions in `/app` (`Export Pools CSV` in the left Token Audit panel and `Download CSV` in the right DEX Pool Depth panel). Remove the duplicate on the left so each panel owns its own actions.
- **Medium · S** — Top search bar wrap on desktop (`05_cockpit_desktop.png`): `Copy Audit Link` wraps under the mint input because `maxWidth: 580` is slightly narrow for input + 2 buttons. Widen container or keep `flexWrap: 'nowrap'` on desktop.
- **Low · S** — Empty `WATCHLIST` hint clips at the right edge on `390×844` mobile (`07_cockpit_mobile.png`): allow `white-space: normal` on the empty-state text.
- **Low · S** — Missing `src/app/icon.svg` favicon and Open Graph metadata (`og:image`) for crisp X/Discord/Superteam previews.

---

## What reads as AI-generated

1. **Cross-project leftover URL (`cutover-sigma.vercel.app/assets/hero-brake-rig.jpg`)** inside the Solana Blink route — the #1 dead giveaway of fast AI reuse.
2. **Duplicate CSV export buttons** (`Export Pools CSV` + `Download CSV`) added in two adjacent panels during a single cockpit pass.

---

## Already at senior level

- **Deterministic AMM math & invariant tests (`src/lib/ghostcap.ts`, `tests/ghostcap.test.ts`):** Pure, side-effect-free constant-product math with `12/12` Vitest tests covering whale sell caps, monotonicity, NaN/Infinity/zero-reserve hardening, and Solana Memo TX serialization (`exit code 0`).
- **Live production proof (`https://useghostcap.vercel.app/`):** All 7 routes (`/`, `/app`, `/api/trending`, `/api/token`, `/api/wallet`, `/actions.json`, `GET`/`POST /api/actions/audit`) verified `200 OK` against live CoinGecko Onchain API and Solana Mainnet-Beta RPC.
- **Cardless landing page & accessible motion (`src/app/page.tsx`, `src/components/ScrollReveal.tsx`):** Zero boxed feature-card slop, real scroll-linked SVG pearl glide (`cx: 594.2 → 927.2`), `0` elements stuck invisible under `prefers-reduced-motion: reduce`, and `0` horizontal overflow on desktop and mobile.

---

## Not checked

- Live Phantom/Solflare wallet signing of the serialized Memo transaction on Mainnet-Beta (tested transaction construction and base64 serialization via `POST /api/actions/audit`, did not broadcast a real paid Mainnet tx).
- Behavior under sustained CoinGecko `429` rate-limit bursts.

## Re-audit when

Re-run after closing the 6 **Fix first** items (estimated ~15 minutes total) and redeploying to `https://useghostcap.vercel.app/`.
