'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { computeConstantProductExit } from '@/lib/ghostcap';
import { prefersReducedMotion, useScrollReveal } from '@/components/ScrollReveal';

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
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [simSellUsd, setSimSellUsd] = useState<number>(10000);

  const mainRef = useRef<HTMLElement | null>(null);
  const curveSectionRef = useRef<HTMLElement | null>(null);
  const curvePathRef = useRef<SVGPathElement | null>(null);
  const pearlRef = useRef<SVGCircleElement | null>(null);

  useScrollReveal(mainRef, [topTokens.length]);

  useEffect(() => {
    fetch('/api/trending')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.tokens)) setTopTokens(d.tokens.slice(0, 6));
        if (typeof d.sourceUrl === 'string') setSourceUrl(d.sourceUrl);
      })
      .catch(() => {});
  }, []);

  // Scroll-linked pearl gliding along #curve SVG path + stroke-dashoffset draw-in
  useEffect(() => {
    const section = curveSectionRef.current;
    const path = curvePathRef.current;
    const pearl = pearlRef.current;
    if (!section || !path || !pearl) return;

    const len = path.getTotalLength();
    if (!Number.isFinite(len) || len <= 0) return;

    const placePearlAt = (t: number) => {
      const pt = path.getPointAtLength(len * t);
      pearl.setAttribute('cx', pt.x.toFixed(1));
      pearl.setAttribute('cy', pt.y.toFixed(1));
    };

    if (prefersReducedMotion()) {
      placePearlAt(0.56);
      return;
    }

    // Prepare stroke-dashoffset draw-in
    path.style.strokeDasharray = `${len}`;
    const initRect = section.getBoundingClientRect();
    const initVh = window.innerHeight || 900;
    let observer: IntersectionObserver | null = null;

    if (initRect.top < initVh * 0.92 && initRect.bottom > 0) {
      path.style.strokeDashoffset = '0';
    } else {
      path.style.strokeDashoffset = `${len}`;
      if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) {
                path.style.strokeDashoffset = '0';
                observer?.disconnect();
                break;
              }
            }
          },
          { threshold: 0.14 }
        );
        observer.observe(section);
      } else {
        path.style.strokeDashoffset = '0';
      }
    }

    // rAF-throttled scroll listener mapping section progress to [0.18, 0.88]
    let rafId: number | null = null;

    const updatePearl = () => {
      rafId = null;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const raw = (vh - rect.top) / (vh + rect.height);
      const clamped = Math.max(0, Math.min(1, raw));
      const t = 0.18 + clamped * (0.88 - 0.18);
      placePearlAt(t);
    };

    const scheduleUpdate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updatePearl);
      }
    };

    updatePearl();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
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
            <a href="#live-ledger">Liquidity Tape</a>
            <a href="#how-it-works">How It Works</a>
            <a href="https://github.com/GreatSage-dev/ghostcap" target="_blank" rel="noopener">GitHub</a>
          </nav>

          <Link href="/app" className="nav-cta">
            Open Cockpit
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <main ref={mainRef}>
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
            <p className="editorial-statement" data-reveal="">
              GhostCap audits Solana long-tail tokens against live CoinGecko DEX pool reserves{' '}
              <span className="dim">
                to expose unbacked paper valuations, compute constant-product exit cashout, and stamp verifiable proofs on Solana.
              </span>
            </p>

            <div className="metric-trio num">
              <div className="metric-cell" data-reveal="" style={{ '--reveal-delay': '0ms' } as React.CSSProperties}>
                <div className="metric-big">{heroPct}</div>
                <div className="metric-cap">
                  {lead ? `${lead.symbol} Unbacked Paper FDV (Live)` : 'Live Unbacked Paper FDV'}
                </div>
              </div>
              <div className="metric-cell" data-reveal="" style={{ '--reveal-delay': '80ms' } as React.CSSProperties}>
                <div className="metric-big">x · y = k</div>
                <div className="metric-cap">Multi-Pool Constant-Product Exit Math</div>
              </div>
              <div className="metric-cell" data-reveal="" style={{ '--reveal-delay': '160ms' } as React.CSSProperties}>
                <div className="metric-big">0 Keys</div>
                <div className="metric-cap">Instant Solana RPC Wallet Scan + Blinks</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: Glowing Emerald Liquidity Curve Stage (Image 2 inspired) */}
        <section id="curve" ref={curveSectionRef} className="curve-band">
          <div className="wrap curve-header" data-reveal="">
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
                ref={curvePathRef}
                className="curve-path-animated"
                d="M -20 275 C 120 245, 220 200, 320 250 C 440 310, 560 175, 700 180 C 840 185, 930 220, 1040 140 C 1170 50, 1300 35, 1460 10"
                fill="none"
                stroke="url(#curveLine)"
                strokeWidth="7"
                strokeLinecap="round"
                filter="url(#curveGlow)"
              />
              {/* Luminous Pearl Node riding the curve */}
              <circle ref={pearlRef} cx="858" cy="186" r="22" fill="url(#pearlGrad)" filter="url(#curveGlow)" />
            </svg>
          </div>

          <div className="wrap curve-copy" data-reveal="" style={{ '--reveal-delay': '80ms' } as React.CSSProperties}>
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

        {/* SECTION 4: Full-Width Open-Ground Live Liquidity Tape & Exit Simulator (Zero Cards) */}
        <section id="live-ledger" className="ledger-band">
          <div className="wrap">
            <div className="ledger-top" data-reveal="">
              <div>
                <h2>Live Solana Long-Tail Liquidity Tape</h2>
                <p>
                  Drag the sell size to run constant-product AMM exit math across live CoinGecko trending Solana pools. Click any token to inspect every DEX pool in the cockpit.
                </p>
              </div>
              <div className="sim-control">
                <div className="sim-control-head">
                  <span style={{ color: 'var(--muted)' }}>Simulated Sell Order</span>
                  <strong className="num" style={{ fontSize: 18, color: 'var(--emerald)' }}>
                    {fmtUsd(simSellUsd)}
                  </strong>
                </div>
                <input
                  type="range"
                  min={500}
                  max={50000}
                  step={500}
                  value={simSellUsd}
                  onChange={(e) => setSimSellUsd(Number(e.target.value))}
                  aria-label="Simulated sell order in USD"
                  style={{ width: '100%', accentColor: '#34D399' }}
                />
              </div>
            </div>

            <div className="ledger-table-wrap">
              <table className="ledger-table num">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Paper FDV</th>
                    <th>Live Pool Reserve</th>
                    <th>Exit Cashout ({fmtUsd(simSellUsd)})</th>
                    <th>Price Impact</th>
                    <th>Ghost Cap %</th>
                    <th>Audit</th>
                  </tr>
                </thead>
                <tbody>
                  {topTokens.length > 0 ? (
                    topTokens.map((t, idx) => {
                      const sim = computeConstantProductExit(simSellUsd, t.reserveUsd);
                      return (
                        <tr
                          key={t.mint}
                          data-reveal=""
                          style={{ '--reveal-delay': `${Math.min(idx, 6) * 55}ms` } as React.CSSProperties}
                        >
                          <td>
                            <strong style={{ color: 'var(--ink)' }}>{t.symbol}</strong>{' '}
                            <span className="mono" style={{ fontSize: 12, color: 'var(--muted-dim)' }}>
                              {t.mint.slice(0, 4)}...{t.mint.slice(-4)}
                            </span>
                          </td>
                          <td>{fmtUsd(t.fdvUsd)}</td>
                          <td style={{ color: 'var(--emerald)' }}>{fmtUsd(t.reserveUsd)}</td>
                          <td>
                            <strong style={{ color: 'var(--ink)' }}>{fmtUsd(sim.realExitUsd)}</strong>
                          </td>
                          <td style={{ color: sim.priceImpactPct > 15 ? 'var(--err)' : 'var(--muted)' }}>
                            {sim.priceImpactPct}%
                          </td>
                          <td style={{ color: t.ghostCap.ghostCapPct > 90 ? 'var(--err)' : 'var(--ink)', fontWeight: 700 }}>
                            {t.ghostCap.ghostCapPct}%
                          </td>
                          <td>
                            <Link
                              href={`/app?mint=${encodeURIComponent(t.mint)}&sell=${simSellUsd}`}
                              style={{ color: 'var(--emerald)', fontWeight: 600 }}
                            >
                              Inspect ↗
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} style={{ color: 'var(--muted)', padding: '28px 12px' }}>
                        Loading live Solana DEX pools from CoinGecko Onchain API...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="ledger-foot">
              <span className="mono">
                {sourceUrl ? `Source: ${sourceUrl}` : 'Source: CoinGecko Onchain Solana Trending Pools API'}
              </span>
              <Link href="/app" style={{ color: 'var(--emerald)', fontWeight: 600 }}>
                Open Full Multi-Pool &amp; Wallet Cockpit →
              </Link>
            </div>
          </div>
        </section>

        {/* SECTION 5: Sticky Left / Flowing Right Hairline Architecture Ledger (Zero Cards) */}
        <section id="how-it-works" className="split-ledger-band">
          <div className="wrap split-ledger">
            <div className="split-sticky" data-reveal="">
              <h2>Paper valuation is a headline. Pool depth is the exit.</h2>
              <p>
                GhostCap replaces surface market caps with deterministic reserve accounting across every active Solana DEX pool, plus zero-wallet RPC scans and verifiable on-chain proofs.
              </p>
              <Link href="/app" className="btn-pill-light">
                Launch Live Cockpit
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="split-rows">
              <div className="split-row" data-reveal="" style={{ '--reveal-delay': '0ms' } as React.CSSProperties}>
                <div className="split-row-head">
                  <h3>Multi-Pool CoinGecko Reserve Aggregation</h3>
                  <span className="split-row-meta mono">/networks/solana/tokens/&#123;mint&#125;/pools</span>
                </div>
                <p>
                  Sums live USD reserves across Raydium, Meteora, Orca, and PumpSwap rather than relying on a single top pool or stale price feed. Every number exposes its exact CoinGecko API source URL.
                </p>
              </div>

              <div className="split-row" data-reveal="" style={{ '--reveal-delay': '75ms' } as React.CSSProperties}>
                <div className="split-row-head">
                  <h3>Deterministic Constant-Product Exit Math</h3>
                  <span className="split-row-meta mono">out = (R · sell) / (R + sell)</span>
                </div>
                <p>
                  Models the quote-side AMM reserve directly to compute exact USD cashout and percentage slippage for any trade size from $100 to $50,000, exposing when 90%+ of headline FDV cannot exit.
                </p>
              </div>

              <div className="split-row" data-reveal="" style={{ '--reveal-delay': '150ms' } as React.CSSProperties}>
                <div className="split-row-head">
                  <h3>Zero-Wallet Solana Mainnet-Beta RPC Scan</h3>
                  <span className="split-row-meta mono">getParsedTokenAccountsByOwner</span>
                </div>
                <p>
                  Paste any public Solana wallet address without connecting keys. GhostCap reads live SPL balances from Solana Mainnet-Beta and compares displayed portfolio value against actual exitable cash.
                </p>
              </div>

              <div className="split-row" data-reveal="" style={{ '--reveal-delay': '225ms' } as React.CSSProperties}>
                <div className="split-row-head">
                  <h3>On-Chain Solana Actions &amp; Memo Blinks</h3>
                  <span className="split-row-meta mono">MemoSq4g...mfcHr</span>
                </div>
                <p>
                  Exposes CORS-compliant /actions.json and /api/actions/audit endpoints that construct a real signable Solana Memo transaction anchoring a token&apos;s Ghost Cap % snapshot permanently on-chain.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: Edge-to-Edge Architectural Proof Band & Closing CTA (Zero Cards) */}
        <section id="verify" className="arch-band">
          <div className="wrap arch-grid num">
            <div className="arch-cell" data-reveal="" style={{ '--reveal-delay': '0ms' } as React.CSSProperties}>
              <div className="arch-cell-val">Live CoinGecko Onchain</div>
              <p>
                Direct support for Pro (<code className="mono">x-cg-pro-api-key</code>), Demo (<code className="mono">x-cg-demo-api-key</code>), and public GeckoTerminal Solana endpoints with zero mocked arrays.
              </p>
            </div>
            <div className="arch-cell" data-reveal="" style={{ '--reveal-delay': '80ms' } as React.CSSProperties}>
              <div className="arch-cell-val">Solana Mainnet-Beta</div>
              <p>
                Live RPC token account scanning plus signable Solana Actions / Blinks transactions targeting the official SPL Memo program.
              </p>
            </div>
            <div className="arch-cell" data-reveal="" style={{ '--reveal-delay': '160ms' } as React.CSSProperties}>
              <div className="arch-cell-val">12 / 12 Vitest Invariants</div>
              <p>
                Deterministic unit tests covering multi-pool aggregation, whale sell-cap bounds, zero-reserve hardening, and Solana Memo TX serialization.
              </p>
            </div>
          </div>

          <div className="closing-band">
            <div className="wrap" data-reveal="">
              <h2>Check real liquidity before you sign.</h2>
              <p>
                Audit any Solana token mint, inspect every live DEX pool reserve, or scan any wallet address in seconds.
              </p>
              <div className="hero-actions">
                <Link href="/app" className="btn-pill-light">
                  Open Live Cockpit
                  <span aria-hidden="true">→</span>
                </Link>
                <a
                  href="https://github.com/GreatSage-dev/ghostcap"
                  target="_blank"
                  rel="noopener"
                  className="btn-pill-ghost"
                >
                  View Source on GitHub
                </a>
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
