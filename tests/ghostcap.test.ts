import { describe, expect, it } from 'vitest';
import { Keypair } from '@solana/web3.js';
import { computeConstantProductExit, computeGhostCap } from '../src/lib/ghostcap';
import {
  buildGhostCapMemoTransaction,
  isValidSolanaAddress,
  MEMO_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} from '../src/lib/solana';

describe('GhostCap constant-product AMM & adversarial edge-case suite', () => {
  it('computes exact x*y=k exit cashout and price impact', () => {
    const res = computeConstantProductExit(5000, 100000);
    expect(res.realExitUsd).toBe(4545.45);
    expect(res.priceImpactPct).toBe(9.09);
  });

  it('aggregates multiple DEX pools (Raydium + Meteora + PumpSwap) cleanly', () => {
    const gc = computeGhostCap(
      10_000_000,
      [
        { address: 'p1', dex: 'raydium', reserveUsd: 200_000, volume24hUsd: 500_000 },
        { address: 'p2', dex: 'meteora', reserveUsd: 300_000, volume24hUsd: 400_000 },
        { address: 'p3', dex: 'pumpswap', reserveUsd: 100_000, volume24hUsd: 200_000 },
      ],
      10_000
    );
    expect(gc.poolReserveUsd).toBe(600_000);
    expect(gc.maxTheoreticalExitUsd).toBe(300_000);
    expect(gc.ghostCapPct).toBe(97);
    expect(gc.tradeRealExitUsd).toBe(9677.42);
  });

  it('never allows whale sell cashout to exceed theoretical quote reserve (reserve/2)', () => {
    const res = computeConstantProductExit(100_000_000, 50_000);
    expect(res.realExitUsd).toBeLessThanOrEqual(25_000);
    expect(res.priceImpactPct).toBeGreaterThan(99.9);
  });

  it('is strictly monotonic: larger sell size always causes equal or higher price impact', () => {
    const s1 = computeConstantProductExit(500, 80_000);
    const s2 = computeConstantProductExit(5_000, 80_000);
    const s3 = computeConstantProductExit(50_000, 80_000);
    expect(s1.priceImpactPct).toBeLessThan(s2.priceImpactPct);
    expect(s2.priceImpactPct).toBeLessThan(s3.priceImpactPct);
  });

  it('flags thin long-tail token as GHOST_CAP when paper FDV dwarfs pool reserves', () => {
    const gc = computeGhostCap(
      18_400_000,
      [{ address: 'pool1', dex: 'raydium', reserveUsd: 41_000, volume24hUsd: 120_000 }],
      5000
    );
    expect(gc.maxTheoreticalExitUsd).toBe(20500);
    expect(gc.ghostCapPct).toBe(99.89);
    expect(gc.verdict).toBe('GHOST_CAP');
  });

  it('marks moderately backed pool with moderate impact as THIN', () => {
    const gc = computeGhostCap(
      1_000_000,
      [{ address: 'mid', dex: 'meteora', reserveUsd: 400_000, volume24hUsd: 100_000 }],
      10_000
    );
    expect(gc.ghostCapPct).toBe(80);
    expect(gc.verdict).toBe('THIN');
  });

  it('marks deeply liquid token as HEALTHY', () => {
    const gc = computeGhostCap(
      10_000_000,
      [{ address: 'deep', dex: 'orca', reserveUsd: 12_000_000, volume24hUsd: 4_000_000 }],
      5000
    );
    expect(gc.ghostCapPct).toBe(40);
    expect(gc.priceImpactPct).toBeLessThan(1);
    expect(gc.verdict).toBe('HEALTHY');
  });

  it('handles zero-reserve / rugged pools safely without NaN or Infinity', () => {
    const gc = computeGhostCap(1_000_000, [{ address: 'dead', dex: 'pump', reserveUsd: 0, volume24hUsd: 0 }], 5000);
    expect(gc.tradeRealExitUsd).toBe(0);
    expect(gc.priceImpactPct).toBe(100);
    expect(gc.ghostCapPct).toBe(100);
    expect(gc.verdict).toBe('GHOST_CAP');
  });

  it('sanitizes negative, NaN, and Infinity inputs defensively', () => {
    expect(computeConstantProductExit(-500, 100_000)).toEqual({ realExitUsd: 0, priceImpactPct: 0 });
    expect(computeConstantProductExit(Number.NaN, 100_000)).toEqual({ realExitUsd: 0, priceImpactPct: 0 });
    const gc = computeGhostCap(
      Number.NaN,
      [{ address: 'bad', dex: 'pump', reserveUsd: -100, volume24hUsd: Number.POSITIVE_INFINITY }],
      5000
    );
    expect(gc.poolReserveUsd).toBe(0);
    expect(gc.paperCapUsd).toBe(0);
    expect(gc.verdict).toBe('GHOST_CAP');
  });

  it('handles empty pool array safely', () => {
    const gc = computeGhostCap(5_000_000, [], 1000);
    expect(gc.poolReserveUsd).toBe(0);
    expect(gc.ghostCapPct).toBe(100);
    expect(gc.verdict).toBe('GHOST_CAP');
  });

  it('builds a valid serializable Solana Memo Program transaction with UTF-8 proof payload', () => {
    const payer = Keypair.generate().publicKey;
    const payload = JSON.stringify({ app: 'GhostCap', symbol: 'TWO', ghostCapPct: 92.98 });
    const tx = buildGhostCapMemoTransaction(payer, payload, '11111111111111111111111111111111');
    expect(tx.instructions).toHaveLength(1);
    expect(tx.instructions[0].programId.equals(MEMO_PROGRAM_ID)).toBe(true);
    expect(tx.instructions[0].data.toString('utf-8')).toBe(payload);
    const b64 = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
    expect(b64.length).toBeGreaterThan(40);
  });

  it('clamps ghostCapPct to 0 when pool quote reserve exceeds paper FDV', () => {
    const gc = computeGhostCap(
      500_000,
      [{ address: 'over', dex: 'orca', reserveUsd: 2_000_000, volume24hUsd: 500_000 }],
      1000
    );
    expect(gc.ghostCapPct).toBe(0);
    expect(gc.verdict).toBe('HEALTHY');
  });

  it('validates Solana base58 mint addresses and rejects malformed/injection inputs', () => {
    expect(isValidSolanaAddress('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(true);
    expect(isValidSolanaAddress('')).toBe(false);
    expect(isValidSolanaAddress('../etc/passwd')).toBe(false);
    expect(isValidSolanaAddress('not-a-valid-solana-mint!')).toBe(false);
  });

  it('targets official SPL Token-2022 program ID for modern long-tail wallet scans', () => {
    expect(TOKEN_2022_PROGRAM_ID.toBase58()).toBe('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
  });
});
