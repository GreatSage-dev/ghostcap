'use client';

import React, { useEffect, useState } from 'react';

interface PoolInfo {
  address: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
}

interface GhostCapResult {
  paperCapUsd: number;
  poolReserveUsd: number;
  maxTheoreticalExitUsd: number;
  tradePaperUsd: number;
  tradeRealExitUsd: number;
  priceImpactPct: number;
  ghostCapPct: number;
  verdict: 'HEALTHY' | 'THIN' | 'GHOST_CAP';
}

interface TrendingRow {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number;
  fdvUsd: number;
  reserveUsd: number;
  dex: string;
  ghostCap: GhostCapResult;
}

interface TokenAuditResponse {
  token: {
    mint: string;
    symbol: string;
    name: string;
    priceUsd: number;
    fdvUsd: number;
    pools: PoolInfo[];
    sourceUrl: string;
    poolsSourceUrl: string;
    fetchedAt: string;
  };
  ghostCap: GhostCapResult;
}

interface WalletAuditResponse {
  address: string;
  solBalance: number;
  totalPaperUsd: number;
  totalRealUsd: number;
  holdings: {
    mint: string;
    symbol: string;
    uiAmount: number;
    priceUsd: number;
    paperValueUsd: number;
    realCashoutUsd: number;
    ghostCapPct: number;
    verdict: string;
    sourceUrl: string;
  }[];
}

const DEMO_WALLET = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';

