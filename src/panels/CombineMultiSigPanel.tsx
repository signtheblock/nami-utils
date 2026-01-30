import React, { useState } from 'react';
import { useSuiClient, useSuiClientContext } from '@mysten/dapp-kit';
import { MultiSigPublicKey } from '@mysten/sui/multisig';
import { Transaction } from '@mysten/sui/transactions';
import { Ed25519PublicKey } from '@mysten/sui/keypairs/ed25519';
import { Secp256k1PublicKey } from '@mysten/sui/keypairs/secp256k1';
import { Secp256r1PublicKey } from '@mysten/sui/keypairs/secp256r1';
import { fromHex, fromB64 } from '@mysten/sui/utils';
import { parseSerializedSignature } from '@mysten/sui/cryptography';
import { useToast } from '../toast';
import { buildSuiVisionTxUrl } from '../lib/utils';
import { Field, inputStyle, btnBlue, btnGray, btnSmall, btnIcon, KeyValueRow } from '../components/common/Shared';

export function CombineMultiSigPanel() {
  const [configJson, setConfigJson] = useState('');
  const [txBytes, setTxBytes] = useState('');
  const [signatures, setSignatures] = useState<string[]>(['']);
  const [error, setError] = useState<string | null>(null);
  const client = useSuiClient();
  const toast = useToast();
  const { network } = useSuiClientContext();
  const [executing, setExecuting] = useState(false);
  const [combinedResult, setCombinedResult] = useState<string | null>(null);
  const [execResult, setExecResult] = useState<{ digest?: string; status?: string; error?: string } | null>(null);

  const sampleConfig = JSON.stringify({
    threshold: 2,
    participants: [
      { key: "Base64-Public-Key-1", weight: 1, scheme: "Ed25519" },
      { key: "Base64-Public-Key-2", weight: 1, scheme: "Ed25519" }
    ]
  }, null, 2);

  const addSignature = () => setSignatures([...signatures, '']);
  const updateSignature = (i: number, val: string) => {
    const s = [...signatures];
    s[i] = val;
    setSignatures(s);
  };
  const removeSignature = (i: number) => {
    if (signatures.length > 1) {
      const s = [...signatures];
      s.splice(i, 1);
      setSignatures(s);
    }
  };

  const doAction = async (execute: boolean) => {
    setError(null);
    setCombinedResult(null);
    setExecResult(null);
    setExecuting(execute);
    try {
      if (!configJson.trim()) throw new Error('Paste the MultiSig Configuration JSON.');
      if (execute && !txBytes.trim()) throw new Error('Enter the unsigned transaction bytes.');
      
      const config = JSON.parse(configJson);
      if (!config.participants || !config.threshold) throw new Error('Invalid Configuration JSON.');

      // Pre-process signatures to find public keys for participants defined by address
      const validSigs = signatures.map(s => s.trim()).filter(Boolean);
      const solvedKeys = new Map<string, Uint8Array>(); // Address -> PublicKeyBytes

      validSigs.forEach(sig => {
          try {
              const parsed = parseSerializedSignature(sig);
              if (parsed.signatureScheme === 'ED25519' || parsed.signatureScheme === 'Secp256k1' || parsed.signatureScheme === 'Secp256r1') {
                   let pk: any;
                   if (parsed.signatureScheme === 'ED25519') pk = new Ed25519PublicKey(parsed.publicKey);
                   else if (parsed.signatureScheme === 'Secp256k1') pk = new Secp256k1PublicKey(parsed.publicKey);
                   else pk = new Secp256r1PublicKey(parsed.publicKey);
                   
                   solvedKeys.set(pk.toSuiAddress(), parsed.publicKey);
              }
          } catch {}
      });

      // Reconstruct MultiSig Public Key
      const publicKeys = await Promise.all(config.participants.map(async (p: any) => {
        const cleanKey = p.key.trim();
         let keyBytes;
         let scheme = p.scheme;

         // Check if we solved this key from the signatures
         if (solvedKeys.has(cleanKey)) {
             keyBytes = solvedKeys.get(cleanKey);
             // We can infer scheme from the bytes length or we assume the config scheme is correct.
             // But we already have the bytes, so we just use them.
         }

         // Try to resolve address to public key if it looks like an address and not yet solved
         if (!keyBytes && cleanKey.startsWith('0x') && cleanKey.length === 66) {
             try {
                 const txs = await client.queryTransactionBlocks({ 
                     filter: { FromAddress: cleanKey }, 
                     limit: 1, 
                     options: { showInput: true } 
                 });
                 if (txs.data.length > 0) {
                     const tx = txs.data[0];
                     if (tx.transaction?.txSignatures && tx.transaction.txSignatures.length > 0) {
                         const sig = tx.transaction.txSignatures[0];
                         const parsed = parseSerializedSignature(sig);
                         const schemeName = parsed.signatureScheme;
                         if (schemeName === 'ED25519' || schemeName === 'Secp256k1' || schemeName === 'Secp256r1') {
                             keyBytes = parsed.publicKey;
                             scheme = (schemeName === 'ED25519' ? 'Ed25519' : schemeName);
                         }
                     }
                 }
             } catch (e) {
                 console.warn('Failed to resolve potential address:', cleanKey, e);
             }
         }

         if (!keyBytes) {
            if (cleanKey.startsWith('0x')) keyBytes = fromHex(cleanKey);
            else keyBytes = fromB64(cleanKey);
         }

        let pk;
        // Handle Flagged Ed25519 keys (33 bytes with 0x00 prefix) provided by user
        if (scheme === 'Ed25519' && keyBytes.length === 33 && keyBytes[0] === 0) {
            keyBytes = keyBytes.slice(1);
        }

        if (scheme === 'Ed25519') pk = new Ed25519PublicKey(keyBytes);
        else if (scheme === 'Secp256k1') pk = new Secp256k1PublicKey(keyBytes);
        else if (scheme === 'Secp256r1') pk = new Secp256r1PublicKey(keyBytes);
        else throw new Error(`Unknown scheme: ${scheme}`);

        return { publicKey: pk, weight: p.weight };
      }));

      const ms = MultiSigPublicKey.fromPublicKeys({ 
        threshold: config.threshold, 
        publicKeys 
      });

      // Verify against Transaction Sender if bytes are provided
      if (txBytes.trim()) {
          try {
             const tx = Transaction.from(fromB64(txBytes.trim()));
             const sender = tx.getData().sender;
             const derivedAddress = ms.toSuiAddress();
             
             if (sender && sender !== derivedAddress) {
                 throw new Error(
                     `MultiSig Address Mismatch!\n` +
                     `Transaction Sender: ${sender}\n` +
                     `Derived Address: ${derivedAddress}\n` +
                     `Tip: Ensure you provided PUBLIC KEYS in the config, not Addresses. We could not resolve some addresses to public keys.`
                 );
             }
          } catch (e: any) {
              if (e.message.includes('Mismatch')) throw e;
              console.warn('Could not verify sender against tx bytes:', e);
          }
      }

      // Filter empty sigs
      if (validSigs.length === 0) throw new Error('No signatures provided.');

      // Combine
      const combinedSignature = ms.combinePartialSignatures(validSigs);
      setCombinedResult(combinedSignature);
      
      if (execute) {
        // Execute
        const res = await client.executeTransactionBlock({
          transactionBlock: fromB64(txBytes.trim()),
          signature: combinedSignature,
          options: {
            showEffects: true,
            showEvents: true
          }
        });

        const digest = res.digest;
        const status = res.effects?.status.status ?? 'UNKNOWN';
        const failure = res.effects?.status.error;
        
        setExecResult({ 
            digest, 
            status, 
            error: failure 
        });

      } else {
        toast.success('Signatures combined successfully.');
      }

    } catch (e: any) {
      const msg = e?.message ?? String(e);
      setError(msg);
      toast.error(msg);
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Combine & Execute MultiSig</div>
      <div style={{ padding: 12, display: 'grid', gap: 12 }}>
        <Field label="MultiSig Config (JSON)">
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
             <button onClick={() => setConfigJson(sampleConfig)} style={{ fontSize: 11, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
               Load Sample Config
             </button>
          </div>
          <textarea 
            style={{ ...inputStyle, minHeight: 120, fontSize: 12 }}
            placeholder={`Example format:\n${sampleConfig}`}
            value={configJson}
            onChange={(e) => setConfigJson(e.target.value)}
          />
        </Field>

        <Field label="Transaction Bytes (Base64)">
          <textarea
            style={{ ...inputStyle, minHeight: 80, width: '100%' }}
            placeholder='Paste the unsigned transaction bytes here...'
            value={txBytes}
            onChange={(e) => setTxBytes(e.target.value)}
          />
        </Field>

        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Partial Signatures</div>
          {signatures.map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 8 }}>
              <input 
                style={{ ...inputStyle, flex: 1 }}
                placeholder='Paste signature...'
                value={s}
                onChange={(e) => updateSignature(i, e.target.value)}
              />
              <button 
                onClick={() => removeSignature(i)}
                style={{ ...btnIcon, color: '#ef4444' }}
                disabled={signatures.length <= 1}
              >
                ✕
              </button>
            </div>
          ))}
          <button onClick={addSignature} style={{ ...btnSmall, width: 'fit-content' }}>+ Add Signature</button>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={() => doAction(false)} disabled={executing} style={btnGray}>Combine only</button>
          <button onClick={() => doAction(true)} disabled={executing} style={btnBlue}>{executing ? 'Executing...' : 'Combine & Execute'}</button>
        </div>

        {error && <div style={{ color: 'crimson' }}>{error}</div>}
        
        {execResult && (
            <div style={{ background: execResult.status === 'success' ? '#f0fdf4' : '#fef2f2', padding: 12, borderRadius: 8, display: 'grid', gap: 6, border: `1px solid ${execResult.status === 'success' ? '#bbf7d0' : '#fecaca'}` }}>
                <div style={{ fontWeight: 600, color: execResult.status === 'success' ? '#166534' : '#991b1b' }}>
                    Execution {execResult.status === 'success' ? 'Success' : 'Failed'}
                </div>
                {execResult.digest && (
                    <div style={{ fontSize: 13 }}>
                        <div>Tx Digest:</div>
                        <div style={{ fontFamily: 'monospace', wordBreak: 'break-all', marginBottom: 4 }}>{execResult.digest}</div>
                        <a 
                            href={buildSuiVisionTxUrl(execResult.digest, network)}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#2563eb', textDecoration: 'none' }}
                        >
                            View on SuiVision →
                        </a>
                    </div>
                )}
                {execResult.error && (
                    <div style={{ color: '#dc2626', fontSize: 13 }}>
                        <strong>Error:</strong> {execResult.error}
                    </div>
                )}
            </div>
        )}

        {combinedResult && !execResult && (
          <div style={{ marginTop: 8 }}>
            <KeyValueRow label="Combined Signature" value={combinedResult} />
          </div>
        )}
      </div>
    </div>
  );
}
