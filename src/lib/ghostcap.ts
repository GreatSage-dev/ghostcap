export interface PoolInfo {
  address: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
}

export interface GhostCapResult {
  paperCapUsd: number;
  poolReserveUsd: number;
  /** Maximum theoretical quote USD extractable across pools (50% of total pool reserve in x*y=k) */
  maxTheoreticalExitUsd: number;
  /** Realizable USD for a specific trade size using constant-product AMM slippage */
  tradePaperUsd: number;
  tradeRealExitUsd: number;
  priceImpactPct: number;
  /** Percentage of Paper Market Cap that is unbacked by pool liquidity (0..100) */
  ghostCapPct: number;
  verdict: 'HEALTHY' | 'THIN' | 'GHOST_CAP';
}

/**
 * Deterministic constant-product (x * y = k) exit-cashout calculator.
 * Given a paper sell size in USD and total pool reserve in USD (50% base / 50% quote),
 * quote_reserve = reserveUsd / 2.
 * Selling delta_x worth of base into the pool yields:
 *   delta_y = quote_reserve * (delta_x / (quote_reserve + delta_x))
 */
export function computeConstantProductExit(paperSellUsd: number, totalReserveUsd: number): {
  realExitUsd: number;
  priceImpactPct: number;
} {
  if (!Number.isFinite(paperSellUsd) || paperSellUsd <= 0) {
    return { realExitUsd: 0, priceImpactPct: 0 };
  }
  if (!Number.isFinite(totalReserveUsd) || totalReserveUsd <= 0) {
    return { realExitUsd: 0, priceImpactPct: 100 };
  }
  const quoteReserve = totalReserveUsd / 2;
  const realExitUsd = quoteReserve * (paperSellUsd / (quoteReserve + paperSellUsd));
  const impact = Math.max(0, Math.min(100, (1 - realExitUsd / paperSellUsd) * 100));
  return {
    realExitUsd: Number(realExitUsd.toFixed(2)),
    priceImpactPct: Number(impact.toFixed(2)),
  };
}

export function computeGhostCap(
  paperCapUsd: number,
  pools: PoolInfo[],
  tradeSizeUsd = 5000
): GhostCapResult {
  const safePaper = Number.isFinite(paperCapUsd) && paperCapUsd > 0 ? paperCapUsd : 0;
  const totalReserveUsd = pools.reduce(
    (sum, p) => sum + (Number.isFinite(p.reserveUsd) && p.reserveUsd > 0 ? p.reserveUsd : 0),
    0
  );
  const maxTheoreticalExitUsd = Number((totalReserveUsd / 2).toFixed(2));
  const { realExitUsd, priceImpactPct } = computeConstantProductExit(tradeSizeUsd, totalReserveUsd);

  let ghostCapPct = 100;
  if (safePaper > 0) {
    const backedRatio = Math.min(1, maxTheoreticalExitUsd / safePaper);
    ghostCapPct = Number(((1 - backedRatio) * 100).toFixed(2));
  } else if (totalReserveUsd > 0) {
    ghostCapPct = 0;
  }

  let verdict: GhostCapResult['verdict'] = 'GHOST_CAP';
  if (ghostCapPct < 60 && priceImpactPct < 5) {
    verdict = 'HEALTHY';
  } else if (ghostCapPct < 90 && priceImpactPct < 25) {
    verdict = 'THIN';
  }

  return {
    paperCapUsd: Number(safePaper.toFixed(2)),
    poolReserveUsd: Number(totalReserveUsd.toFixed(2)),
    maxTheoreticalExitUsd,
    tradePaperUsd: tradeSizeUsd,
    tradeRealExitUsd: realExitUsd,
    priceImpactPct,
    ghostCapPct,
    verdict,
  };
}
