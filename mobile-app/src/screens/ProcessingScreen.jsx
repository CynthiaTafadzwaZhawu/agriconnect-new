import { useState } from 'react';
import { Check } from 'lucide-react';
import { db } from '../db';
import { makeUuid } from '../utils';
import FarmerCodeField from '../components/FarmerCodeField';

export default function ProcessingScreen({
  agent,
  farmers,
  processedProducts,
  processingCenters = [],
  bags = [],
  onSaved,
}) {
  const [processingCenter, setProcessingCenter] = useState(
    processingCenters[0]?.name || `${agent.city} Central Processing Center`
  );
  const [batchCode, setBatchCode] = useState(`BATCH-${Math.floor(100 + Math.random() * 900)}`);
  const [bagCode, setBagCode] = useState('');
  const [farmerCode, setFarmerCode] = useState('');
  const [selectedProd, setSelectedProd] = useState(processedProducts[0]?.name || 'Rosella Oil');
  const [unit, setUnit] = useState(processedProducts[0]?.unit || 'Litres');
  const [bagStatus, setBagStatus] = useState('OK');
  const [issueNote, setIssueNote] = useState('');
  const [steps, setSteps] = useState({
    intake_weighing: true,
    quality_grading: true,
    milling_drying: false,
    packaging: false,
    dispatch_gmb: false,
  });
  const [packageWeight, setPackageWeight] = useState('');

  const handleBagSelect = (code) => {
    setBagCode(code);
    const foundBag = bags.find((b) => b.bag_code === code);
    if (foundBag && foundBag.farmer_code) {
      setFarmerCode(foundBag.farmer_code);
    }
  };

  const handleProductChange = (name) => {
    setSelectedProd(name);
    const found = processedProducts.find((p) => p.name === name);
    if (found) setUnit(found.unit || 'kg');
  };

  const toggle = (key) => setSteps((s) => ({ ...s, [key]: !s[key] }));

  const handleSave = async () => {
    if (bagStatus === 'Error' && !issueNote.trim()) {
      alert('Please describe the problem found in this bag so HQ can trace it to the farmer.');
      return;
    }

    await db.processing.add({
      client_uuid: makeUuid(),
      processing_center: processingCenter,
      batch_code: batchCode,
      bag_code: bagCode.trim(),
      farmer_code: farmerCode,
      city: agent.city,
      processed_product: selectedProd,
      ...steps,
      package_weight_kg: Number(packageWeight || 0),
      package_unit: unit,
      bag_status: bagStatus,
      issue_note: bagStatus === 'Error' ? issueNote.trim() : '',
      syncStatus: 'pending',
    });

    setBatchCode(`BATCH-${Math.floor(100 + Math.random() * 900)}`);
    setBagCode('');
    setPackageWeight('');
    setBagStatus('OK');
    setIssueNote('');
    onSaved(
      bagStatus === 'Error'
        ? `⚠️ Flagged issue at ${processingCenter}!`
        : `Batch saved at ${processingCenter}!`
    );
  };

  const pipelineList = [
    { key: 'intake_weighing', label: 'Intake & Weighing' },
    { key: 'quality_grading', label: 'Quality Grading' },
    { key: 'milling_drying', label: 'Processing / Oil Extraction' },
    { key: 'packaging', label: 'Packaging' },
    { key: 'dispatch_gmb', label: 'Dispatch to GMB / Warehouse' },
  ];

  return (
    <div>
      <h2 className="page-title">Processing & Traceability</h2>

      <div className="form-group">
        <label>Processing Center (Set by HQ)</label>
        {processingCenters.length > 0 ? (
          <select
            className="form-select"
            value={processingCenter}
            onChange={(e) => setProcessingCenter(e.target.value)}
          >
            {processingCenters.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.city})
              </option>
            ))}
          </select>
        ) : (
          <input
            className="form-input"
            value={processingCenter}
            onChange={(e) => setProcessingCenter(e.target.value)}
          />
        )}
      </div>

      <div className="form-group">
        <label>Select Source Bag Code (Optional)</label>
        {bags.length > 0 && (
          <select
            className="form-select"
            style={{ marginBottom: 8 }}
            value={bagCode}
            onChange={(e) => handleBagSelect(e.target.value)}
          >
            <option value="">-- Select Weighed Bag Code --</option>
            {bags.map((b) => (
              <option key={b.bag_code} value={b.bag_code}>
                {b.bag_code} — {b.weight_kg}kg ({b.produce_name})
              </option>
            ))}
          </select>
        )}
        <input
          className="form-input"
          placeholder="Or type Bag Code e.g. MRW-261116-W04-8017-02"
          value={bagCode}
          onChange={(e) => handleBagSelect(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label>Batch Code</label>
        <input className="form-input" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} />
      </div>

      <div className="form-group">
        <label>Processed Product (Set by HQ)</label>
        <select className="form-select" value={selectedProd} onChange={(e) => handleProductChange(e.target.value)}>
          {processedProducts.map((pp) => (
            <option key={pp.id} value={pp.name}>
              {pp.name} (from {pp.source_crop})
            </option>
          ))}
        </select>
      </div>

      <FarmerCodeField farmers={farmers} city={agent.city} value={farmerCode} onChange={setFarmerCode} />

      <div className="form-group">
        <label>Bag Quality Check</label>
        <div className="two-col">
          <button
            type="button"
            className={`pill-option ${bagStatus === 'OK' ? 'active' : ''}`}
            onClick={() => setBagStatus('OK')}
          >
            ✅ Good Quality
          </button>
          <button
            type="button"
            onClick={() => setBagStatus('Error')}
            style={{
              padding: 10,
              borderRadius: 10,
              border: bagStatus === 'Error' ? '2px solid #dc2626' : '1px solid #d1d5db',
              background: bagStatus === 'Error' ? '#fee2e2' : '#f3f4f6',
              color: bagStatus === 'Error' ? '#991b1b' : '#374151',
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            ⚠️ Bag Has Error
          </button>
        </div>
      </div>

      {bagStatus === 'Error' && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: 12, borderRadius: 12, marginBottom: 14 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: '#991b1b', display: 'block', marginBottom: 6 }}>
            Describe Bag Issue (Traces back to Farmer)
          </label>
          <textarea
            className="form-textarea"
            rows={2}
            placeholder="e.g. High moisture, mold, or stones found in Bag #2"
            value={issueNote}
            onChange={(e) => setIssueNote(e.target.value)}
          />
        </div>
      )}

      {pipelineList.map((item) => {
        const done = steps[item.key];
        return (
          <div key={item.key} className="pipeline-item" onClick={() => toggle(item.key)}>
            <div className={`pipeline-circle ${done ? 'done' : ''}`}>
              {done && <Check size={16} />}
            </div>
            <span className={`pipeline-label ${done ? 'done' : ''}`}>{item.label}</span>
          </div>
        );
      })}

      <div className="form-group" style={{ marginTop: 12 }}>
        <label>Packaged Quantity ({unit})</label>
        <input
          className="form-input"
          type="number"
          step="0.1"
          placeholder={`e.g. 50 ${unit}`}
          value={packageWeight}
          onChange={(e) => setPackageWeight(e.target.value)}
        />
      </div>

      <button type="button" className="btn-primary" onClick={handleSave}>
        {bagStatus === 'Error' ? 'Save & Report Bag Issue' : 'Save Processing & Packaging'}
      </button>
    </div>
  );
}