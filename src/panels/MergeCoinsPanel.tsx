import React, { useEffect, useState } from 'react';
import { useSuiClient, useSignAndExecuteTransaction, useSuiClientContext } from '@mysten/dapp-kit';
import { SuiClient } from '@mysten/sui/client';
import { Transaction } from '@mysten/sui/transactions';
import { useToast } from '../toast';
import { Coin, CoinGroup, groupCoins, formatUnits, symbolFromType, buildSuiVisionTxUrl } from '../lib/utils';
import { CopyButton, useCoinMetadata, btnGray, btnBlue } from '../components/common/Shared';

export function CoinGroups({ address }: { address: string }) {
  const client = useSuiClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<CoinGroup[]>([]);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const allCoins: Coin[] = await fetchAllCoins(client, address);
      const grouped = groupCoins(allCoins);
      setGroups(grouped);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, [address, client]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ fontWeight: 600 }}>Your Coin Types</div>
        <button 
          onClick={refresh} 
          disabled={loading} 
          style={btnGray}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {error && <div style={{ color: 'crimson', marginBottom: 8 }}>{error}</div>}
      <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 220px 140px', gap: 0, padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>
          <div>Name</div>
          <div style={{ textAlign: 'right' }}>Objects</div>
          <div style={{ textAlign: 'right' }}>Total</div>
          <div style={{ textAlign: 'right' }}>Actions</div>
        </div>
        <div>
          {groups.map((g) => (<CoinRow key={g.coinType} group={g} onMerged={refresh} />))}
          {groups.length === 0 && (<div style={{ padding: 16, color: '#777' }}>No coins found for this account.</div>)}
        </div>
      </div>
    </div>
  );
}

async function fetchAllCoins(client: SuiClient, address: string): Promise<Coin[]> {
  const out: Coin[] = [];
  let cursor: string | null = null;
  for (;;) {
    const res = await client.getAllCoins({ owner: address, cursor, limit: 1000 });
    out.push(...res.data.map((c) => ({ 
      coinType: c.coinType, 
      coinObjectId: c.coinObjectId, 
      balance: c.balance,
      version: c.version,
      digest: c.digest
    })));
    if (!res.hasNextPage) break;
    cursor = res.nextCursor ?? null;
  }
  return out;
}

function CoinRow({ group, onMerged }: { group: CoinGroup; onMerged: () => void }) {
  const { mutate: signAndExecute, isPending } = useSignAndExecuteTransaction();
  const [status, setStatus] = useState<string | null>(null);
  const { data: metadata } = useCoinMetadata(group.coinType);
  const toast = useToast();
  const { network } = useSuiClientContext();

  const symbol = metadata?.symbol || symbolFromType(group.coinType);
  const displayName = metadata?.name ? `${metadata.name} (${symbol})` : symbol;

  const mergeAll = async () => {
    setStatus(null);
    if (group.count < 2) return;
    const sorted = group.coins.slice().sort((a, b) => Number(BigInt(b.balance) - BigInt(a.balance)));
    const target = sorted[0];
    const sources = sorted.slice(1).map((c) => c.coinObjectId);
    if (sources.length === 0) return;

    const tx = new Transaction();
    if (group.coinType === '0x2::sui::SUI') {
      // For SUI, we merge into the gas coin itself.
      // This avoids the "No valid gas coins found" error because the SDK can 
      // pick a gas coin (like the largest one) that isn't explicitly used as an input.
      tx.mergeCoins(tx.gas, sources.map((id) => tx.object(id)));
    } else {
      tx.mergeCoins(tx.object(target.coinObjectId), sources.map((id) => tx.object(id)));
    }

    signAndExecute(
      { transaction: tx },
      {
        onSuccess: async (res) => {
          const digest = res.digest ?? 'submitted';
          setStatus(`Merged. Digest: ${digest}`);
          if (res.digest) {
            toast.success(`Merge complete. TxHash: ${res.digest}`, { link: { label: 'View on SuiVision', href: buildSuiVisionTxUrl(res.digest, network) } });
          } else {
            toast.success(`Merge complete: ${digest}`);
          }
          setTimeout(onMerged, 1200);
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setStatus(`Error: ${msg}`);
          toast.error(`Merge failed: ${msg}`);
        },
      }
    );
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 220px 140px', gap: 0, padding: '10px 12px', borderBottom: '1px solid #eee', alignItems: 'center' }}>
      <div title={group.coinType} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName}</span>
        <CopyButton text={group.coinType} />
      </div>
      <div style={{ textAlign: 'right' }}>{group.count}</div>
      <div style={{ textAlign: 'right' }}>{formatUnits(group.total, metadata?.decimals ?? 0)} {symbol}</div>
      <div style={{ textAlign: 'right' }}>
        <button onClick={mergeAll} disabled={group.count < 2 || isPending} style={btnBlue}>{isPending ? 'Merging…' : 'Merge all'}</button>
      </div>
      {status && (<div style={{ gridColumn: '1 / -1', fontSize: 12, color: '#6b7280', paddingTop: 6 }}>{status}</div>)}
    </div>
  );
}
