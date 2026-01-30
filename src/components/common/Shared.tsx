import React, { useState } from 'react';
import { useSuiClient } from '@mysten/dapp-kit';
import { useQuery } from '@tanstack/react-query';
import { shorten } from '../../lib/utils';

export function InfoBox({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, padding: 16, color: '#444' }}>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>{title}</div>
      <div>{text}</div>
    </div>
  );
}

export function KeyValueRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr auto', alignItems: 'center', gap: 8 }}>
      <div style={{ color: '#6b7280' }}>{label}</div>
      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }} title={value}>{value}</div>
      <CopyButton text={value} />
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 900); } catch {}
  };
  return (
    <button onClick={onCopy} title="Copy" style={btnIcon} aria-label="Copy">
      {copied ? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6.5 10.5L3.5 7.5L2.5 8.5L6.5 12.5L14 5L13 4L6.5 10.5Z" fill="#16a34a"/>
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="5" y="3" width="8" height="10" rx="2" stroke="#4b5563" strokeWidth="1.2"/>
          <rect x="3" y="1" width="8" height="10" rx="2" stroke="#9ca3af" strokeWidth="1.2"/>
        </svg>
      )}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: 6 }}>
      <div style={{ fontSize: 12, color: '#6b7280' }}>{label}</div>
      {children}
    </label>
  );
}

export function useCoinMetadata(coinType: string) {
  const client = useSuiClient();
  return useQuery({
    queryKey: ['coin-metadata', coinType],
    queryFn: async () => {
      try { return (await client.getCoinMetadata({ coinType })) ?? null; } catch { return null; }
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function AddressRow({ label, value }: { label: string; value: string }) {
  const isAddress = typeof value === 'string' && value.startsWith('0x') && value.length > 12;
  
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 4, alignItems: 'center' }}>
      <div style={{ color: '#64748b' }}>{label}</div>
      {isAddress ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f1f5f9', padding: '2px 6px', borderRadius: 4, width: 'fit-content' }}>
          <div style={{ fontFamily: 'monospace' }}>{shorten(value)}</div>
          <CopyButton text={value} />
        </div>
      ) : (
        <div style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{value}</div>
      )}
    </div>
  );
}

// Styles
export const inputStyle: React.CSSProperties = { padding: '8px 10px', borderRadius: 6, border: '1px solid #ddd', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' };
export const btnBlue: React.CSSProperties = { background: '#2563eb', color: 'white', border: '1px solid #1d4ed8', borderRadius: 6, padding: '8px 12px', cursor: 'pointer' };
export const btnGray: React.CSSProperties = { background: '#f1f5f9', color: '#111827', border: '1px solid #e5e7eb', borderRadius: 6, padding: '8px 12px', cursor: 'pointer' };
export const btnSmall: React.CSSProperties = { ...btnGray, padding: '6px 8px' };
export const btnIcon: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: 2,
  lineHeight: 0,
  cursor: 'pointer',
  borderRadius: 6,
};