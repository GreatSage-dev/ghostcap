# GhostCap

**Paper Market Cap vs. Real Exitable Cash on Solana.**

Every Solana long-tail token shows a headline market cap (FDV), but constant-product DEX pools often hold a tiny fraction of it. Paste any Solana token mint or wallet to see how much USD is actually cashable right now.

## Screenshots

![GhostCap Landing Page](docs/screenshot-hero.png)
![GhostCap Live Token Audit](docs/screenshot-audit.png)
![GhostCap Live Long-Tail Index](docs/screenshot-index.png)

## How CoinGecko API Is Used
* **Trending Long-Tail Index (`/api/trending`):** Queries `/networks/solana/trending_pools?include=base_token&page=1` to rank live Solana tokens by **Ghost Cap %** (unbacked paper FDV).
* **Token & Pool Depth Audit (`/api/token`):** Queries `/networks/solana/tokens/{mint}` and `/networks/solana/tokens/{mint}/pools` to sum real DEX reserves (`Raydium`, `Orca`, `Meteora`, `PumpSwap`) and compute constant-product (`x * y = k`) exit cashout and price impact.
* **Source Transparency:** Every figure displays its exact CoinGecko API source URL for independent verification. Supports `COINGECKO_PRO_API_KEY` (`x-cg-pro-api-key`), `COINGECKO_DEMO_API_KEY` (`x-cg-demo-api-key`), and public GeckoTerminal Onchain fallback.

## How Solana Is Used
* **Zero-Wallet Portfolio Truth Check (`/api/wallet`):** Connects to Solana Mainnet-Beta RPC (`getBalance` + `getParsedTokenAccountsByOwner`) to scan any wallet's SPL tokens and compare **Displayed Value** vs. **Real Exitable Cash**.
* **Solana Actions / Blinks (`/actions.json` & `/api/actions/audit`):** Generates a signable **Solana Memo Program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`)** transaction anchoring a verifiable GhostCap snapshot on-chain.

## Setup & Run Locally
```bash
cp .env.example .env.local
npm install
npm test        # 14/14 Vitest constant-product, validation & Solana Memo TX tests
npm run build   # Production Next.js build
npm run dev     # Open http://localhost:3000
```
