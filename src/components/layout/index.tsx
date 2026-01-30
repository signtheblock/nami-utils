import React from 'react';
import { ConnectButton, useCurrentAccount, useSuiClientContext } from '@mysten/dapp-kit';
import { getFullnodeUrl } from '@mysten/sui/client';
import { toB64 } from '@mysten/sui/utils';
import { CopyButton, btnSmall } from '../common/Shared';

export type UtilTab = 'merge' | 'sign' | 'split' | 'transfer' | 'claim-swap' | 'best-quote' | 'multisig-create' | 'multisig-combine';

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

  const pkBase64 = account?.publicKey ? toB64(account.publicKey as Uint8Array) : null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, justifyContent: 'space-between', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>Sui Utils</h1>
        {pkBase64 && (
          <div style={{ background: '#f0fdf4', padding: '4px 8px', borderRadius: 6, border: '1px solid #dcfce7', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#166534', fontWeight: 600 }}>Your PK:</span>
            <code style={{ fontSize: 11 }}>{pkBase64}</code>
            <CopyButton text={pkBase64} />
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => setNet('mainnet', MAINNET_URL)} style={btnSmall}>Mainnet</button>
          <button onClick={() => setNet('testnet', TESTNET_URL)} style={btnSmall}>Testnet</button>
          <button onClick={() => setNet('devnet', DEVNET_URL)} style={btnSmall}>Devnet</button>
        </div>
        <input
          style={{ padding: 8, minWidth: 360, border: '1px solid #ddd', borderRadius: 6 }}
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
        <ConnectButton />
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
          <NavItem label="Best Quote Swap" active={current === 'best-quote'} onClick={() => onSelect('best-quote')} icon="🔀" />
          <NavItem label="Create MultiSig" active={current === 'multisig-create'} onClick={() => onSelect('multisig-create')} icon="👥" />
          <NavItem label="Combine MultiSig" active={current === 'multisig-combine'} onClick={() => onSelect('multisig-combine')} icon="🔗" />
        </div>
      </div>
      <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>
          Alphalend
        </div>
        <div style={{ display: 'block' }}>
          <NavItem label="Claim & Swap Rewards" active={current === 'claim-swap'} onClick={() => onSelect('claim-swap')} icon="🏆" />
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
