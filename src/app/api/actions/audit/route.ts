import { NextRequest, NextResponse } from 'next/server';
import { Connection, PublicKey } from '@solana/web3.js';
import { fetchSolanaTokenAudit } from '@/lib/coingecko';
import { computeGhostCap } from '@/lib/ghostcap';
import { buildGhostCapMemoTransaction, isValidSolanaAddress, SOLANA_RPC } from '@/lib/solana';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept-Encoding',
  'Access-Control-Expose-Headers': 'X-Action-Version, X-Blockchain-Ids',
  'X-Action-Version': '2.2',
  'X-Blockchain-Ids': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim() || 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: 'Invalid Solana mint address' }, { status: 400, headers: CORS });
  }
  try {
    const token = await fetchSolanaTokenAudit(mint);
    const gc = computeGhostCap(token.fdvUsd, token.pools, 5000);
    return NextResponse.json(
      {
        title: `GhostCap Audit: ${token.symbol} (${gc.ghostCapPct}% Ghost Cap)`,
        icon: `${req.nextUrl.origin}/blink-icon.svg`,
        description: `Paper FDV: $${gc.paperCapUsd.toLocaleString()} | Pool Reserve: $${gc.poolReserveUsd.toLocaleString()} | $5,000 Sell -> $${gc.tradeRealExitUsd.toLocaleString()} (${gc.priceImpactPct}% impact). Stamp this CoinGecko-sourced audit on Solana.`,
        label: 'Stamp GhostCap Proof on Solana',
      },
      { headers: CORS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to fetch live token pool data from CoinGecko.' },
      { status: 502, headers: CORS }
    );
  }
}

export async function POST(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get('mint')?.trim() || 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ error: 'Invalid Solana mint address' }, { status: 400, headers: CORS });
  }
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
  } catch {
    return NextResponse.json(
      { error: 'Invalid Solana account or failed to build Memo transaction.' },
      { status: 400, headers: CORS }
    );
  }
}
