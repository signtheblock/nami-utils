import React from 'react';
import { ConnectButton, useCurrentAccount, useSuiClientContext } from '@mysten/dapp-kit';
import { getFullnodeUrl } from '@mysten/sui/client';
import { toB64 } from '@mysten/sui/utils';
import { CopyButton, btnSmall } from '../common/Shared';

export type UtilTab = 'merge' | 'sign' | 'split' | 'transfer' | 'best-quote' | 'multisig-create' | 'multisig-combine';

export const MAINNET_URL = getFullnodeUrl('mainnet');
export const TESTNET_URL = getFullnodeUrl('testnet');
export const DEVNET_URL = getFullnodeUrl('devnet');

export function Header({ rpcUrl, onRpcChange }: { rpcUrl: string; onRpcChange: (url: string) => void }) {
  const { selectNetwork } = useSuiClientContext();
  const account = useCurrentAccount();
  const setNet = (name: 'mainnet' | 'testnet' | 'devnet' | 'custom', url: string) => {
    onRpcChange(url);
    selectNetwork(name);
  };

  const isMainnet = rpcUrl === MAINNET_URL;
  const isTestnet = rpcUrl === TESTNET_URL;
  const isDevnet = rpcUrl === DEVNET_URL;

  const btnActive: React.CSSProperties = { ...btnSmall, background: '#2563eb', color: '#fff', border: '1px solid #1d4ed8', fontWeight: 600 };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, justifyContent: 'space-between', marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid #eee' }}>
      <h1 style={{ fontSize: 24, margin: 0 }}>Nami Utils</h1>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, justifyContent: 'flex-end' }}>
        <div style={{ display: 'flex', gap: 4, background: '#f8fafc', padding: 4, borderRadius: 8, border: '1px solid #e2e8f0' }}>
          <button onClick={() => setNet('mainnet', MAINNET_URL)} style={isMainnet ? btnActive : btnSmall}>Mainnet</button>
          <button onClick={() => setNet('testnet', TESTNET_URL)} style={isTestnet ? btnActive : btnSmall}>Testnet</button>
          <button onClick={() => setNet('devnet', DEVNET_URL)} style={isDevnet ? btnActive : btnSmall}>Devnet</button>
        </div>
        
        <input
          style={{ padding: '8px 12px', minWidth: 320, border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14 }}
          value={rpcUrl}
          onChange={(e) => {
            const v = e.target.value;
            onRpcChange(v);
            if (v === MAINNET_URL) selectNetwork('mainnet');
            else if (v === TESTNET_URL) selectNetwork('testnet');
            else if (v === DEVNET_URL) selectNetwork('devnet');
            else selectNetwork('custom');
          }}
          placeholder="RPC URL"
        />
        
        <div style={{ marginLeft: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ConnectButton />
          {account && <CopyButton text={account.address} />}
        </div>
      </div>
    </div>
  );
}

export function SideNav({ current, onSelect }: { current: UtilTab; onSelect: (t: UtilTab) => void }) {
  return (
    <aside style={{ width: 240, display: 'grid', gap: 12, alignSelf: 'flex-start' }}>
      <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>
          General Utilities
        </div>
        <div style={{ display: 'block' }}>
          <NavItem label="Merge Coins" active={current === 'merge'} onClick={() => onSelect('merge')} icon="🪙" />
          <NavItem label="Sign Transaction" active={current === 'sign'} onClick={() => onSelect('sign')} icon="✍️" />
          <NavItem label="Split Coins" active={current === 'split'} onClick={() => onSelect('split')} icon="🪓" />
          <NavItem label="Transfer Object" active={current === 'transfer'} onClick={() => onSelect('transfer')} icon="📦" />
          {/* <NavItem label="Best Quote Swap" active={current === 'best-quote'} onClick={() => onSelect('best-quote')} icon="🔀" /> */}
          <NavItem label="Create MultiSig" active={current === 'multisig-create'} onClick={() => onSelect('multisig-create')} icon="👥" />
          <NavItem label="Combine MultiSig" active={current === 'multisig-combine'} onClick={() => onSelect('multisig-combine')} icon="🔗" />
        </div>
      </div>
    </aside>
  );
}

function NavItem({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon?: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        textAlign: 'left',
        padding: '10px 12px',
        border: 'none',
        borderBottom: '1px solid #eee',
        background: active ? '#e5f0ff' : 'white',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%'
      }}
      aria-current={active ? 'page' : undefined}
    >
      {icon && <span aria-hidden>{icon}</span>}
      <span>{label}</span>
    </button>
  );
}
