'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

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

export default function CockpitPage() {
  const [trending, setTrending] = useState<TrendingRow[]>([]);
  const [trendingSource, setTrendingSource] = useState('');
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
    ? `https://dial.to/?action=solana-action:${encodeURIComponent(
        `${typeof window !== 'undefined' ? window.location.origin : ''}/api/actions/audit?mint=${audit.token.mint}`
      )}`
    : '#';

  return (
    <>
      <header className="site-header">
        <div className="nav-inner">
          <Link href="/" className="nav-brand">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" rx="4" stroke="#34D399" strokeWidth="1.8" />
              <path d="M5 13L9 9L12 11L15 6" stroke="#F3F7F4" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>GhostCap Cockpit</span>
          </Link>

          <nav className="nav-pills" aria-label="Cockpit">
            <a href="#token-audit">Token Audit</a>
            <a href="#index">Long-Tail Index</a>
            <a href="#wallet">Wallet Scan</a>
          </nav>

          <Link href="/" className="nav-cta">
            ← Overview
          </Link>
        </div>
      </header>

      <main className="wrap cockpit-main">
        <div className="cockpit-bar" id="token-audit">
          <div>
            <h1>Live Liquidity Cockpit</h1>
            <p style={{ margin: '6px 0 0', color: 'var(--muted)' }}>
              Real CoinGecko Onchain DEX pool reserves + constant-product exit math + Solana Memo Blinks.
            </p>
          </div>
          <div className="search-row" style={{ flex: 1, maxWidth: 580 }}>
            <input
              type="text"
              className="input-dark"
              value={mintInput}
              onChange={(e) => setMintInput(e.target.value)}
              placeholder="Paste Solana token mint..."
              aria-label="Solana token mint address"
            />
            <button className="btn-emerald" onClick={() => runTokenAudit(mintInput, tradeSize)} disabled={loadingToken}>
              {loadingToken ? 'Auditing...' : 'Audit'}
            </button>
          </div>
        </div>
        {errorMsg && <p style={{ color: 'var(--err)' }}>{errorMsg}</p>}

        <div className="grid-2">
          <div className="panel">
            {audit ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                    <h2 style={{ margin: 0, fontSize: 22 }}>
                      {audit.token.name} ({audit.token.symbol})
                    </h2>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3, wordBreak: 'break-all' }}>
                      {audit.token.mint}
                    </div>
                  </div>
                  <span className={badgeClass}>{audit.ghostCap.verdict}</span>
                </div>

                <div className="kpi-row num">
                  <div className="kpi">
                    <div className="kpi-val">{fmtUsd(audit.ghostCap.paperCapUsd)}</div>
                    <div className="kpi-lbl">Paper Market Cap</div>
                  </div>
                  <div className="kpi">
                    <div className="kpi-val" style={{ color: 'var(--emerald)' }}>
                      {fmtUsd(audit.ghostCap.poolReserveUsd)}
                    </div>
                    <div className="kpi-lbl">DEX Pool Reserves</div>
                  </div>
                  <div className="kpi">
                    <div className="kpi-val" style={{ color: audit.ghostCap.ghostCapPct > 90 ? 'var(--err)' : 'var(--ink)' }}>
                      {audit.ghostCap.ghostCapPct}%
                    </div>
                    <div className="kpi-lbl">Ghost Cap (Unbacked)</div>
                  </div>
                </div>

                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 13.5, marginBottom: 8 }}>
                    <span>Sell Size: <strong className="num">{fmtUsd(tradeSize)}</strong></span>
                    <span className="num">
                      Real Cashout: <strong style={{ color: 'var(--emerald)' }}>{fmtUsd(audit.ghostCap.tradeRealExitUsd)}</strong> ({audit.ghostCap.priceImpactPct}% impact)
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
                    style={{ width: '100%', accentColor: '#34D399' }}
                  />
                </div>

                <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a href={blinkUrl} target="_blank" rel="noopener">
                    <button type="button" className="btn-emerald">Stamp Proof via Solana Blink</button>
                  </a>
                  <a href={audit.token.sourceUrl} target="_blank" rel="noopener">
                    <button type="button" className="btn-outline">Raw CoinGecko JSON</button>
                  </a>
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--muted)' }}>Loading live CoinGecko Solana audit...</p>
            )}
          </div>

          <div className="panel">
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
                      <td style={{ color: 'var(--emerald)' }}>{fmtUsd(p.reserveUsd)}</td>
                      <td>{fmtUsd(p.volume24hUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: 'var(--muted)' }}>No active DEX pools found.</p>
            )}
            {audit && (
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted-dim)', marginTop: 14, wordBreak: 'break-all' }}>
                Source: {audit.token.poolsSourceUrl}
              </div>
            )}
          </div>
        </div>

        <div id="index" className="panel" style={{ marginTop: 28, overflowX: 'auto' }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 20 }}>Live Solana Long-Tail Index</h2>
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
                  <td style={{ color: 'var(--emerald)' }}>{fmtUsd(row.reserveUsd)}</td>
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
            <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted-dim)', marginTop: 12 }}>
              Live Feed: {trendingSource}
            </div>
          )}
        </div>

        <div id="wallet" className="panel" style={{ marginTop: 28 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>Zero-Wallet Portfolio Truth Check</h2>
          <p style={{ margin: '0 0 16px', color: 'var(--muted)' }}>
            Scan any Solana wallet via Mainnet-Beta RPC to compare displayed token value against real exitable cash.
          </p>
          <div className="search-row" style={{ marginBottom: 18 }}>
            <input
              type="text"
              className="input-dark"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Solana wallet address..."
              aria-label="Solana wallet address"
            />
            <button className="btn-emerald" onClick={() => runWalletAudit(walletInput)} disabled={loadingWallet}>
              {loadingWallet ? 'Scanning...' : 'Scan Wallet'}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setWalletInput(DEMO_WALLET);
                runWalletAudit(DEMO_WALLET);
              }}
            >
              Try Demo Wallet
            </button>
          </div>

          {walletData && (
            <>
              <div className="kpi-row num" style={{ marginTop: 0 }}>
                <div className="kpi">
                  <div className="kpi-val">{walletData.solBalance} SOL</div>
                  <div className="kpi-lbl">Native SOL</div>
                </div>
                <div className="kpi">
                  <div className="kpi-val">{fmtUsd(walletData.totalPaperUsd)}</div>
                  <div className="kpi-lbl">Displayed Token Value</div>
                </div>
                <div className="kpi">
                  <div className="kpi-val" style={{ color: 'var(--emerald)' }}>{fmtUsd(walletData.totalRealUsd)}</div>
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
                        <td style={{ color: 'var(--emerald)', fontWeight: 600 }}>{fmtUsd(h.realCashoutUsd)}</td>
                        <td>{h.ghostCapPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p style={{ color: 'var(--muted)' }}>No priced SPL token holdings found in this wallet.</p>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
