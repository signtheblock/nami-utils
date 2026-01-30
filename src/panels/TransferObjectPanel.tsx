import React, { useState } from 'react';
import { useSuiClientContext, useSignAndExecuteTransaction, useSuiClient, useCurrentAccount } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { toB64 } from '@mysten/sui/utils';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl } from '../lib/utils';
import { Field, inputStyle, btnBlue, btnGray, CopyButton } from '../components/common/Shared';

export function TransferObjectPanel() {
  const [objectId, setObjectId] = useState('');
  const [recipient, setRecipient] = useState('');
  const [bytes, setBytes] = useState<string | null>(null);
  const [gettingBytes, setGettingBytes] = useState(false);
  
  const { mutate: signAndExecute, isPending } = useSignAndExecuteTransaction();
  const client = useSuiClient();
  const account = useCurrentAccount();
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

  const onGetBytes = async () => {
    setBytes(null);
    setGettingBytes(true);
    try {
      const id = objectId.trim();
      const to = recipient.trim();
      if (!id) throw new Error('Enter an object ID.');
      if (!to) throw new Error('Enter a recipient address.');

      // Fetch object owner to set correct sender
      const objInfo = await client.getObject({ id, options: { showOwner: true } });
      if (objInfo.error) throw new Error(`Error fetching object: ${objInfo.error.code}`);
      
      let sender = account?.address;
      const owner = objInfo.data?.owner;

      if (owner && typeof owner === 'object') {
        if ('AddressOwner' in owner) sender = owner.AddressOwner;
        else if ('ObjectOwner' in owner) sender = owner.ObjectOwner;
        // Shared objects can be sent by anyone (conceptually, though transfer usually implies exclusive ownership)
        // Immutable cannot be transferred.
      }

      if (!sender) throw new Error('Could not determine sender address (connect wallet or provide owned object).');

      const tx = new Transaction();
      tx.setSender(sender);
      tx.transferObjects([tx.object(id)], tx.pure.address(to));
      
      const builtBytes = await tx.build({ client });
      setBytes(toB64(builtBytes));
      toast.success('Transaction built successfully.');
    } catch (e: any) {
      toast.error(e?.message ?? String(e));
    } finally {
      setGettingBytes(false);
    }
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
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onGetBytes} disabled={isPending || gettingBytes} style={btnGray}>{gettingBytes ? 'Building…' : 'Get Unsigned Tx Bytes'}</button>
          <button onClick={onTransfer} disabled={isPending || gettingBytes} style={btnBlue}>{isPending ? 'Submitting…' : 'Transfer'}</button>
        </div>
        {bytes && (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>Unsigned Transaction Bytes (Base64)</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f9fafb', padding: 8, borderRadius: 6, border: '1px solid #e5e7eb' }}>
              <div style={{ flex: 1, fontFamily: 'monospace', fontSize: 12, wordBreak: 'break-all', maxHeight: 100, overflowY: 'auto' }}>
                {bytes}
              </div>
              <CopyButton text={bytes} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
