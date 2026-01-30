import React, { useState } from 'react';
import { useSuiClientContext, useSignAndExecuteTransaction } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl } from '../lib/utils';
import { Field, inputStyle, btnBlue } from '../components/common/Shared';

export function TransferObjectPanel() {
  const [objectId, setObjectId] = useState('');
  const [recipient, setRecipient] = useState('');
  const { mutate: signAndExecute, isPending } = useSignAndExecuteTransaction();
  const toast = useToast();
  const { network } = useSuiClientContext();

  const onTransfer = () => {
    try {
      const id = objectId.trim();
      const to = recipient.trim();
      if (!id) throw new Error('Enter an object ID.');
      if (!to) throw new Error('Enter a recipient address.');

      const tx = new Transaction();
      tx.transferObjects([tx.object(id)], tx.pure.address(to));

      signAndExecute(
        { transaction: tx },
        {
          onSuccess: (res) => {
            const digest = res.digest ?? 'submitted';
            if (res.digest) {
              toast.success(`Transfer submitted. TxHash: ${res.digest}`, { link: { label: 'View on SuiVision', href: buildSuiVisionTxUrl(res.digest, network) } });
            } else {
              toast.success(`Transfer submitted: ${digest}`);
            }
          },
          onError: (err) => { const msg = err instanceof Error ? err.message : String(err); toast.error(`Transfer failed: ${msg}`); },
        }
      );
    } catch (e: any) { toast.error(e?.message ?? String(e)); }
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Transfer Object</div>
      <div style={{ padding: 12, display: 'grid', gap: 8 }}>
        <Field label="Object ID">
          <input style={inputStyle} placeholder="0x... object id" value={objectId} onChange={(e) => setObjectId(e.target.value)} />
        </Field>
        <Field label="Recipient Address">
          <input style={inputStyle} placeholder="0x... recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        </Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onTransfer} disabled={isPending} style={btnBlue}>{isPending ? 'Submitting…' : 'Transfer'}</button>
        </div>
      </div>
    </div>
  );
}