function fmtUsd(n: number) {
  if (!Number.isFinite(n)) return '$0';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

export default function HomePage() {
  const [trending, setTrending] = useState<TrendingRow[]>([]);
  const [trendingSource, setTrendingSource] = useState<string>('');
  const [mintInput, setMintInput] = useState('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
  const [tradeSize, setTradeSize] = useState(5000);
  const [audit, setAudit] = useState<TokenAuditResponse | null>(null);
  const [loadingToken, setLoadingToken] = useState(false);

  const [walletInput, setWalletInput] = useState(DEMO_WALLET);
  const [walletData, setWalletData] = useState<WalletAuditResponse | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function runTokenAudit(mint: string, size: number) {
    setLoadingToken(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/token?mint=${encodeURIComponent(mint)}&tradeSize=${size}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Token lookup failed');
      setAudit(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error');
    } finally {
      setLoadingToken(false);
    }
  }

  async function runWalletAudit(addr: string) {
    setLoadingWallet(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(addr)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wallet lookup failed');
      setWalletData(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Error');
    } finally {
      setLoadingWallet(false);
    }
  }

  useEffect(() => {
    fetch('/api/trending')
      .then((r) => r.json())
      .then((d) => {
        if (d.tokens) {
          setTrending(d.tokens);
          setTrendingSource(d.sourceUrl || '');
          if (d.tokens[0]?.mint) {
            setMintInput(d.tokens[0].mint);
            runTokenAudit(d.tokens[0].mint, 5000);
          }
        }
      })
      .catch(() => {});
  }, []);

  const badgeClass =
    audit?.ghostCap.verdict === 'HEALTHY'
      ? 'badge badge-ok'
      : audit?.ghostCap.verdict === 'THIN'
      ? 'badge badge-warn'
      : 'badge badge-err';

  const blinkUrl = audit
    ? `https://dial.to/?action=solana-action:${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : ''}/api/actions/audit?mint=${audit.token.mint}`)}`
    : '#';

  return (
    <>
      <header>
        <div className="wrap nav">
          <div className="brand">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" rx="4" stroke="#0F1419" strokeWidth="2" />
              <path d="M5 13L9 9L12 11L15 6" stroke="#12805C" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>GhostCap</span>
          </div>
          <nav className="nav-links">
            <a href="#audit">Token Audit</a>
            <a href="#index">Live Long-Tail Index</a>
            <a href="#wallet">Wallet Truth Check</a>
          </nav>
        </div>
      </header>

      <main className="wrap">
        <div className="hero">
          <h1>Paper Market Cap vs. Real Exitable Cash on Solana.</h1>
          <p>
            Every Solana long-tail token shows a headline market cap, but constant-product DEX pools often hold a fraction of it.
            Paste any token mint or Solana wallet to compute real exitable USD using live CoinGecko Onchain data.
          </p>
          <div className="search-row">
            <input
              type="text"
              value={mintInput}
              onChange={(e) => setMintInput(e.target.value)}
              placeholder="Paste Solana token mint address..."
              aria-label="Solana token mint address"
            />
            <button onClick={() => runTokenAudit(mintInput, tradeSize)} disabled={loadingToken}>
              {loadingToken ? 'Auditing...' : 'Audit Token'}
            </button>
          </div>
          {errorMsg && <p style={{ color: 'var(--err)', marginTop: 10 }}>{errorMsg}</p>}
        </div>

        <section id="audit">
          <div className="grid-2">
            <div className="card">
              {audit ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <h2 style={{ margin: 0 }}>
                        {audit.token.name} ({audit.token.symbol})
                      </h2>
                      <div className="mono" style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                        {audit.token.mint}
                      </div>
                    </div>
                    <span className={badgeClass}>{audit.ghostCap.verdict}</span>
                  </div>

                  <div className="kpi-row num">
                    <div className="kpi">
                      <div className="kpi-val">{fmtUsd(audit.ghostCap.paperCapUsd)}</div>
                      <div className="kpi-lbl">Paper Market Cap (FDV)</div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-val" style={{ color: 'var(--ok)' }}>
                        {fmtUsd(audit.ghostCap.poolReserveUsd)}
                      </div>
                      <div className="kpi-lbl">Total DEX Pool Reserves</div>
                    </div>
                    <div className="kpi">
                      <div className="kpi-val" style={{ color: audit.ghostCap.ghostCapPct > 90 ? 'var(--err)' : 'var(--ink)' }}>
                        {audit.ghostCap.ghostCapPct}%
                      </div>
                      <div className="kpi-lbl">Ghost Cap (Unbacked)</div>
                    </div>
                  </div>

                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 6 }}>
                      <span>Simulate Sell Size: <strong className="num">{fmtUsd(tradeSize)}</strong></span>
                      <span className="num">
                        Real Cashout: <strong style={{ color: 'var(--ok)' }}>{fmtUsd(audit.ghostCap.tradeRealExitUsd)}</strong> ({audit.ghostCap.priceImpactPct}% impact)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={50000}
                      step={100}
                      value={tradeSize}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTradeSize(val);
                        runTokenAudit(audit.token.mint, val);
                      }}
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <a href={blinkUrl} target="_blank" rel="noopener">
                      <button type="button">Stamp Proof via Solana Blink</button>
                    </a>
                    <a href={audit.token.sourceUrl} target="_blank" rel="noopener">
                      <button type="button" className="ghost">Inspect Raw CoinGecko JSON</button>
                    </a>
                  </div>
                </>
              ) : (
                <p style={{ color: 'var(--muted)' }}>Loading live CoinGecko Solana token audit...</p>
              )}
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>DEX Pool Depth Breakdown</h3>
              {audit && audit.token.pools.length > 0 ? (
                <table className="num">
                  <thead>
                    <tr>
                      <th>DEX</th>
                      <th>Pool Reserve</th>
                      <th>24h Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.token.pools.slice(0, 6).map((p) => (
                      <tr key={p.address}>
                        <td className="mono">{p.dex}</td>
                        <td>{fmtUsd(p.reserveUsd)}</td>
                        <td>{fmtUsd(p.volume24hUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p style={{ color: 'var(--muted)' }}>No active DEX pools found for this mint.</p>
              )}
              {audit && (
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 12, wordBreak: 'break-all' }}>
                  Source: {audit.token.poolsSourceUrl}
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="index">
          <h2>Live Solana Long-Tail Index (CoinGecko Onchain)</h2>
          <p style={{ color: 'var(--muted)', margin: '0 0 16px' }}>
            Click any trending Solana token to inspect its pool reserves and simulate exit slippage.
          </p>
          <div className="card" style={{ overflowX: 'auto' }}>
            <table className="num">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Paper FDV</th>
                  <th>Pool Reserve</th>
                  <th>$5k Sell Cashout</th>
                  <th>Ghost Cap %</th>
                  <th>Verdict</th>
                </tr>
              </thead>
              <tbody>
                {trending.map((row) => (
                  <tr
                    key={row.mint}
                    className="clickable"
                    onClick={() => {
                      setMintInput(row.mint);
                      runTokenAudit(row.mint, tradeSize);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <td>
                      <strong>{row.symbol}</strong>{' '}
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {row.mint.slice(0, 4)}...{row.mint.slice(-4)}
                      </span>
                    </td>
                    <td>{fmtUsd(row.fdvUsd)}</td>
                    <td>{fmtUsd(row.reserveUsd)}</td>
                    <td>{fmtUsd(row.ghostCap.tradeRealExitUsd)}</td>
                    <td>{row.ghostCap.ghostCapPct}%</td>
                    <td>
                      <span
                        className={
                          row.ghostCap.verdict === 'HEALTHY'
                            ? 'badge badge-ok'
                            : row.ghostCap.verdict === 'THIN'
                            ? 'badge badge-warn'
                            : 'badge badge-err'
                        }
                      >
                        {row.ghostCap.verdict}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {trendingSource && (
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 12 }}>
                Live Feed: {trendingSource}
              </div>
            )}
          </div>
        </section>

        <section id="wallet">
          <h2>Zero-Wallet Portfolio Truth Check (Solana RPC + CoinGecko)</h2>
          <p style={{ color: 'var(--muted)', margin: '0 0 16px' }}>
            Paste any Solana wallet address (no wallet connection required) to compare displayed token value against real exitable cash.
          </p>
          <div className="search-row" style={{ marginBottom: 18 }}>
            <input
              type="text"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Solana wallet address..."
              aria-label="Solana wallet address"
            />
            <button onClick={() => runWalletAudit(walletInput)} disabled={loadingWallet}>
              {loadingWallet ? 'Scanning...' : 'Scan Wallet'}
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setWalletInput(DEMO_WALLET);
                runWalletAudit(DEMO_WALLET);
              }}
            >
              Try Demo Wallet
            </button>
          </div>

          {walletData && (
            <div className="card">
              <div className="kpi-row num" style={{ marginTop: 0 }}>
                <div className="kpi">
                  <div className="kpi-val">{walletData.solBalance} SOL</div>
                  <div className="kpi-lbl">Native SOL Balance</div>
                </div>
                <div className="kpi">
                  <div className="kpi-val">{fmtUsd(walletData.totalPaperUsd)}</div>
                  <div className="kpi-lbl">Displayed Token Value</div>
                </div>
                <div className="kpi">
                  <div className="kpi-val" style={{ color: 'var(--ok)' }}>{fmtUsd(walletData.totalRealUsd)}</div>
                  <div className="kpi-lbl">Real Exitable Cashout</div>
                </div>
              </div>
              {walletData.holdings.length > 0 ? (
                <table className="num">
                  <thead>
                    <tr>
                      <th>Token</th>
                      <th>Balance</th>
                      <th>Displayed Value</th>
                      <th>Real Cashout</th>
                      <th>Ghost Cap %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {walletData.holdings.map((h) => (
                      <tr key={h.mint}>
                        <td><strong>{h.symbol}</strong></td>
                        <td>{h.uiAmount.toLocaleString()}</td>
                        <td>{fmtUsd(h.paperValueUsd)}</td>
                        <td style={{ color: 'var(--ok)', fontWeight: 600 }}>{fmtUsd(h.realCashoutUsd)}</td>
                        <td>{h.ghostCapPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p style={{ color: 'var(--muted)' }}>No priced SPL token holdings found in this wallet.</p>
              )}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
