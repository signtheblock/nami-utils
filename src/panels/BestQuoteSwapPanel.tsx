import React, { useState } from 'react';
import { Field, inputStyle, btnBlue } from '../components/common/Shared';

export function BestQuoteSwapPanel() {
  const [fromType, setFromType] = useState('');
  const [toType, setToType] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [info, setInfo] = useState<string | null>(null);

  const onQuote = () => {
    if (!fromType.trim() || !toType.trim() || !amountRaw.trim()) {
      setInfo('Enter from/to coin types and amount (raw).');
      return;
    }
    setInfo('Coming soon: Compare quotes across 7k, Cetus, etc.');
  };

  return (
    <div style={{ border: '1px solid #eee', borderRadius: 8, overflow: 'hidden' }}>
      <div style={{ padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontWeight: 600 }}>Best Quote Swap</div>
      <div style={{ padding: 12, display: 'grid', gap: 8 }}>
        <Field label="From Coin Type">
          <input style={inputStyle} placeholder="0x...::module::COIN" value={fromType} onChange={(e) => setFromType(e.target.value)} />
        </Field>
        <Field label="To Coin Type">
          <input style={inputStyle} placeholder="0x...::module::COIN" value={toType} onChange={(e) => setToType(e.target.value)} />
        </Field>
        <Field label="Amount (raw units)">
          <input style={inputStyle} placeholder="e.g. 100000000" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} />
        </Field>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onQuote} style={btnBlue}>Get Best Quote (placeholder)</button>
        </div>
        {info && <div style={{ color: '#6b7280' }}>{info}</div>}
      </div>
    </div>
  );
}
