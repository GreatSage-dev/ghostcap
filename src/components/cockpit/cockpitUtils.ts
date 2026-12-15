import { computeConstantProductExit, GhostCapResult, PoolInfo } from '@/lib/ghostcap';

export const WATCHLIST_STORAGE_KEY = 'ghostcap_watchlist_v1';
export const EXIT_LADDER_TIERS = [1000, 5000, 10000, 25000, 50000] as const;

export interface WatchlistItem {
  mint: string;
  symbol: string;
  name: string;
  ghostCapPct: number;
  verdict: GhostCapResult['verdict'];
  savedAt: string;
}

export interface TokenAuditPayload {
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

export function fmtUsd(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(2)}`;
}

export function fmtTierLabel(size: number): string {
  return size >= 1000 ? `$${size / 1000}k` : `$${size}`;
}

export function loadWatchlist(): WatchlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WatchlistItem =>
        Boolean(item && typeof item.mint === 'string' && typeof item.symbol === 'string')
    );
  } catch {
    return [];
  }
}

export function saveWatchlist(items: WatchlistItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildAuditMarkdownReport(
  audit: TokenAuditPayload,
  tradeSize: number,
  liveExitUsd: number,
  liveImpactPct: number
): string {
  const ladderLines = EXIT_LADDER_TIERS.map((size) => {
    const { realExitUsd, priceImpactPct } = computeConstantProductExit(
      size,
      audit.ghostCap.poolReserveUsd
    );
    return `- ${fmtTierLabel(size)} sell -> ${fmtUsd(realExitUsd)} (${priceImpactPct}% impact)`;
  }).join('\n');

  return [
    `# GhostCap Liquidity Audit: ${audit.token.name} (${audit.token.symbol})`,
    `- **Mint:** \`${audit.token.mint}\``,
    `- **Verdict:** ${audit.ghostCap.verdict} (${audit.ghostCap.ghostCapPct}% Ghost Cap)`,
    `- **Paper FDV:** ${fmtUsd(audit.ghostCap.paperCapUsd)}`,
    `- **DEX Pool Reserves:** ${fmtUsd(audit.ghostCap.poolReserveUsd)}`,
    `- **Selected Exit (${fmtUsd(tradeSize)}):** ${fmtUsd(liveExitUsd)} (${liveImpactPct}% impact)`,
    '',
    '## Exit Slippage Ladder (x*y=k)',
    ladderLines,
    '',
    `- **CoinGecko Source:** ${audit.token.sourceUrl}`,
    `- **Audited At:** ${audit.token.fetchedAt}`,
  ].join('\n');
}

function csvEscape(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadPoolsCsv(symbol: string, pools: PoolInfo[]): void {
  if (typeof window === 'undefined') return;
  const header = ['dex', 'pool_address', 'reserve_usd', 'volume_24h_usd'].join(',');
  const rows = pools.map((p) =>
    [csvEscape(p.dex), csvEscape(p.address), csvEscape(p.reserveUsd), csvEscape(p.volume24hUsd)].join(
      ','
    )
  );
  const csvContent = [header, ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeSymbol = (symbol || 'TOKEN').replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase() || 'TOKEN';
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `ghostcap-${safeSymbol}-pools.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface SolanaWalletProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string } | null;
  connect: () => Promise<{ publicKey?: { toString(): string } } | void>;
}

declare global {
  interface Window {
    solana?: SolanaWalletProvider;
    phantom?: { solana?: SolanaWalletProvider };
    solflare?: SolanaWalletProvider;
  }
}

export function getBrowserSolanaProvider(): {
  provider: SolanaWalletProvider;
  label: string;
} | null {
  if (typeof window === 'undefined') return null;
  if (window.phantom?.solana) {
    return { provider: window.phantom.solana, label: 'Phantom' };
  }
  if (window.solana) {
    const label = window.solana.isPhantom
      ? 'Phantom'
      : window.solana.isSolflare
      ? 'Solflare'
      : 'Solana Wallet';
    return { provider: window.solana, label };
  }
  if (window.solflare) {
    return { provider: window.solflare, label: 'Solflare' };
  }
  return null;
}

export function syncCockpitUrl(params: {
  mint?: string;
  sell?: number;
  wallet?: string;
}): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (params.mint && params.mint.trim()) {
    url.searchParams.set('mint', params.mint.trim());
  }
  if (typeof params.sell === 'number' && Number.isFinite(params.sell) && params.sell > 0) {
    url.searchParams.set('sell', String(Math.round(params.sell)));
  }
  if (params.wallet && params.wallet.trim()) {
    url.searchParams.set('wallet', params.wallet.trim());
  }
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}
