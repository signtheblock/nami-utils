import React, { useEffect, useMemo, useState } from 'react';
import {
  SuiClientProvider,
  WalletProvider,
  useCurrentAccount,
} from '@mysten/dapp-kit';
import '@mysten/dapp-kit/dist/index.css';
import { ToastProvider } from './toast';

// Layout & Common
import { Header, SideNav, UtilTab, MAINNET_URL, TESTNET_URL, DEVNET_URL } from './components/layout';
import { InfoBox } from './components/common/Shared';

// Panels
import { SignBytesPanel } from './panels/SignBytesPanel';
import { ClaimSwapRewardsPanel } from './panels/ClaimSwapRewardsPanel';
import { BestQuoteSwapPanel } from './panels/BestQuoteSwapPanel';
import { SplitCoinsPanel } from './panels/SplitCoinsPanel';
import { TransferObjectPanel } from './panels/TransferObjectPanel';
import { CreateMultiSigPanel } from './panels/CreateMultiSigPanel';
import { CombineMultiSigPanel } from './panels/CombineMultiSigPanel';
import { CoinGroups } from './panels/MergeCoinsPanel';

const DEFAULT_RPC = MAINNET_URL;

export function App() {
  const [rpcUrl, setRpcUrl] = useState<string>(DEFAULT_RPC);
  const [util, setUtil] = useState<UtilTab>(() => getUtilFromHash());

  useEffect(() => {
    const onHash = () => setUtil(getUtilFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const networks = useMemo(
    () => ({ mainnet: { url: MAINNET_URL }, testnet: { url: TESTNET_URL }, devnet: { url: DEVNET_URL }, custom: { url: rpcUrl } }),
    [rpcUrl]
  );

  const defaultNetwork = useMemo(() => {
    if (rpcUrl === MAINNET_URL) return 'mainnet' as const;
    if (rpcUrl === TESTNET_URL) return 'testnet' as const;
    if (rpcUrl === DEVNET_URL) return 'devnet' as const;
    return 'custom' as const;
  }, [rpcUrl]);

  return (
    <SuiClientProvider networks={networks} defaultNetwork={defaultNetwork}>
      <WalletProvider autoConnect>
        <ToastProvider>
          <div style={{ maxWidth: 1000, margin: '20px auto', padding: 16, fontFamily: 'Inter, system-ui, sans-serif' }}>
            <Header rpcUrl={rpcUrl} onRpcChange={setRpcUrl} />
            <div style={{ display: 'flex', gap: 16 }}>
              <SideNav
                current={util}
                onSelect={(t) => {
                  setUtil(t);
                  window.location.hash = `#/${t}`;
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Main util={util} />
              </div>
            </div>
          </div>
        </ToastProvider>
      </WalletProvider>
    </SuiClientProvider>
  );
}

function Main({ util }: { util: UtilTab }) {
  const account = useCurrentAccount();

  return (
    <>
      <div style={{ display: util === 'sign' ? 'block' : 'none' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
          <SignBytesPanel enabled={!!account} />
          {!account && (
            <InfoBox title="Connect Wallet" text="Connect a wallet to sign transaction bytes." />
          )}
        </div>
      </div>

      <div style={{ display: util === 'claim-swap' ? 'block' : 'none' }}>
        {!account ? (
          <InfoBox title="Connect Wallet" text="Connect a wallet to claim and swap rewards." />
        ) : (
          <ClaimSwapRewardsPanel />
        )}
      </div>

      <div style={{ display: util === 'best-quote' ? 'block' : 'none' }}>
        {!account ? (
          <InfoBox title="Connect Wallet" text="Connect a wallet to swap tokens with best quote." />
        ) : (
          <BestQuoteSwapPanel />
        )}
      </div>

      <div style={{ display: util === 'split' ? 'block' : 'none' }}>
        {!account ? (
          <InfoBox title="Connect Wallet" text="Connect a wallet to split your coins." />
        ) : (
          <SplitCoinsPanel />
        )}
      </div>

      <div style={{ display: util === 'transfer' ? 'block' : 'none' }}>
        {!account ? (
          <InfoBox title="Connect Wallet" text="Connect a wallet to transfer objects." />
        ) : (
          <TransferObjectPanel />
        )}
      </div>

      <div style={{ display: util === 'multisig-create' ? 'block' : 'none' }}>
        <CreateMultiSigPanel />
      </div>

      <div style={{ display: util === 'multisig-combine' ? 'block' : 'none' }}>
        <CombineMultiSigPanel />
      </div>

      <div style={{ display: util === 'merge' ? 'block' : 'none' }}>
        {!account ? (
          <InfoBox title="Connect Wallet" text="Connect a wallet to list and merge your coins." />
        ) : (
          <CoinGroups address={account.address} />
        )}
      </div>
    </>
  );
}

function getUtilFromHash(): UtilTab {
  const h = (typeof window !== 'undefined' ? window.location.hash : '').toLowerCase();
  if (h.includes('sign')) return 'sign';
  if (h.includes('split')) return 'split';
  if (h.includes('transfer')) return 'transfer';
  if (h.includes('claim-swap')) return 'claim-swap';
  if (h.includes('best-quote')) return 'best-quote';
  if (h.includes('multisig-create')) return 'multisig-create';
  if (h.includes('multisig-combine')) return 'multisig-combine';
  return 'merge';
}
