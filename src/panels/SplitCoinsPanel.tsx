import React, { useState } from 'react';
import { useCurrentAccount, useSuiClientContext, useSignAndExecuteTransaction, useSuiClient } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl } from '../lib/utils';
import { Field, inputStyle, btnBlue } from '../components/common/Shared';

export function SplitCoinsPanel() {
  const account = useCurrentAccount();
  const [coinId, setCoinId] = useState('');
  const [amounts, setAmounts] = useState('');
  const { mutate: signAndExecute, isPending } = useSignAndExecuteTransaction();
  const toast = useToast();
  const { network } = useSuiClientContext();
  const client = useSuiClient();

  const onSplit = async () => {
    try {
      const id = coinId.trim();
      if (!id) throw new Error('Enter a coin object ID to split.');
      const parts = amounts.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
        const n = BigInt(s);
        if (n <= 0n) throw new Error('Split amounts must be positive.');
        return n;
      });
      if (parts.length === 0) throw new Error('Enter comma-separated split amounts (raw units).');

      const tx = new Transaction();
      const inputs = parts.map((n) => tx.pure.u64(n));

      // Fetch object to check type
      const obj = await client.getObject({ id, options: { showType: true } });
      const type = obj.data?.type || '';
      const isSui = type.includes('0x2::sui::SUI');

      const splitRes = tx.splitCoins(isSui ? tx.gas : tx.object(id), inputs);
      
      // splitRes contains multiple results (one per split amount). 
      // We must construct an array of references to each individual result.
      const coinsToTransfer = parts.map((_, i) => splitRes[i]);

      // Transfer the new split coins to the sender
      if (account?.address) {
        tx.transferObjects(coinsToTransfer, tx.pure.address(account.address));
      } else {
        throw new Error('Wallet not connected');
      }

      await signAndExecute(
        { transaction: tx },
        {
          onSuccess: (res) => {
            const digest = res.digest ?? 'submitted';
            if (res.digest) {
              toast.success(`Split submitted. TxHash: ${res.digest}`, { link: { label: 'View on SuiVision', href: buildSuiVisionTxUrl(res.digest, network) } });
            } else {
              toast.success(`Split submitted: ${digest}`);
            }
          },
          onError: (err) => { const msg = err instanceof Error ? err.message : String(err); toast.error(`Split failed: ${msg}`); },
        }
      );
    } catch (e: any) { toast.error(e?.message ?? String(e)); }
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Split Coins</div>
      <div style={{ padding: 12, display: 'grid', gap: 8 }}>
        <Field label="Coin Object ID">
          <input style={inputStyle} placeholder="0x... coin object id" value={coinId} onChange={(e) => setCoinId(e.target.value)} />
        </Field>
        <Field label="Amounts (raw)">
          <input style={inputStyle} placeholder="e.g. 100000000 (for 0.1 SUI)" value={amounts} onChange={(e) => setAmounts(e.target.value)} />
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>
            1 SUI = 1,000,000,000 MIST. Enter amounts in MIST (e.g. 0.5 SUI = 500000000).
          </div>
        </Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onSplit} disabled={isPending} style={btnBlue}>{isPending ? 'Submitting…' : 'Split'}</button>
        </div>
      </div>
    </div>
  );
}
