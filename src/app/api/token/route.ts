import { NextRequest, NextResponse } from 'next/server';
import { fetchSolanaTokenAudit } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';
import { isValidSolanaAddress } from '@/lib/solana';

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim() || '';
  const rawTrade = Number(req.nextUrl.searchParams.get('tradeSize') ?? 5000);
  const tradeSize = Number.isFinite(rawTrade)
    ? Math.min(10_000_000, Math.max(1, rawTrade))
    : 5000;

  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: 'Invalid or missing ?mint= Solana token address' }, { status: 400 });
  }

  try {
    const token = await fetchSolanaTokenAudit(mint);
    const ghostCap = computeGhostCap(token.fdvUsd, token.pools, tradeSize);
    return NextResponse.json({ token, ghostCap });
  } catch {
    return NextResponse.json(
      { error: 'Unable to fetch live pool reserves from CoinGecko right now. Please retry.' },
      { status: 502 }
    );
  }
}
