import { NextRequest, NextResponse } from 'next/server';
import { fetchWalletHoldings } from '@/lib/solana';
import { fetchSolanaTokenAudit } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address')?.trim();
  if (!address) {
    return NextResponse.json({ error: 'Missing ?address= Solana wallet' }, { status: 400 });
  }

  try {
    const { solBalance, holdings } = await fetchWalletHoldings(address);
    const audited = await Promise.all(
      holdings.slice(0, 6).map(async (h) => {
        try {
          const t = await fetchSolanaTokenAudit(h.mint);
          const paperValueUsd = Number((h.uiAmount * t.priceUsd).toFixed(2));
          const gc = computeGhostCap(t.fdvUsd, t.pools, paperValueUsd);
          return {
            mint: h.mint,
            symbol: t.symbol,
            uiAmount: h.uiAmount,
            priceUsd: t.priceUsd,
            paperValueUsd,
            realCashoutUsd: gc.tradeRealExitUsd,
            ghostCapPct: gc.ghostCapPct,
            verdict: gc.verdict,
            sourceUrl: t.sourceUrl,
          };
        } catch {
          return null;
        }
      })
    );

    const rows = audited.filter((x): x is NonNullable<typeof x> => x !== null);
    const totalPaperUsd = Number(rows.reduce((s, r) => s + r.paperValueUsd, 0).toFixed(2));
    const totalRealUsd = Number(rows.reduce((s, r) => s + r.realCashoutUsd, 0).toFixed(2));

    return NextResponse.json({
      address,
      solBalance,
      totalPaperUsd,
      totalRealUsd,
      holdings: rows,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid Solana wallet or RPC error' },
      { status: 400 }
    );
  }
}
