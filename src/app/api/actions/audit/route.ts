import { NextRequest, NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { fetchSolanaTokenAudit } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';
import { buildGhostCapMemoTransaction, SOLANA_RPC } from '@/lib/solana';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept-Encoding',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim() || 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  try {
    const token = await fetchSolanaTokenAudit(mint);
    const gc = computeGhostCap(token.fdvUsd, token.pools, 5000);
    return NextResponse.json(
      {
        title: `GhostCap Audit: ${token.symbol} (${gc.ghostCapPct}% Ghost Cap)`,
        icon: 'https://cutover-sigma.vercel.app/assets/hero-brake-rig.jpg',
        description: `Paper FDV: $${gc.paperCapUsd.toLocaleString()} | Pool Reserve: $${gc.poolReserveUsd.toLocaleString()} | $5,000 Sell -> $${gc.tradeRealExitUsd.toLocaleString()} (${gc.priceImpactPct}% impact). Stamp this CoinGecko-sourced audit on Solana.`,
        label: 'Stamp GhostCap Proof on Solana',
      },
      { headers: CORS }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500, headers: CORS });
  }
}

export async function POST(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim() || 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  try {
    const body = await req.json();
    const account = new PublicKey(body.account);
    const token = await fetchSolanaTokenAudit(mint);
    const gc = computeGhostCap(token.fdvUsd, token.pools, 5000);

    const conn = new Connection(SOLANA_RPC, 'confirmed');
    const { blockhash } = await conn.getLatestBlockhash();
    const memo = JSON.stringify({
      app: 'GhostCap',
      mint,
      symbol: token.symbol,
      paperCapUsd: gc.paperCapUsd,
      poolReserveUsd: gc.poolReserveUsd,
      ghostCapPct: gc.ghostCapPct,
      exit5kUsd: gc.tradeRealExitUsd,
      ts: token.fetchedAt,
    });

    const tx = buildGhostCapMemoTransaction(account, memo, blockhash);
    const serialized = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');

    return NextResponse.json(
      {
        transaction: serialized,
        message: `Stamped ${token.symbol} (${gc.ghostCapPct}% Ghost Cap) on Solana`,
      },
      { headers: CORS }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400, headers: CORS });
  }
}
