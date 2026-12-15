'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { computeConstantProductExit, GhostCapResult, PoolInfo } from '@/lib/ghostcap';
import {
  buildAuditMarkdownReport,
  copyTextToClipboard,
  downloadPoolsCsv,
  EXIT_LADDER_TIERS,
  fmtTierLabel,
  fmtUsd,
  getBrowserSolanaProvider,
  loadWatchlist,
  saveWatchlist,
  syncCockpitUrl,
  TokenAuditPayload,
  WatchlistItem,
} from '@/components/cockpit/cockpitUtils';
import './cockpit.css';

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
const DEFAULT_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

type CopyKey = 'link' | 'blink' | 'markdown' | null;

export default function CockpitPage() {
  const [trending, setTrending] = useState<TrendingRow[]>([]);
  const [trendingSource, setTrendingSource] = useState('');
  const [mintInput, setMintInput] = useState(DEFAULT_MINT);
  const [tradeSize, setTradeSize] = useState(5000);
  const [audit, setAudit] = useState<TokenAuditPayload | null>(null);
  const [loadingToken, setLoadingToken] = useState(false);

  const [walletInput, setWalletInput] = useState(DEMO_WALLET);
  const [walletData, setWalletData] = useState<WalletAuditResponse | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [connectingWallet, setConnectingWallet] = useState(false);
  const [walletNotice, setWalletNotice] = useState<{
    tone: 'ok' | 'warn';
    text: string;
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<CopyKey>(null);
  const [origin, setOrigin] = useState('');

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashCopied = useCallback((key: Exclude<CopyKey, null>) => {
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  }, []);

  const runTokenAudit = useCallback(async (mint: string, size: number) => {
    const trimmed = mint.trim();
    if (!trimmed) return;
    setLoadingToken(true);
    setErrorMsg(null);
    syncCockpitUrl({ mint: trimmed, sell: size });
    try {
      const res = await fetch(
        `/api/token?mint=${encodeURIComponent(trimmed)}&tradeSize=${Math.round(size)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Token lookup failed');
      setAudit(data);
      // Keep pinned watchlist metadata fresh if this mint is already saved
      setWatchlist((prev) => {
        const idx = prev.findIndex((item) => item.mint === data.token.mint);
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          symbol: data.token.symbol,
          name: data.token.name,
          ghostCapPct: data.ghostCap.ghostCapPct,
          verdict: data.ghostCap.verdict,
        };
        saveWatchlist(next);
        return next;
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Token lookup failed');
    } finally {
      setLoadingToken(false);
    }
  }, []);

  const runWalletAudit = useCallback(async (addr: string) => {
    const trimmed = addr.trim();
    if (!trimmed) return;
    setLoadingWallet(true);
    setErrorMsg(null);
    syncCockpitUrl({ wallet: trimmed });
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wallet lookup failed');
      setWalletData(data);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Wallet lookup failed');
    } finally {
      setLoadingWallet(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    setWatchlist(loadWatchlist());

    const params = new URLSearchParams(window.location.search);
    const urlMint = params.get('mint')?.trim() || '';
    const urlSellRaw = Number(params.get('sell'));
    const initialSell =
      Number.isFinite(urlSellRaw) && urlSellRaw >= 100 && urlSellRaw <= 50000
        ? Math.round(urlSellRaw)
        : 5000;
    const urlWallet = params.get('wallet')?.trim() || '';

    setTradeSize(initialSell);

    if (urlMint) {
      setMintInput(urlMint);
      runTokenAudit(urlMint, initialSell);
    }

    if (urlWallet) {
      setWalletInput(urlWallet);
      runWalletAudit(urlWallet);
    }

    fetch('/api/trending')
      .then((r) => r.json())
      .then((d) => {
        if (d.tokens) {
          setTrending(d.tokens);
          setTrendingSource(d.sourceUrl || '');
          if (!urlMint && d.tokens[0]?.mint) {
            setMintInput(d.tokens[0].mint);
            runTokenAudit(d.tokens[0].mint, initialSell);
          }
        }
      })
      .catch(() => {});

    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [runTokenAudit, runWalletAudit]);

  const liveExit = useMemo(() => {
    if (!audit) return { realExitUsd: 0, priceImpactPct: 0 };
    return computeConstantProductExit(tradeSize, audit.ghostCap.poolReserveUsd);
  }, [audit, tradeSize]);

  const exitLadder = useMemo(() => {
    if (!audit) return [];
    return EXIT_LADDER_TIERS.map((size) => {
      const res = computeConstantProductExit(size, audit.ghostCap.poolReserveUsd);
      return {
        size,
        label: fmtTierLabel(size),
        realExitUsd: res.realExitUsd,
        priceImpactPct: res.priceImpactPct,
      };
    });
  }, [audit]);

  const isPinned = Boolean(
    audit && watchlist.some((item) => item.mint === audit.token.mint)
  );

  function handleTogglePin() {
    if (!audit) return;
    setWatchlist((prev) => {
      const exists = prev.some((item) => item.mint === audit.token.mint);
      const next = exists
        ? prev.filter((item) => item.mint !== audit.token.mint)
        : [
            {
              mint: audit.token.mint,
              symbol: audit.token.symbol,
              name: audit.token.name,
              ghostCapPct: audit.ghostCap.ghostCapPct,
              verdict: audit.ghostCap.verdict,
              savedAt: new Date().toISOString(),
            },
            ...prev,
          ].slice(0, 12);
      saveWatchlist(next);
      return next;
    });
  }

  function handleRemoveWatchlist(mint: string) {
    setWatchlist((prev) => {
      const next = prev.filter((item) => item.mint !== mint);
      saveWatchlist(next);
      return next;
    });
  }

  function handleSelectSellSize(val: number) {
    setTradeSize(val);
    syncCockpitUrl({ mint: audit?.token.mint || mintInput, sell: val });
  }

  async function handleCopyAuditLink() {
    syncCockpitUrl({
      mint: audit?.token.mint || mintInput,
      sell: tradeSize,
      wallet: walletData?.address,
    });
    const ok = await copyTextToClipboard(window.location.href);
    if (ok) flashCopied('link');
  }

  async function handleCopyBlinkUrl() {
    if (!audit || blinkUrl === '#') return;
    const ok = await copyTextToClipboard(blinkUrl);
    if (ok) flashCopied('blink');
  }

  async function handleCopyMarkdownReport() {
    if (!audit) return;
    const md = buildAuditMarkdownReport(
      audit,
      tradeSize,
      liveExit.realExitUsd,
      liveExit.priceImpactPct
    );
    const ok = await copyTextToClipboard(md);
    if (ok) flashCopied('markdown');
  }

  function handleExportPoolsCsv() {
    if (!audit || audit.token.pools.length === 0) return;
    downloadPoolsCsv(audit.token.symbol, audit.token.pools);
  }

  async function handleConnectBrowserWallet() {
    const detected = getBrowserSolanaProvider();
    if (!detected) {
      setWalletNotice({
        tone: 'warn',
        text: 'No Solana browser wallet (Phantom or Solflare) detected. Paste any public Solana address above or click Try Demo Wallet.',
      });
      return;
    }

    setConnectingWallet(true);
    setWalletNotice(null);
    try {
      const resp = await detected.provider.connect();
      const pubkey =
        resp?.publicKey?.toString() || detected.provider.publicKey?.toString() || '';
      if (!pubkey) {
        throw new Error('Wallet connected without returning a public key.');
      }
      setWalletInput(pubkey);
      setWalletNotice({
        tone: 'ok',
        text: `Connected ${detected.label}: ${pubkey.slice(0, 4)}...${pubkey.slice(-4)}`,
      });
      await runWalletAudit(pubkey);
    } catch (e) {
      const message =
        e instanceof Error && e.message
          ? e.message
          : 'Wallet connection was rejected. Paste any public Solana address or click Try Demo Wallet.';
      setWalletNotice({ tone: 'warn', text: message });
    } finally {
      setConnectingWallet(false);
    }
  }

  function auditTokenFromRow(mint: string) {
    setMintInput(mint);
    runTokenAudit(mint, tradeSize);
    const topEl = document.getElementById('token-audit');
    if (topEl) {
      topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const badgeClass =
    audit?.ghostCap.verdict === 'HEALTHY'
      ? 'badge badge-ok'
      : audit?.ghostCap.verdict === 'THIN'
      ? 'badge badge-warn'
      : 'badge badge-err';

  const blinkUrl =
    audit && origin
      ? `https://dial.to/?action=solana-action:${encodeURIComponent(
          `${origin}/api/actions/audit?mint=${audit.token.mint}`
        )}`
      : '#';

  const pools: PoolInfo[] = audit?.token.pools ?? [];

  return (
    <>
      <header className="site-header">
        <div className="nav-inner">
          <Link href="/" className="nav-brand">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" rx="4" stroke="#34D399" strokeWidth="1.8" />
              <path
                d="M5 13L9 9L12 11L15 6"
                stroke="#F3F7F4"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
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
          <div style={{ minWidth: 0 }}>
            <h1>Live Liquidity Cockpit</h1>
            <p style={{ margin: '6px 0 0', color: 'var(--muted)' }}>
              Real CoinGecko Onchain DEX pool reserves + constant-product exit math + Solana Memo
              Blinks.
            </p>
          </div>
          <div className="cockpit-bar-actions">
            <form
              className="search-row"
              onSubmit={(e) => {
                e.preventDefault();
                runTokenAudit(mintInput, tradeSize);
              }}
            >
              <input
                type="text"
                className="input-dark"
                value={mintInput}
                onChange={(e) => setMintInput(e.target.value)}
                placeholder="Paste Solana token mint..."
                aria-label="Solana token mint address"
              />
              <button type="submit" className="btn-emerald" disabled={loadingToken}>
                {loadingToken ? 'Auditing...' : 'Audit'}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={handleCopyAuditLink}
                title="Copy shareable deep link for this audit"
              >
                {copiedKey === 'link' ? 'Copied ✓' : 'Copy Audit Link'}
              </button>
            </form>
          </div>
        </div>

        {/* Watchlist Strip */}
        <section className="watchlist-strip" aria-label="Pinned token watchlist">
          <span className="watchlist-label">Watchlist</span>
          {watchlist.length > 0 ? (
            <div className="watchlist-items">
              {watchlist.map((item) => {
                const active = audit?.token.mint === item.mint;
                return (
                  <div
                    key={item.mint}
                    className={`watchlist-chip${active ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="watchlist-chip-btn"
                      onClick={() => auditTokenFromRow(item.mint)}
                      title={`Audit ${item.name} (${item.symbol})`}
                    >
                      <strong>{item.symbol}</strong>
                      <span className="watchlist-chip-pct num">
                        {item.ghostCapPct}%
                      </span>
                    </button>
                    <button
                      type="button"
                      className="watchlist-chip-remove"
                      onClick={() => handleRemoveWatchlist(item.mint)}
                      aria-label={`Remove ${item.symbol} from watchlist`}
                      title={`Remove ${item.symbol}`}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <span className="watchlist-empty">
              Pin any audited token below to track and switch in 1 click.
            </span>
          )}
        </section>

        {errorMsg && <p style={{ color: 'var(--err)', marginTop: 0 }}>{errorMsg}</p>}

        <div className="grid-2">
          <div className="panel">
            {audit ? (
              <>
                <div className="audit-head">
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <h2 style={{ margin: 0, fontSize: 22 }}>
                      {audit.token.name} ({audit.token.symbol})
                    </h2>
                    <div
                      className="mono"
                      style={{
                        fontSize: 12,
                        color: 'var(--muted)',
                        marginTop: 3,
                        wordBreak: 'break-all',
                      }}
                    >
                      {audit.token.mint}
                    </div>
                  </div>
                  <div className="audit-head-right">
                    <button
                      type="button"
                      className={`btn-compact${isPinned ? ' is-pinned' : ''}`}
                      onClick={handleTogglePin}
                    >
                      {isPinned ? 'Pinned ✓' : 'Pin to Watchlist'}
                    </button>
                    <span className={badgeClass}>{audit.ghostCap.verdict}</span>
                  </div>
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
                    <div
                      className="kpi-val"
                      style={{
                        color: audit.ghostCap.ghostCapPct > 90 ? 'var(--err)' : 'var(--ink)',
                      }}
                    >
                      {audit.ghostCap.ghostCapPct}%
                    </div>
                    <div className="kpi-lbl">Ghost Cap (Unbacked)</div>
                  </div>
                </div>

                {/* Interactive Sell Size Slider */}
                <div
                  style={{
                    marginTop: 16,
                    paddingTop: 16,
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 6,
                      fontSize: 13.5,
                      marginBottom: 8,
                    }}
                  >
                    <span>
                      Sell Size: <strong className="num">{fmtUsd(tradeSize)}</strong>
                    </span>
                    <span className="num">
                      Real Cashout:{' '}
                      <strong style={{ color: 'var(--emerald)' }}>
                        {fmtUsd(liveExit.realExitUsd)}
                      </strong>{' '}
                      ({liveExit.priceImpactPct}% impact)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={50000}
                    step={100}
                    value={tradeSize}
                    aria-label="Simulated sell size in USD"
                    onChange={(e) => handleSelectSellSize(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#34D399' }}
                  />
                </div>

                {/* 5-Tier Exit Slippage Ladder */}
                <div className="ladder-section">
                  <div className="ladder-head">
                    <span className="ladder-title">Exit Slippage Ladder</span>
                    <span className="ladder-hint">Click any tier to simulate</span>
                  </div>
                  <div className="ladder-grid num">
                    {exitLadder.map((tier) => {
                      const impactClass =
                        tier.priceImpactPct < 5
                          ? 'impact-ok'
                          : tier.priceImpactPct < 25
                          ? 'impact-warn'
                          : 'impact-err';
                      return (
                        <button
                          key={tier.size}
                          type="button"
                          className={`ladder-cell${tradeSize === tier.size ? ' is-selected' : ''}`}
                          onClick={() => handleSelectSellSize(tier.size)}
                        >
                          <span className="ladder-size">Sell {tier.label}</span>
                          <span className="ladder-cash">{fmtUsd(tier.realExitUsd)}</span>
                          <span className={`ladder-impact ${impactClass}`}>
                            -{tier.priceImpactPct}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trade Action Rail */}
                <div className="action-rail">
                  <div className="action-row">
                    <a
                      href={blinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-emerald"
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      Stamp Proof via Solana Blink
                    </a>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleCopyBlinkUrl}
                    >
                      {copiedKey === 'blink' ? 'Copied ✓' : 'Copy Blink URL'}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleCopyMarkdownReport}
                    >
                      {copiedKey === 'markdown' ? 'Copied ✓' : 'Copy Audit Report (Markdown)'}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={handleExportPoolsCsv}
                      disabled={pools.length === 0}
                    >
                      Export Pools CSV
                    </button>
                  </div>

                  <div className="verify-links">
                    <span className="verify-label">Verify &amp; Trade:</span>
                    <a
                      href={`https://solscan.io/token/${encodeURIComponent(audit.token.mint)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="verify-link"
                    >
                      Solscan ↗
                    </a>
                    <a
                      href={`https://jup.ag/swap/SOL-${encodeURIComponent(audit.token.mint)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="verify-link"
                    >
                      Jupiter ↗
                    </a>
                    <a
                      href={audit.token.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="verify-link"
                    >
                      Raw CoinGecko JSON ↗
                    </a>
                  </div>
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--muted)' }}>Loading live CoinGecko Solana audit...</p>
            )}
          </div>

          <div className="panel">
            <div className="pool-panel-head">
              <h3 style={{ margin: 0, fontSize: 17 }}>DEX Pool Depth Breakdown</h3>
              {audit && pools.length > 0 && (
                <button
                  type="button"
                  className="btn-compact"
                  onClick={handleExportPoolsCsv}
                >
                  Download CSV
                </button>
              )}
            </div>
            {audit && pools.length > 0 ? (
              <div className="table-scroll">
                <table className="num">
                  <thead>
                    <tr>
                      <th>DEX</th>
                      <th>Pool Reserve</th>
                      <th>24h Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pools.slice(0, 6).map((p) => (
                      <tr key={p.address}>
                        <td className="mono">{p.dex}</td>
                        <td style={{ color: 'var(--emerald)' }}>{fmtUsd(p.reserveUsd)}</td>
                        <td>{fmtUsd(p.volume24hUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--muted)' }}>No active DEX pools found.</p>
            )}
            {audit && (
              <div
                className="mono"
                style={{
                  fontSize: 11.5,
                  color: 'var(--muted-dim)',
                  marginTop: 14,
                  wordBreak: 'break-all',
                }}
              >
                Source: {audit.token.poolsSourceUrl}
              </div>
            )}
          </div>
        </div>

        <div id="index" className="panel" style={{ marginTop: 28 }}>
          <h2 style={{ margin: '0 0 14px', fontSize: 20 }}>Live Solana Long-Tail Index</h2>
          <div className="table-scroll">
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
                    onClick={() => auditTokenFromRow(row.mint)}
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
          </div>
          {trendingSource && (
            <div
              className="mono"
              style={{
                fontSize: 11.5,
                color: 'var(--muted-dim)',
                marginTop: 12,
                wordBreak: 'break-all',
              }}
            >
              Live Feed: {trendingSource}
            </div>
          )}
        </div>

        <div id="wallet" className="panel" style={{ marginTop: 28 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>Portfolio Truth Check</h2>
          <p style={{ margin: '0 0 16px', color: 'var(--muted)' }}>
            Connect Phantom / Solflare or scan any public Solana address via Mainnet-Beta RPC to
            compare displayed token value against real exitable cash.
          </p>
          <form
            className="search-row"
            style={{ marginBottom: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              runWalletAudit(walletInput);
            }}
          >
            <input
              type="text"
              className="input-dark"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Solana wallet address..."
              aria-label="Solana wallet address"
            />
            <button
              type="button"
              className="btn-emerald"
              onClick={handleConnectBrowserWallet}
              disabled={connectingWallet || loadingWallet}
            >
              {connectingWallet ? 'Connecting...' : 'Connect Wallet'}
            </button>
            <button type="submit" className="btn-outline" disabled={loadingWallet}>
              {loadingWallet ? 'Scanning...' : 'Scan Wallet'}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setWalletNotice(null);
                setWalletInput(DEMO_WALLET);
                runWalletAudit(DEMO_WALLET);
              }}
              disabled={loadingWallet}
            >
              Try Demo Wallet
            </button>
          </form>

          {walletNotice && (
            <div
              className={`wallet-notice ${
                walletNotice.tone === 'ok' ? 'is-ok' : 'is-warn'
              }`}
              role="status"
            >
              {walletNotice.text}
            </div>
          )}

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
                  <div className="kpi-val" style={{ color: 'var(--emerald)' }}>
                    {fmtUsd(walletData.totalRealUsd)}
                  </div>
                  <div className="kpi-lbl">Real Exitable Cashout</div>
                </div>
              </div>
              {walletData.holdings.length > 0 ? (
                <>
                  <p className="wallet-holding-hint">
                    Click any holding row to run a full liquidity audit at the top of the cockpit.
                  </p>
                  <div className="table-scroll">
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
                          <tr
                            key={h.mint}
                            className="clickable"
                            onClick={() => auditTokenFromRow(h.mint)}
                            title={`Audit ${h.symbol} in Liquidity Cockpit`}
                          >
                            <td>
                              <strong>{h.symbol}</strong>
                              <span className="audit-pill-hint">Audit ↑</span>
                            </td>
                            <td>{h.uiAmount.toLocaleString()}</td>
                            <td>{fmtUsd(h.paperValueUsd)}</td>
                            <td style={{ color: 'var(--emerald)', fontWeight: 600 }}>
                              {fmtUsd(h.realCashoutUsd)}
                            </td>
                            <td>{h.ghostCapPct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p style={{ color: 'var(--muted)' }}>
                  No priced SPL token holdings found in this wallet.
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
