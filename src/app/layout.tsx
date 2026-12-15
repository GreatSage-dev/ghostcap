import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GhostCap | Real Exitable Cash vs. Paper Market Cap on Solana',
  description:
    'Expose how much of any Solana long-tail token market cap is backed by real DEX pool liquidity using live CoinGecko Onchain data and Solana RPC.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
