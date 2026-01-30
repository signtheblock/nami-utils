import React, { useState, useEffect } from 'react';
import { useSignTransaction, useSignAndExecuteTransaction, useSuiClientContext } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64 } from '@mysten/sui/utils';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl } from '../lib/utils';
import { KeyValueRow, btnGray, btnBlue } from '../components/common/Shared';

export function SignBytesPanel({ enabled }: { enabled: boolean }) {
  const [bytesB64, setBytesB64] = useState('');
  const [result, setResult] = useState<{ bytes?: string; signature?: string; digest?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txDetails, setTxDetails] = useState<{ sender?: string; gasBudget?: string; inputs?: number; commands?: number } | null>(null);
  
  const { mutateAsync: signTx, isPending: signing } = useSignTransaction();
  const { mutateAsync: signAndExecute, isPending: executing } = useSignAndExecuteTransaction();
  const toast = useToast();
  const { network } = useSuiClientContext();

  useEffect(() => {
    if (!bytesB64.trim()) {
      setTxDetails(null);
      return;
    }
    try {
      const tx = Transaction.from(fromB64(bytesB64.trim()));
      const data = tx.getData();
      setTxDetails({
        sender: data.sender ?? undefined,
        gasBudget: data.gasData.budget ? String(data.gasData.budget) : undefined,
        inputs: data.inputs.length,
        commands: data.commands.length
      });
    } catch {
      setTxDetails(null);
    }
  }, [bytesB64]);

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
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Sign Transaction Bytes</div>
      <div style={{ padding: 12, display: 'grid', gap: 8 }}>
        <textarea
          style={{ width: '100%', minHeight: 120, padding: 8, borderRadius: 6, border: '1px solid #ddd', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
          placeholder="Paste base64 transaction bytes here"
          value={bytesB64}
          onChange={(e) => setBytesB64(e.target.value)}
          disabled={!enabled || signing || executing}
        />
        
        {txDetails && (
          <div style={{ background: '#f8fafc', padding: 10, borderRadius: 6, fontSize: 13, border: '1px solid #e2e8f0', display: 'grid', gap: 4 }}>
            <div style={{ fontWeight: 600, color: '#475569', marginBottom: 2 }}>Transaction Preview</div>
            {txDetails.sender && <div><span style={{ color: '#64748b' }}>Sender:</span> <code style={{ fontSize: 12 }}>{txDetails.sender}</code></div>}
            {txDetails.gasBudget && <div><span style={{ color: '#64748b' }}>Gas Budget:</span> {txDetails.gasBudget}</div>}
            <div><span style={{ color: '#64748b' }}>Inputs:</span> {txDetails.inputs} • <span style={{ color: '#64748b' }}>Commands:</span> {txDetails.commands}</div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={doSign} disabled={!enabled || signing || executing} style={btnGray}>{signing ? 'Signing…' : 'Sign only'}</button>
          <button onClick={doSignExecute} disabled={!enabled || signing || executing} style={btnBlue}>{executing ? 'Submitting…' : 'Sign + execute'}</button>
        </div>
        {error && <div style={{ color: 'crimson' }}>{error}</div>}
        {result && (
          <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
            {'bytes' in result && result.bytes && (<KeyValueRow label="Bytes (base64)" value={result.bytes} />)}
            {'signature' in result && result.signature && (<KeyValueRow label="Signature" value={result.signature} />)}
            {'digest' in result && result.digest && (<KeyValueRow label="Digest" value={result.digest} />)}
          </div>
        )}
      </div>
    </div>
  );
}
