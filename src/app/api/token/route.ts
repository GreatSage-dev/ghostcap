import { NextRequest, NextResponse } from 'next/server';
import { fetchSolanaTokenAudit } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim();
  const tradeSize = Number(req.nextUrl.searchParams.get('tradeSize') ?? 5000) || 5000;

  if (!mint) {
    return NextResponse.json({ error: 'Missing ?mint= Solana token address' }, { status: 400 });
  }

  try {
    const token = await fetchSolanaTokenAudit(mint);
    const ghostCap = computeGhostCap(token.fdvUsd, token.pools, tradeSize);
    return NextResponse.json({ token, ghostCap });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch token from CoinGecko' },
      { status: 502 }
    );
  }
}
