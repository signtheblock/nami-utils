import React, { useState, useEffect } from 'react';
import { useSignTransaction, useSignAndExecuteTransaction, useSuiClientContext, useSuiClient } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64, toB64 } from '@mysten/sui/utils';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl, formatUnits, shorten } from '../lib/utils';
import { KeyValueRow, btnGray, btnBlue, CopyButton, AddressRow } from '../components/common/Shared';

export function SignBytesPanel({ enabled }: { enabled: boolean }) {
  const [bytesB64, setBytesB64] = useState('');
  const [result, setResult] = useState<{ bytes?: string; signature?: string; digest?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txDetails, setTxDetails] = useState<any | null>(null);
  const [dryRunData, setDryRunData] = useState<any | null>(null);
  const [dryRunLoading, setDryRunLoading] = useState(false);
  const [dryRunError, setDryRunError] = useState<string | null>(null);

  const client = useSuiClient();
  const { mutateAsync: signTx, isPending: signing } = useSignTransaction();
  const { mutateAsync: signAndExecute, isPending: executing } = useSignAndExecuteTransaction();
  const toast = useToast();
  const { network } = useSuiClientContext();

  const clearTxBytes = () => {
    setBytesB64('');
    setResult(null);
    setError(null);
    setTxDetails(null);
    setDryRunData(null);
    setDryRunError(null);
  };

  useEffect(() => {
    if (!bytesB64.trim()) {
      setTxDetails(null);
      setDryRunData(null);
      setDryRunError(null);
      return;
    }

    const run = async () => {
      setDryRunLoading(true);
      setDryRunError(null);
      try {
        const bytes = fromB64(bytesB64.trim());
        const tx = Transaction.from(bytes);
        setTxDetails(tx.getData());

        const dryRunRes = await client.dryRunTransactionBlock({ transactionBlock: bytes });
        setDryRunData(dryRunRes);
      } catch (e: any) {
        let msg = e?.message ?? String(e);
        if (msg.includes('Could not find the referenced object')) {
          msg += ' Ensure you are on the correct network (Mainnet/Testnet/Devnet) matching these bytes.';
        }
        setDryRunError(msg);
        setTxDetails(null);
        setDryRunData(null);
      } finally {
        setDryRunLoading(false);
      }
    };
    
    const t = setTimeout(run, 500); // Debounce
    return () => clearTimeout(t);
  }, [bytesB64, client]);

  const doSign = async () => {
    setError(null);
    setResult(null);
    try {
      if (!bytesB64.trim()) throw new Error('Enter base64-encoded transaction bytes.');
      const out = await signTx({ transaction: bytesB64.trim() });
      setResult({ bytes: out.bytes, signature: out.signature });
      toast.success('Transaction bytes signed successfully.');
    } catch (e: any) {
      const msg = e?.message ?? String(e);
      setError(msg);
      toast.error(`Sign failed: ${msg}`);
    }
  };

  const doSignExecute = async () => {
    setError(null);
    setResult(null);
    try {
      if (!bytesB64.trim()) throw new Error('Enter base64-encoded transaction bytes.');
      const res = await signAndExecute({ transaction: bytesB64.trim() });
      const digest = (res as any).digest as string | undefined;
      setResult({ digest });
      if (digest) {
        toast.success(`Transaction submitted. TxHash: ${digest}`, { link: { label: 'View on SuiVision', href: buildSuiVisionTxUrl(digest, network) } });
      } else {
        toast.success('Transaction submitted');
      }
    } catch (e: any) {
      const msg = e?.message ?? String(e);
      setError(msg);
      toast.error(`Submit failed: ${msg}`);
    }
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '8px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Sign Transaction Bytes</div>
      <div style={{ padding: 8, display: 'grid', gap: 8 }}>
        <textarea
          style={{ width: '100%', minHeight: 80, padding: 8, borderRadius: 6, border: '1px solid #ddd', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
          placeholder="Paste base64 transaction bytes here"
          value={bytesB64}
          onChange={(e) => setBytesB64(e.target.value)}
          disabled={!enabled || signing || executing}
        />

        {dryRunLoading && <div style={{ color: '#666', fontStyle: 'italic', fontSize: 12 }}>Simulating transaction...</div>}
        {dryRunError && <div style={{ color: 'crimson', fontSize: 12 }}>Invalid bytes or simulation failed: {dryRunError}</div>}

        {dryRunData && (
          <div style={{ border: '1px solid #e5e7eb', borderRadius: 6, overflow: 'hidden', fontSize: 12 }}>
             <div style={{ background: '#f8fafc', padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#334155' }}>Transaction Preview</div>
             <div style={{ padding: 8, display: 'grid', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
                
                {/* Outflow */}
                <div style={{ display: 'grid', gap: 2 }}>
                  <div style={{ fontWeight: 600, color: '#475569', fontSize: 11 }}>Potential coin outflow</div>
                  {dryRunData.balanceChanges && dryRunData.balanceChanges.some((b: any) => BigInt(b.amount) < 0n) ? (
                    dryRunData.balanceChanges.map((b: any, i: number) => {
                      const amount = BigInt(b.amount);
                      if (amount >= 0n) return null;
                      const coinName = b.coinType.split('::').pop();
                      return (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #eee', paddingBottom: 2, fontSize: 11 }}>
                          <span>{coinName}</span>
                          <span style={{ color: '#dc2626' }}>{formatUnits(amount, 9)} {coinName}</span>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ color: '#9ca3af', fontSize: 11 }}>No outflow detected.</div>
                  )}
                </div>

                {/* Object Changes */}
                {dryRunData.objectChanges && dryRunData.objectChanges.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontWeight: 600, color: '#475569', fontSize: 11 }}>Object Changes</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                      {dryRunData.objectChanges.map((o: any, i: number) => {
                        if (o.type === 'published') return null;
                        const typeInfo = o.objectType ? parseObjectType(o.objectType) : null;
                        const isMutated = o.type === 'mutated';
                        return (
                           <div key={i} style={{ 
                             display: 'grid', 
                             gap: 4, 
                             background: '#fafafa', 
                             padding: 6, 
                             borderRadius: 4,
                             gridColumn: isMutated ? 'span 2' : 'span 1'
                           }}>
                             <div style={{ fontWeight: 600, fontSize: 11, color: isMutated ? '#2563eb' : '#059669', textTransform: 'capitalize', borderBottom: '1px solid #f3f4f6', paddingBottom: 2 }}>{o.type}</div>
                             <div style={{ display: 'grid', gridTemplateColumns: isMutated ? '1fr 1fr' : '1fr', gap: isMutated ? 12 : 2 }}>
                               {typeInfo && (
                                 <div style={{ display: 'grid', gap: 1 }}>
                                   <Row label="Package" value={shorten(typeInfo.pkg)} />
                                   <Row label="Module" value={typeInfo.mod} />
                                   <Row label="Type" value={typeInfo.name} />
                                 </div>
                               )}
                               <div style={{ display: 'grid', gap: 1 }}>
                                 <AddressRow label="Object" value={o.objectId} />
                                 {o.owner && (
                                   <AddressRow label="Owner" value={typeof o.owner === 'object' 
                                        ? (o.owner.AddressOwner || o.owner.ObjectOwner || o.owner.Shared?.initial_shared_version || JSON.stringify(o.owner))
                                        : o.owner} />
                                 )}
                               </div>
                             </div>
                           </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Fees */}
                {dryRunData.effects && (
                  <div style={{ display: 'grid', gap: 2 }}>
                    <div style={{ fontWeight: 600, color: '#475569', fontSize: 11 }}>Estimated fees</div>
                    <div style={{ display: 'grid', gap: 1 }}>
                      <AddressRow label="Payer" value={dryRunData.effects.gasObject.owner.AddressOwner || dryRunData.effects.gasObject.owner} />
                      <div style={{ fontWeight: 500, fontSize: 11 }}>
                        {formatUnits(BigInt(dryRunData.effects.gasUsed.computationCost) + BigInt(dryRunData.effects.gasUsed.storageCost) - BigInt(dryRunData.effects.gasUsed.storageRebate), 9)} SUI
                      </div>
                    </div>
                  </div>
                )}
             </div>
          </div>
        )}

        {txDetails && (
          <div style={{ border: '1px solid #e5e7eb', borderRadius: 6, overflow: 'hidden', fontSize: 12 }}>
            <div style={{ background: '#f8fafc', padding: '6px 8px', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#334155' }}>Transaction details</div>
            <div style={{ padding: 8, display: 'grid', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
              
              <div>
                <div style={{ fontWeight: 600, color: '#475569', marginBottom: 4, fontSize: 11 }}>Inputs</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  {txDetails.inputs.map((input: any, i: number) => (
                    <div key={i} style={{ display: 'grid', gap: 2, borderLeft: '2px solid #e2e8f0', paddingLeft: 6, background: '#fcfcfc', padding: '4px 6px', borderRadius: 4 }}>
                      <div style={{ fontWeight: 600, color: '#334155', fontSize: 11 }}>Input {i}</div>
                      <InputDetail input={input} />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontWeight: 600, color: '#475569', marginBottom: 4, fontSize: 11 }}>Transactions</div>
                <div style={{ display: 'grid', gap: 4 }}>
                  {txDetails.commands.map((cmd: any, i: number) => {
                    const kind = Object.keys(cmd).find(k => k !== '$kind');
                    return (
                      <div key={i} style={{ background: '#f9fafb', padding: '4px 6px', borderRadius: 4, fontFamily: 'monospace', fontSize: 11, border: '1px solid #f1f5f9' }}>
                        <span style={{ color: '#2563eb', fontWeight: 600 }}>{kind}</span>
                        <div style={{ color: '#64748b', marginTop: 1, overflowX: 'auto', whiteSpace: 'nowrap' }}>{JSON.stringify(cmd[kind!])}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ color: '#6b7280', fontSize: 11, borderTop: '1px solid #f3f4f6', paddingTop: 6, lineHeight: '1.3' }}>
                By approving this transaction, you are giving permission to transfer objects you own to the connected app.
              </div>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={clearTxBytes} style={btnGray}>Clear</button>
          <button onClick={doSign} disabled={!enabled || signing || executing} style={btnGray}>{signing ? 'Signing…' : 'Sign only'}</button>
          <button onClick={doSignExecute} disabled={!enabled || signing || executing} style={btnBlue}>{executing ? 'Submitting…' : 'Sign + execute'}</button>
        </div>
        {error && <div style={{ color: 'crimson', fontSize: 12 }}>{error}</div>}
        {result && (
          <div style={{ display: 'grid', gap: 6, marginTop: 6, fontSize: 12 }}>
            {'bytes' in result && result.bytes && (<KeyValueRow label="Bytes (base64)" value={result.bytes} />)}
            {'signature' in result && result.signature && (<KeyValueRow label="Signature" value={result.signature} />)}
            {'digest' in result && result.digest && (<KeyValueRow label="Digest" value={result.digest} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function parseObjectType(type: string): { pkg: string; mod: string; name: string } | null {
  try {
    const parts = type.split('::');
    if (parts.length < 3) return null;
    return { pkg: parts[0], mod: parts[1], name: parts.slice(2).join('::') };
  } catch {
    return null;
  }
}

function decodePureInput(b64: string): { type: string; value: string } {
  try {
    const bytes = fromB64(b64);
    if (bytes.length === 32) {
      return { type: 'address', value: `0x${toHex(bytes)}` };
    }
    if (bytes.length === 8) {
      const view = new DataView(bytes.buffer);
      return { type: 'u64', value: view.getBigUint64(0, true).toString() };
    }
    if (bytes.length === 1) {
      return { type: 'u8', value: bytes[0].toString() };
    }
    return { type: 'vector<u8>', value: `0x${toHex(bytes)}` };
  } catch {
    return { type: 'unknown', value: b64 };
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

function InputDetail({ input }: { input: any }) {
  if (input.Pure) {
    const val = input.Pure.bytes ? input.Pure.bytes : input.Pure;
    // val is base64 string
    const decoded = typeof val === 'string' ? decodePureInput(val) : { type: 'unknown', value: String(val) };
    
    return (
      <div style={{ display: 'grid', gap: 1, fontSize: 11 }}>
        <Row label="type" value="pure" />
        <Row label="valueType" value={decoded.type} />
        {decoded.type === 'address' ? (
          <AddressRow label="value" value={decoded.value} />
        ) : (
          <Row label="value" value={decoded.value} />
        )}
      </div>
    );
  }
  if (input.Object) {
    const obj = input.Object;
    if (obj.ImmOrOwnedObject) {
       return (
         <div style={{ display: 'grid', gap: 1, fontSize: 11 }}>
            <Row label="type" value="object" />
            <Row label="objectType" value="immOrOwnedObject" />
            <AddressRow label="objectId" value={obj.ImmOrOwnedObject.objectId} />
            <Row label="version" value={String(obj.ImmOrOwnedObject.version)} />
            <Row label="digest" value={obj.ImmOrOwnedObject.digest} />
         </div>
       );
    }
    if (obj.SharedObject) {
       return (
         <div style={{ display: 'grid', gap: 1, fontSize: 11 }}>
            <Row label="type" value="object" />
            <Row label="objectType" value="sharedObject" />
            <AddressRow label="objectId" value={obj.SharedObject.objectId} />
            <Row label="initialSharedVersion" value={String(obj.SharedObject.initialSharedVersion)} />
            <Row label="mutable" value={String(obj.SharedObject.mutable)} />
         </div>
       );
    }
  }
  // Fallback
  return <div style={{ fontSize: 11, fontFamily: 'monospace' }}>{JSON.stringify(input)}</div>;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 4 }}>
      <div style={{ color: '#64748b' }}>{label}</div>
      <div style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{value}</div>
    </div>
  );
}