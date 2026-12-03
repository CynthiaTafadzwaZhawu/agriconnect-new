import { useState } from 'react';
import { db } from '../db';
import { makeUuid } from '../utils';
import FarmerCodeField from '../components/FarmerCodeField';

export default function InputSupplyScreen({ agent, farmers, inputCatalog = [], onSaved }) {
  const [farmerCode, setFarmerCode] = useState('');
  const [inputName, setInputName] = useState(inputCatalog[0]?.name || '');
  const [unit, setUnit] = useState(inputCatalog[0]?.unit || 'kg');
  const [unitCost, setUnitCost] = useState(inputCatalog[0]?.unit_cost ?? 0);
  const [quantity, setQuantity] = useState('');
  const [supplyType, setSupplyType] = useState('Grant');
  const [suppliedAt, setSuppliedAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [savedCard, setSavedCard] = useState(null);

  const handleInputChange = (name) => {
    setInputName(name);
    const found = inputCatalog.find((i) => i.name === name);
    if (found) {
      setUnit(found.unit || 'kg');
      setUnitCost(found.unit_cost ?? 0);
    }
  };

  const totalValue = Number((Number(quantity || 0) * Number(unitCost || 0)).toFixed(2));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!farmerCode || !inputName || !quantity || Number(quantity) <= 0) {
      alert('Please select Farmer, Input Item, and enter a valid Quantity.');
      return;
    }

    await db.input_supplies.add({
      client_uuid: makeUuid(),
      farmer_code: farmerCode,
      city: agent.city,
      input_name: inputName,
      quantity: Number(quantity),
      unit,
      unit_cost: Number(unitCost || 0),
      total_value: totalValue,
      supply_type: supplyType,
      supplied_at: suppliedAt,
      notes,
      syncStatus: 'pending',
    });

    setSavedCard({
      farmerCode,
      inputName,
      quantity,
      unit,
      supplyType,
      totalValue,
    });
    setQuantity('');
    setNotes('');
    onSaved(`Issued ${quantity} ${unit} of ${inputName} to ${farmerCode}!`);
  };

  if (savedCard) {
    return (
      <div>
        <h2 className="page-title">Input Supply</h2>
        <div className="success-card">
          <h3>✅ Input Supply Recorded!</h3>
          <p style={{ color: '#374151', fontSize: 15 }}>
            Issued <strong>{savedCard.quantity} {savedCard.unit}</strong> of <strong>{savedCard.inputName}</strong> ({savedCard.supplyType})
          </p>
          <div className="success-code">{savedCard.farmerCode}</div>
          <p style={{ color: '#4b5563', fontSize: 13, marginBottom: 16 }}>
            Estimated Value: ${savedCard.totalValue.toFixed(2)}
          </p>
          <button type="button" className="btn-primary" onClick={() => setSavedCard(null)}>
            Issue Another Input
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave}>
      <h2 className="page-title">Input Supply Distribution</h2>
      <FarmerCodeField farmers={farmers} city={agent.city} value={farmerCode} onChange={setFarmerCode} />

      <div className="form-group">
        <label>Input Item (Set by HQ)</label>
        {inputCatalog.length > 0 ? (
          <select className="form-select" value={inputName} onChange={(e) => handleInputChange(e.target.value)}>
            <option value="">-- Select Input --</option>
            {inputCatalog.map((inp) => (
              <option key={inp.id} value={inp.name}>
                {inp.name} ({inp.unit} • ${Number(inp.unit_cost || 0).toFixed(2)})
              </option>
            ))}
          </select>
        ) : (
          <input className="form-input" placeholder="e.g. Rosella Seed" value={inputName} onChange={(e) => setInputName(e.target.value)} />
        )}
      </div>

      <div className="two-col">
        <div className="form-group">
          <label>Quantity Given ({unit})</label>
          <input
            className="form-input"
            type="number"
            step="0.01"
            placeholder="e.g. 10"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>Unit Value ($)</label>
          <input className="form-input" value={unitCost} disabled />
        </div>
      </div>

      <div className="form-group">
        <label>Distribution Terms</label>
        <div className="two-col">
          {['Grant', 'Credit'].map((t) => (
            <button
              type="button"
              key={t}
              className={`pill-option ${supplyType === t ? 'active' : ''}`}
              onClick={() => setSupplyType(t)}
            >
              {t === 'Grant' ? 'Free Grant' : 'Recoverable Credit'}
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label>Date Given</label>
        <input className="form-input" type="date" value={suppliedAt} onChange={(e) => setSuppliedAt(e.target.value)} />
      </div>

      <div className="form-group">
        <label>Notes (Optional)</label>
        <textarea className="form-textarea" rows={2} placeholder="Any remarks..." value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="total-banner">
        {quantity || 0} {unit} • Value: ${totalValue.toFixed(2)}
      </div>

      <button type="submit" className="btn-primary">
        Save Input Supply
      </button>
    </form>
  );
}