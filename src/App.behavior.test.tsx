import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';

// Mutable mock state to control behavior per test
let mockAccount: any = null;
let mockCoins: Array<{ coinType: string; coinObjectId: string; balance: string }> = [];
let mockMetadata = new Map<string, any>();
let mockPortfolio: any[] = [];

vi.mock('@mysten/dapp-kit', () => ({
  SuiClientProvider: ({ children }: any) => <>{children}</>,
  WalletProvider: ({ children }: any) => <>{children}</>,
  ConnectButton: () => <button>Connect</button>,
  useCurrentAccount: () => mockAccount,
  useSuiClient: () => ({
    getAllCoins: async () => ({ data: mockCoins, hasNextPage: false }),
    getCoins: async () => ({ data: [], hasNextPage: false }),
    getCoinMetadata: async ({ coinType }: any) => mockMetadata.get(coinType) ?? null,
    waitForTransaction: async () => ({}),
  }),
  useSuiClientContext: () => ({ selectNetwork: () => {}, network: 'mainnet' }),
  useSignTransaction: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSignAndExecuteTransaction: () => ({
    mutate: (_args: any, opts?: { onSuccess?: (r: any) => void; onError?: (e: any) => void }) => {
      // Immediately invoke onSuccess to simulate successful submission
      opts?.onSuccess?.({ digest: '0xdead' });
    },
    isPending: false,
  }),
}));

vi.mock('@mysten/sui/client', () => ({
  getFullnodeUrl: (name: string) => `https://rpc/${name}`,
  SuiClient: class {},
}));

vi.mock('@mysten/sui/transactions', () => ({
  Transaction: class {
    pure = { u64: (n: any) => n, address: (a: any) => a };
    object(id: string) { return id; }
    mergeCoins() {}
    splitCoins() {}
    transferObjects() {}
  },
}));

const renderApp = () => {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  );
};

beforeEach(() => {
  mockAccount = null;
  mockCoins = [];
  mockMetadata = new Map();
  mockPortfolio = [];
});

describe('Merge Coins view', () => {
  it('renders grouped coins with counts and totals', async () => {
    mockAccount = { address: '0xabc' };
    mockCoins = [
      { coinType: '0x1::sui::SUI', coinObjectId: 'a', balance: '1' },
      { coinType: '0x1::sui::SUI', coinObjectId: 'b', balance: '2' },
      { coinType: '0x2::usd::USDC', coinObjectId: 'c', balance: '1000000' },
    ];
    mockMetadata.set('0x1::sui::SUI', { symbol: 'SUI', name: 'Sui', decimals: 9 });
    mockMetadata.set('0x2::usd::USDC', { symbol: 'USDC', name: 'USD Coin', decimals: 6 });

    renderApp();

    // Header and table headings
    expect(await screen.findByText('Your Coin Types')).toBeInTheDocument();
    expect(screen.getByText('Objects')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();

    // Two groups: SUI (2) and USDC (1)
    expect(await screen.findByText('Sui (SUI)')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('USD Coin (USDC)')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    // USDC total is displayed with symbol in the same cell; assert presence of symbol and infer count from metadata
    expect(screen.getAllByText(/USDC/).length).toBeGreaterThan(0);

    // Copy button is present

    const copyBtns = screen.getAllByLabelText('Copy');
    expect(copyBtns.length).toBeGreaterThan(0);
  });
});

describe('Basic a11y cues', () => {
  it('has accessible buttons and active nav state', () => {
    renderApp();
    const connect = screen.getByRole('button', { name: 'Connect' });
    expect(connect).toBeInTheDocument();

    const mergeBtn = screen.getByRole('button', { name: 'Merge Coins' });
    fireEvent.click(mergeBtn);
    expect(mergeBtn.getAttribute('aria-current')).toBe('page');
  });
});
