import React, { useState } from 'react';
import { useSuiClient, useCurrentAccount } from '@mysten/dapp-kit';
import { MultiSigPublicKey } from '@mysten/sui/multisig';
import { Ed25519PublicKey } from '@mysten/sui/keypairs/ed25519';
import { Secp256k1PublicKey } from '@mysten/sui/keypairs/secp256k1';
import { Secp256r1PublicKey } from '@mysten/sui/keypairs/secp256r1';
import { fromHex, fromB64, toB64 } from '@mysten/sui/utils';
import { parseSerializedSignature } from '@mysten/sui/cryptography';
import { useToast } from '../toast';
import { Field, inputStyle, btnBlue, btnSmall, btnIcon, KeyValueRow, CopyButton } from '../components/common/Shared';

export function CreateMultiSigPanel() {
  const client = useSuiClient();
  const account = useCurrentAccount();
  const [threshold, setThreshold] = useState(1);
  const [participants, setParticipants] = useState<{ key: string; weight: number; scheme: 'Ed25519' | 'Secp256k1' | 'Secp256r1' }[]>([
    { key: '', weight: 1, scheme: 'Ed25519' },
  ]);
  const [result, setResult] = useState<{ address: string; config: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const addParticipant = () => {
    setParticipants([...participants, { key: '', weight: 1, scheme: 'Ed25519' }]);
  };

  const removeParticipant = (index: number) => {
    if (participants.length > 1) {
      const p = [...participants];
      p.splice(index, 1);
      setParticipants(p);
    }
  };

  const updateParticipant = (index: number, field: keyof typeof participants[0], value: any) => {
    const p = [...participants];
    p[index] = { ...p[index], [field]: value };
    setParticipants(p);
  };

  const generate = async () => {
    setError(null);
    setResult(null);
    try {
      const publicKeys = await Promise.all(participants.map(async (p) => {
        let cleanKey = p.key.trim();
        if (!cleanKey) throw new Error('Public key cannot be empty');
        
        let keyBytes;
        let scheme = p.scheme;
        const looksLikeAddress = cleanKey.startsWith('0x') && cleanKey.length === 66;

        // Address resolution: if it looks like an address (0x... 66 chars), try to resolve public key from chain
        if (looksLikeAddress) {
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
                         scheme = (schemeName === 'ED25519' ? 'Ed25519' : schemeName) as any;
                         // Store resolved key as Base64 for the config
                         cleanKey = toB64(keyBytes);
                         toast.success(`Resolved ${p.key.slice(0,6)}... to Public Key`);
                     }
                 }
             }
          } catch (err) {
              console.warn('Address lookup failed', err);
          }

          if (!keyBytes) {
            throw new Error(`Could not fetch public key for address ${cleanKey}. No past transactions found for this address on the current network.`);
          }
        }

        if (!keyBytes) {
            try {
              if (cleanKey.startsWith('0x')) {
                keyBytes = fromHex(cleanKey);
              } else {
                keyBytes = fromB64(cleanKey);
              }
            } catch {
               throw new Error(`Invalid key format for ${cleanKey}`);
            }
        }

        // Handle Flagged Ed25519 keys (33 bytes with 0x00 prefix) provided by user/wallet
        if (scheme === 'Ed25519' && keyBytes.length === 33 && keyBytes[0] === 0) {
            keyBytes = keyBytes.slice(1);
        }

        let pk;
        if (scheme === 'Ed25519') pk = new Ed25519PublicKey(keyBytes);
        else if (scheme === 'Secp256k1') pk = new Secp256k1PublicKey(keyBytes);
        else if (scheme === 'Secp256r1') pk = new Secp256r1PublicKey(keyBytes);
        else throw new Error('Unknown scheme');

        // Return cleanKey (flagged base64) for the config
        const flaggedKey = new Uint8Array(keyBytes.length + 1);
        let flag = 0; // Ed25519
        if (scheme === 'Secp256k1') flag = 1;
        else if (scheme === 'Secp256r1') flag = 2;
        
        flaggedKey.set([flag]);
        flaggedKey.set(keyBytes, 1);

        return { publicKey: pk, weight: p.weight, scheme, cleanKey: toB64(flaggedKey) };
      }));

      const ms = MultiSigPublicKey.fromPublicKeys({ 
          threshold, 
          publicKeys: publicKeys.map(p => ({ publicKey: p.publicKey, weight: p.weight })) 
      });
      const address = ms.toSuiAddress();
      
      // Serialize config for easy sharing
      const config = JSON.stringify({
        threshold,
        participants: publicKeys.map(p => ({ key: p.cleanKey, weight: p.weight, scheme: p.scheme }))
      }, null, 2);

      setResult({ address, config });
      toast.success('MultiSig Address Generated');

    } catch (e: any) {
      const msg = e?.message ?? String(e);
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Create MultiSig Address</div>
      <div style={{ padding: 12, display: 'grid', gap: 12 }}>
        <Field label="Threshold">
          <input 
            type="number" 
            style={inputStyle} 
            value={threshold} 
            onChange={(e) => setThreshold(Number(e.target.value))} 
            min={1} 
          />
        </Field>

        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: 12, color: '#6b7280', fontWeight: 600 }}>Participants</div>
          {participants.map((p, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 120px 40px', gap: 8, alignItems: 'center' }}>
              <input 
                style={inputStyle} 
                placeholder="Public Key (Base64/Hex) or Active Address" 
                value={p.key} 
                onChange={(e) => updateParticipant(i, 'key', e.target.value)} 
              />
              <input 
                type="number" 
                style={inputStyle} 
                placeholder="Weight" 
                value={p.weight} 
                onChange={(e) => updateParticipant(i, 'weight', Number(e.target.value))} 
                min={1} 
              />
              <select 
                style={inputStyle} 
                value={p.scheme} 
                onChange={(e) => updateParticipant(i, 'scheme', e.target.value)}
              >
                <option value="Ed25519">Ed25519</option>
                <option value="Secp256k1">Secp256k1</option>
                <option value="Secp256r1">Secp256r1</option>
              </select>
              <button 
                onClick={() => removeParticipant(i)} 
                style={{ ...btnIcon, color: '#ef4444' }} 
                title="Remove"
                disabled={participants.length <= 1}
              >
                ✕
              </button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={addParticipant} style={{ ...btnSmall, width: 'fit-content' }}>+ Add Participant</button>
            {account?.publicKey && (
              <button 
                onClick={() => {
                  const p = [...participants];
                  const bytes = account.publicKey as Uint8Array;
                  const len = bytes.length;
                  
                  let scheme: any = 'Ed25519';
                  let outputKey = bytes;
                  
                  if (len === 32) {
                      scheme = 'Ed25519';
                      // Convert raw 32 to flagged 33
                      const flagged = new Uint8Array(33);
                      flagged.set([0]);
                      flagged.set(bytes, 1);
                      outputKey = flagged;
                  } else if (len === 33) {
                      if (bytes[0] === 0) {
                          scheme = 'Ed25519';
                      } else {
                          scheme = 'Secp256k1';
                          // Raw compressed 33 to flagged 34
                          const flagged = new Uint8Array(34);
                          flagged.set([1]);
                          flagged.set(bytes, 1);
                          outputKey = flagged;
                      }
                  } else if (len === 34) {
                      if (bytes[0] === 1) scheme = 'Secp256k1';
                      else if (bytes[0] === 2) scheme = 'Secp256r1';
                  }

                  p.push({ key: toB64(outputKey), weight: 1, scheme });
                  setParticipants(p);
                }} 
                style={{ ...btnSmall, width: 'fit-content', color: '#166534' }}
              >
                + Add My Public Key
              </button>
            )}
          </div>
        </div>

        <button onClick={generate} style={btnBlue}>Generate Address</button>

        {error && <div style={{ color: 'crimson' }}>{error}</div>}

        {result && (
          <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, display: 'grid', gap: 8 }}>
            <KeyValueRow label="MultiSig Address" value={result.address} />
            <div style={{ display: 'grid', gap: 4 }}>
              <div style={{ fontSize: 12, color: '#6b7280' }}>Configuration (Share this!)</div>
              <textarea 
                style={{ ...inputStyle, minHeight: 100, fontSize: 12 }} 
                readOnly 
                value={result.config} 
              />
              <CopyButton text={result.config} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
