import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Billions — Decentralized Escrow on Stellar',
  description:
    'Trustless, on-chain escrow powered by Soroban smart contracts. Secure payments for freelancers, merchants, and DAO contributors on the Stellar network.',
  keywords: ['Stellar', 'Soroban', 'Escrow', 'DeFi', 'Blockchain', 'iron-money'],
  authors: [{ name: 'iron-money', url: 'https://github.com/iron-money' }],
  openGraph: {
    title: 'Billions — Decentralized Escrow on Stellar',
    description: 'Trustless on-chain escrow powered by Soroban smart contracts.',
    url: 'https://github.com/iron-money/Billions',
    siteName: 'Billions',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
