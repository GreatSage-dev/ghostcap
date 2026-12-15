'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

interface TrendingRow {
  mint: string;
  symbol: string;
  name: string;
  fdvUsd: number;
  reserveUsd: number;
  dex: string;
  ghostCap: {
    ghostCapPct: number;
    tradeRealExitUsd: number;
    priceImpactPct: number;
    verdict: string;
  };
}

function fmtUsd(n: number) {
  if (!Number.isFinite(n)) return '$0';
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

export default function LandingPage() {
  const [topTokens, setTopTokens] = useState<TrendingRow[]>([]);

  useEffect(() => {
    fetch('/api/trending')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.tokens)) setTopTokens(d.tokens.slice(0, 4));
      })
      .catch(() => {});
  }, []);

  const lead = topTokens[0];
  const heroPct = lead ? `${lead.ghostCap.ghostCapPct.toFixed(1)}%` : '92.9%';

  return (
    <>
      {/* Minimal Floating Pill Nav (Image 3 inspired) */}
      <header className="site-header">
        <div className="nav-inner">
          <Link href="/" className="nav-brand">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" rx="4" stroke="#34D399" strokeWidth="1.8" />
              <path d="M5 13L9 9L12 11L15 6" stroke="#F3F7F4" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>GhostCap</span>
          </Link>

          <nav className="nav-pills" aria-label="Primary">
            <a href="#thesis">Thesis</a>
            <a href="#curve">Live Signal</a>
            <a href="#tools">Tools</a>
            <a href="https://github.com/GreatSage-dev/ghostcap" target="_blank" rel="noopener">GitHub</a>
          </nav>

          <Link href="/app" className="nav-cta">
            Open Cockpit
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <main>
        {/* SECTION 1: Luminous Curved Emerald Light-Ribbon Hero (Image 1 inspired) */}
        <section className="hero-stage">
          <svg
            className="hero-arc-svg"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <filter id="arcBlurWide" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="55" />
              </filter>
              <filter id="arcBlurTight" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="16" />
              </filter>
              <linearGradient id="emeraldSweep" x1="0%" y1="0%" x2="100%" y2="85%">
                <stop offset="0%" stopColor="#166534" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#A7F3D0" stopOpacity="1" />
                <stop offset="72%" stopColor="#22C55E" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#052E16" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            {/* Wide atmospheric green sweep */}
            <path
              d="M 290 -110 C 170 430, 320 820, 740 830 C 1100 840, 1340 520, 1520 120"
              fill="none"
              stroke="url(#emeraldSweep)"
              strokeWidth="175"
              strokeLinecap="round"
              filter="url(#arcBlurWide)"
              opacity="0.72"
            />
            {/* Bright optical core filament */}
            <path
              d="M 310 -80 C 210 420, 360 790, 740 805 C 1080 818, 1320 500, 1490 140"
              fill="none"
              stroke="#ECFDF5"
              strokeWidth="26"
              strokeLinecap="round"
              filter="url(#arcBlurTight)"
              opacity="0.88"
            />
          </svg>

          <div className="hero-content">
            <h1 className="hero-title">
              See Real{' '}
              <span className="italic-tail">Cash.</span>
            </h1>
            <p className="hero-sub">
              Every Solana long-tail token prints a headline market cap. GhostCap measures the actual exitable USD inside live CoinGecko DEX pools before you trade.
            </p>
            <div className="hero-actions">
              <Link href="/app" className="btn-pill-light">
                Launch Live Cockpit
                <span aria-hidden="true">→</span>
              </Link>
              <a href="#curve" className="btn-pill-ghost">
                Inspect Live Signal
              </a>
            </div>
          </div>
        </section>

        {/* SECTION 2: Editorial Statement + 3-Metric Hairline Strip (Image 4 inspired) */}
        <section id="thesis" className="editorial-band">
          <div className="wrap">
            <p className="editorial-statement">
              GhostCap audits Solana long-tail tokens against live CoinGecko DEX pool reserves{' '}
              <span className="dim">
                to expose unbacked paper valuations, compute constant-product exit cashout, and stamp verifiable proofs on Solana.
              </span>
            </p>

            <div className="metric-trio num">
              <div className="metric-cell">
                <div className="metric-big">{heroPct}</div>
                <div className="metric-cap">
                  {lead ? `${lead.symbol} Unbacked Paper FDV (Live)` : 'Live Unbacked Paper FDV'}
                </div>
              </div>
              <div className="metric-cell">
                <div className="metric-big">x · y = k</div>
                <div className="metric-cap">Multi-Pool Constant-Product Exit Math</div>
              </div>
              <div className="metric-cell">
                <div className="metric-big">0 Keys</div>
                <div className="metric-cap">Instant Solana RPC Wallet Scan + Blinks</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Glowing Emerald Liquidity Curve Stage (Image 2 inspired) */}
        <section id="curve" className="curve-band">
          <div className="wrap curve-header">
            <div className="curve-kicker">
              <span>{lead ? `Live CoinGecko Signal · ${lead.symbol}` : 'Live Solana Long-Tail Signal'}</span>
              <span style={{ color: 'var(--emerald)' }}>↗</span>
            </div>
            <div className="curve-number num">{heroPct}</div>
          </div>

          <div className="curve-svg-wrap" aria-hidden="true">
            <svg viewBox="0 0 1440 340" style={{ width: '100%', height: 'auto', display: 'block' }}>
              <defs>
                <filter id="curveGlow" x="-20%" y="-40%" width="140%" height="180%">
                  <feGaussianBlur stdDeviation="10" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <linearGradient id="curveLine" x1="0%" y1="50%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#065F46" stopOpacity="0.25" />
                  <stop offset="40%" stopColor="#34D399" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#D1FAE5" stopOpacity="1" />
                </linearGradient>
                <radialGradient id="pearlGrad" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#A7F3D0" />
                  <stop offset="100%" stopColor="#065F46" />
                </radialGradient>
              </defs>
              <path
                d="M -20 275 C 120 245, 220 200, 320 250 C 440 310, 560 175, 700 180 C 840 185, 930 220, 1040 140 C 1170 50, 1300 35, 1460 10"
                fill="none"
                stroke="url(#curveLine)"
                strokeWidth="7"
                strokeLinecap="round"
                filter="url(#curveGlow)"
              />
              {/* Luminous Pearl Node riding the curve */}
              <circle cx="858" cy="186" r="22" fill="url(#pearlGrad)" filter="url(#curveGlow)" />
            </svg>
          </div>

          <div className="wrap curve-copy">
            <h3>Real Pool Depth, Not Paper Illusions</h3>
            <p>
              {lead
                ? `${lead.name} (${lead.symbol}) displays ${fmtUsd(lead.fdvUsd)} in paper market cap against ${fmtUsd(lead.reserveUsd)} in live pool reserves. Every figure links directly to its CoinGecko API endpoint.`
                : 'GhostCap sums live Raydium, Meteora, Orca, and PumpSwap reserves from CoinGecko Onchain API so you see exact sellable cash before signing.'}
            </p>
            <Link href="/app" className="btn-pill-ghost">
              → Try Interactive Cockpit
            </Link>
          </div>
        </section>

        {/* SECTION 4: Two-Column Sculptural Feature Showcase (Image 4 bottom inspired) */}
        <section id="tools" className="showcase-band">
          <div className="wrap">
            <div className="showcase-frame">
              <div className="showcase-head">
                <h2>Essential Tools For Solana Traders</h2>
                <p>Live CoinGecko pool reserves paired with zero-wallet Solana RPC inspection and on-chain Memo Blinks.</p>
              </div>

              <div className="showcase-grid">
                <div className="feature-card">
                  <div className="feature-preview num">
                    <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 10, fontWeight: 600 }}>
                      LIVE TRENDING SOLANA LONG TAIL
                    </div>
                    {topTokens.length > 0 ? (
                      topTokens.slice(0, 3).map((t) => (
                        <div
                          key={t.mint}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '84px 1fr auto',
                            alignItems: 'center',
                            gap: 8,
                            padding: '8px 0',
                            borderBottom: '1px solid #EEF1EE',
                            fontSize: 13.5,
                          }}
                        >
                          <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.symbol}</strong>
                          <span style={{ color: '#4B5563' }}>{fmtUsd(t.fdvUsd)} FDV</span>
                          <span style={{ color: '#B42318', fontWeight: 700, textAlign: 'right' }}>{t.ghostCap.ghostCapPct}% Ghost</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ fontSize: 13.5, color: '#6B7280' }}>Loading live CoinGecko pools...</div>
                    )}
                  </div>
                  <div>
                    <h3>Constant-Product Exit Simulator</h3>
                    <p>Drag sell size from $100 to $50,000 and watch exact AMM price impact across every Solana DEX pool.</p>
                  </div>
                </div>

                <div className="feature-card">
                  <div className="feature-preview num">
                    <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 8, fontWeight: 600 }}>
                      SOLANA RPC + BLINKS ON-CHAIN PROOF
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 8 }}>
                      Paper vs. Cashout
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5, marginBottom: 12 }}>
                      <span style={{ background: '#E6F5EF', color: '#12805C', padding: '4px 10px', borderRadius: 6, fontWeight: 600 }}>
                        Zero-Wallet RPC Scan
                      </span>
                      <span style={{ background: '#EEF2F6', color: '#0F1419', padding: '4px 10px', borderRadius: 6, fontWeight: 600 }}>
                        actions.json Solana Blink
                      </span>
                    </div>
                    <div
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        color: '#4B5563',
                        paddingTop: 10,
                        borderTop: '1px solid #EEF1EE',
                      }}
                    >
                      <span>MemoSq4g...mfcHr</span>
                      <span style={{ color: '#12805C', fontWeight: 600 }}>Mainnet-Beta RPC</span>
                    </div>
                  </div>
                  <div>
                    <h3>Wallet Truth Check &amp; Memo Blinks</h3>
                    <p>Paste any Solana address to compare displayed balances against real cashout value, and stamp snapshots on-chain.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="wrap">
        <span>GhostCap · CoinGecko API × Superteam Long Tail Hackathon (MIT)</span>
        <span>
          <Link href="/app" style={{ color: 'var(--emerald)', marginRight: 18 }}>Open Cockpit ↗</Link>
          <a href="https://github.com/GreatSage-dev/ghostcap" target="_blank" rel="noopener">github.com/GreatSage-dev/ghostcap</a>
        </span>
      </footer>
    </>
  );
}
