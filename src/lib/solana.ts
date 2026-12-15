import { Connection, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';

export const SOLANA_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC?.trim() || 'https://api.mainnet-beta.solana.com';

export const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');

export function isValidSolanaAddress(address: string): boolean {
  if (!address || address.length < 32 || address.length > 44) return false;
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export interface WalletTokenHolding {
  mint: string;
  uiAmount: number;
}

export async function fetchWalletHoldings(walletAddress: string): Promise<{
  solBalance: number;
  holdings: WalletTokenHolding[];
}> {
  const pubkey = new PublicKey(walletAddress);
  const conn = new Connection(SOLANA_RPC, 'confirmed');

  const [lamports, legacyAccounts, token2022Accounts] = await Promise.all([
    conn.getBalance(pubkey),
    conn.getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_PROGRAM_ID }),
    conn
      .getParsedTokenAccountsByOwner(pubkey, { programId: TOKEN_2022_PROGRAM_ID })
      .catch(() => ({ value: [] })),
  ]);

  const seenMints = new Set<string>();
  const holdings: WalletTokenHolding[] = [];
  for (const item of [...legacyAccounts.value, ...token2022Accounts.value]) {
    const info = item.account.data.parsed?.info;
    const uiAmount = Number(info?.tokenAmount?.uiAmount ?? 0);
    const mint = String(info?.mint ?? '');
    if (mint && uiAmount > 0 && !seenMints.has(mint)) {
      seenMints.add(mint);
      holdings.push({ mint, uiAmount });
    }
  }

  return {
    solBalance: Number((lamports / 1e9).toFixed(4)),
    holdings: holdings.slice(0, 12),
  };
}

export function buildGhostCapMemoTransaction(
  payer: PublicKey,
  memoPayload: string,
  recentBlockhash: string
): Transaction {
  const tx = new Transaction({
    feePayer: payer,
    recentBlockhash,
  });
  tx.add(
    new TransactionInstruction({
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(memoPayload, 'utf-8'),
    })
  );
  return tx;
}
