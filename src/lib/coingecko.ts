import { PoolInfo } from './ghostcap';

export interface TokenAuditData {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number;
  fdvUsd: number;
  pools: PoolInfo[];
  sourceUrl: string;
  poolsSourceUrl: string;
  fetchedAt: string;
}

export interface TrendingTokenRow {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number;
  fdvUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  dex: string;
  poolAddress: string;
  sourceUrl: string;
}

function getCoinGeckoConfig(): { baseUrl: string; headers: Record<string, string>; tier: string } {
  const proKey = process.env.COINGECKO_PRO_API_KEY?.trim();
  if (proKey) {
    return {
      baseUrl: 'https://pro-api.coingecko.com/api/v3/onchain',
      headers: { 'x-cg-pro-api-key': proKey, Accept: 'application/json' },
      tier: 'pro',
    };
  }
  const demoKey = process.env.COINGECKO_DEMO_API_KEY?.trim();
  if (demoKey) {
    return {
      baseUrl: 'https://api.coingecko.com/api/v3/onchain',
      headers: { 'x-cg-demo-api-key': demoKey, Accept: 'application/json' },
      tier: 'demo',
    };
  }
  return {
    baseUrl: 'https://api.geckoterminal.com/api/v2',
    headers: { Accept: 'application/json' },
    tier: 'public-onchain',
  };
}

async function fetchJson(url: string, headers: Record<string, string>) {
  const res = await fetch(url, {
    headers,
    next: { revalidate: 20 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`CoinGecko API ${res.status}`);
  }
  return res.json();
}

export async function fetchTrendingSolanaTokens(): Promise<{
  tokens: TrendingTokenRow[];
  sourceUrl: string;
  tier: string;
}> {
  const { baseUrl, headers, tier } = getCoinGeckoConfig();
  const url = `${baseUrl}/networks/solana/trending_pools?include=base_token&page=1`;
  const json = await fetchJson(url, headers);

  const includedMap = new Map<string, { symbol?: string; name?: string; address?: string }>();
  for (const inc of json.included ?? []) {
    if (inc.type === 'token' && inc.id) {
      includedMap.set(inc.id, inc.attributes ?? {});
    }
  }

  const seenMints = new Set<string>();
  const tokens: TrendingTokenRow[] = [];

  for (const pool of json.data ?? []) {
    const attr = pool.attributes ?? {};
    const baseTokenId: string | undefined = pool.relationships?.base_token?.data?.id;
    const baseMeta = baseTokenId ? includedMap.get(baseTokenId) : undefined;
    const mint = baseMeta?.address || (baseTokenId ? baseTokenId.replace(/^solana_/, '') : '');
    if (!mint || seenMints.has(mint)) continue;
    seenMints.add(mint);

    const rawName: string = attr.name || baseMeta?.symbol || 'TOKEN';
    const symbol = baseMeta?.symbol || rawName.split('/')[0]?.trim() || 'TOKEN';
    const priceUsd = Number(attr.base_token_price_usd ?? 0);
    const fdvUsd = Number(attr.fdv_usd ?? attr.market_cap_usd ?? 0);
    const reserveUsd = Number(attr.reserve_in_usd ?? 0);
    const volume24hUsd = Number(attr.volume_usd?.h24 ?? 0);
    const dexId: string = pool.relationships?.dex?.data?.id ?? 'solana-dex';

    tokens.push({
      mint,
      symbol,
      name: baseMeta?.name || symbol,
      priceUsd: Number.isFinite(priceUsd) ? priceUsd : 0,
      fdvUsd: Number.isFinite(fdvUsd) ? fdvUsd : 0,
      reserveUsd: Number.isFinite(reserveUsd) ? reserveUsd : 0,
      volume24hUsd: Number.isFinite(volume24hUsd) ? volume24hUsd : 0,
      dex: dexId,
      poolAddress: attr.address ?? '',
      sourceUrl: url,
    });
  }

  return { tokens: tokens.slice(0, 12), sourceUrl: url, tier };
}

export async function fetchSolanaTokenAudit(mint: string): Promise<TokenAuditData> {
  const { baseUrl, headers } = getCoinGeckoConfig();
  const tokenUrl = `${baseUrl}/networks/solana/tokens/${encodeURIComponent(mint)}`;
  const poolsUrl = `${baseUrl}/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`;

  const [tokJson, poolsJson] = await Promise.all([
    fetchJson(tokenUrl, headers),
    fetchJson(poolsUrl, headers),
  ]);

  const attr = tokJson.data?.attributes ?? {};
  const pools: PoolInfo[] = (poolsJson.data ?? []).slice(0, 10).map((p: Record<string, unknown>) => {
    const pa = (p.attributes ?? {}) as Record<string, unknown>;
    const rel = (p.relationships ?? {}) as Record<string, { data?: { id?: string } }>;
    const vol = (pa.volume_usd ?? {}) as Record<string, unknown>;
    return {
      address: String(pa.address ?? ''),
      dex: String(rel.dex?.data?.id ?? 'dex'),
      reserveUsd: Number(pa.reserve_in_usd ?? 0) || 0,
      volume24hUsd: Number(vol.h24 ?? 0) || 0,
    };
  });

  return {
    mint,
    symbol: String(attr.symbol ?? 'TOKEN'),
    name: String(attr.name ?? 'Solana Token'),
    priceUsd: Number(attr.price_usd ?? 0) || 0,
    fdvUsd: Number(attr.fdv_usd ?? attr.market_cap_usd ?? 0) || 0,
    pools,
    sourceUrl: tokenUrl,
    poolsSourceUrl: poolsUrl,
    fetchedAt: new Date().toISOString(),
  };
}
