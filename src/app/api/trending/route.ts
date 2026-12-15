import { NextResponse } from 'next/server';
import { fetchTrendingSolanaTokens } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';

export async function GET() {
  try {
    const { tokens, sourceUrl, tier } = await fetchTrendingSolanaTokens();
    const enriched = tokens.map((t) => {
      const gc = computeGhostCap(
        t.fdvUsd,
        [{ address: t.poolAddress, dex: t.dex, reserveUsd: t.reserveUsd, volume24hUsd: t.volume24hUsd }],
        5000
      );
      return { ...t, ghostCap: gc };
    });
    return NextResponse.json({ tokens: enriched, sourceUrl, tier });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch CoinGecko trending pools' },
      { status: 502 }
    );
  }
}
