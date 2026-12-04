import { useState } from 'react';
import { History } from 'lucide-react';
import { db } from '../db';
import { makeUuid, buildBagCode } from '../utils';
import FarmerCodeField from '../components/FarmerCodeField';
import MobilePager from '../components/MobilePager';

export default function BuyingScreen({ agent, farmers, products, existingBags = [], purchases = [], onSaved }) {
  const [viewMode, setViewMode] = useState('form');
  const [histPage, setHistPage] = useState(1);
  const [farmerCode, setFarmerCode] = useState('');
  const [selectedProd, setSelectedProd] = useState(products[0]?.name || '');
  const [pricePerKg, setPricePerKg] = useState(products[0]?.price_per_kg ?? '');
  const [bagWeight, setBagWeight] = useState('');
  const [bags, setBags] = useState([]);
  const [savedLabels, setSavedLabels] = useState(null);

  const selectedFarmer = farmers.find((f) => f.farmer_code === farmerCode);
  const farmerWard = selectedFarmer?.ward || '';

  const todayPrefix = buildBagCode({
    city: agent.city,
    ward: farmerWard,
    farmerCode: farmerCode || 'F000',
    bagNumber: 1,
  }).slice(0, -3);

  const todayCountForFarmer = existingBags.filter((b) =>
    (b.bag_code || '').startsWith(todayPrefix)
  ).length;

  const handleProductChange = (name) => {
    setSelectedProd(name);
    const found = products.find((p) => p.name === name);
    setPricePerKg(found ? found.price_per_kg : '');
  };

  const addBag = () => {
    const w = Number(bagWeight);
    if (!w || w <= 0) {
      alert('Enter a valid bag weight in kg.');
      return;
    }
    setBags((prev) => [...prev, w]);
    setBagWeight('');
  };

  const removeBag = (index) => {
    setBags((prev) => prev.filter((_, i) => i !== index));
  };

  const totalWeight = bags.reduce((sum, w) => sum + w, 0);
  const totalPayment = (totalWeight * Number(pricePerKg || 0)).toFixed(2);

  const historyTotalUsd = purchases.reduce((s, p) => s + Number(p.total_payment || 0), 0);
  const historyTotalKg = purchases.reduce((s, p) => s + Number(p.weight_kg || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    let finalBags = bags;
    if (finalBags.length === 0 && Number(bagWeight) > 0) {
      finalBags = [Number(bagWeight)];
    }

    const finalWeight = finalBags.reduce((sum, w) => sum + w, 0);
    if (!farmerCode || !selectedProd || finalWeight <= 0 || !pricePerKg) {
      alert('Select Farmer, Product, and add at least 1 weighed bag.');
      return;
    }

    const purchaseUuid = makeUuid();
    const bagsDetail = finalBags.map((w, idx) => {
      const bagNum = todayCountForFarmer + idx + 1;
      return {
        client_uuid: makeUuid(),
        bag_number: bagNum,
        bag_code: buildBagCode({
          city: agent.city,
          ward: farmerWard,
          farmerCode,
          bagNumber: bagNum,
        }),
        weight_kg: w,
      };
    });

    const finalPay = Number((finalWeight * Number(pricePerKg)).toFixed(2));
    await db.purchases.add({
      client_uuid: purchaseUuid,
      lot_code: todayPrefix,
      farmer_code: farmerCode,
      city: agent.city,
      produce_name: selectedProd,
      weight_kg: Number(finalWeight.toFixed(2)),
      price_per_kg: Number(pricePerKg),
      total_payment: finalPay,
      bags_detail: bagsDetail,
      purchased_at: new Date().toISOString(),
      syncStatus: 'pending',
    });

    setSavedLabels({
      farmerCode,
      farmerName: selectedFarmer ? `${selectedFarmer.first_name} ${selectedFarmer.surname}` : farmerCode,
      product: selectedProd,
      totalWeight: finalWeight,
      totalPay: finalPay,
      bags: bagsDetail,
    });
    setBags([]);
    setBagWeight('');
    onSaved(`Saved ${finalBags.length} tagged bag(s) = $${finalPay.toFixed(2)}!`);
  };

  if (viewMode === 'history') {
    const pageRows = purchases.slice((histPage - 1) * 10, histPage * 10);
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 className="page-title" style={{ marginBottom: 0 }}>Buying History</h2>
          <button
            type="button"
            onClick={() => setViewMode('form')}
            style={{ border: '1px solid #245c3c', background: '#ecfdf5', color: '#14452b', padding: '7px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
          >
            + Record Purchase
          </button>
        </div>

        <div className="total-banner" style={{ marginTop: 0 }}>
          <div style={{ fontSize: 13 }}>7-Day Summary ({purchases.length} Purchases • {historyTotalKg.toFixed(1)} kg)</div>
          <div style={{ fontSize: 22, marginTop: 4 }}>Total Spent: ${historyTotalUsd.toFixed(2)}</div>
        </div>

        <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>
          Read-only record of your recent purchases (cannot be edited).
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {pageRows.map((p, idx) => (
            <div key={p.client_uuid || p.id || idx} style={{ background: 'white', borderRadius: 12, padding: 14, border: '1px solid #e5e7eb' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 15 }}>{p.produce_name}</strong>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: p.syncStatus === 'pending' ? '#fef3c7' : '#d1fae5', color: p.syncStatus === 'pending' ? '#92400e' : '#065f46' }}>
                  {p.syncStatus === 'pending' ? '⏳ Pending' : '✅ Synced'}
                </span>
              </div>
              <div style={{ fontSize: 13, color: '#374151', marginTop: 4 }}>
                Farmer: <strong>{p.farmer_code}</strong> • <strong>{Number(p.weight_kg).toFixed(1)} kg</strong> @ ${Number(p.price_per_kg).toFixed(2)}/kg
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: '#6b7280' }}>
                <span>{String(p.purchased_at || p.created_at || '').slice(0, 10)}</span>
                <strong style={{ color: '#14452b', fontSize: 14 }}>Paid: ${Number(p.total_payment).toFixed(2)}</strong>
              </div>
            </div>
          ))}
          {purchases.length === 0 && <p style={{ color: '#6b7280', fontSize: 13 }}>No purchases recorded in the last 7 days.</p>}
        </div>

        <MobilePager page={histPage} total={purchases.length} onChange={setHistPage} />
      </div>
    );
  }

  if (savedLabels) {
    return (
      <div>
        <h2 className="page-title">Bag Batch Tags Ready</h2>
        <div className="success-card" style={{ textAlign: 'left' }}>
          <h3 style={{ textAlign: 'center' }}>✅ Purchase &amp; Bag Codes Saved!</h3>
          <p style={{ fontSize: 14, color: '#374151', marginBottom: 10, textAlign: 'center' }}>
            <strong>{savedLabels.farmerName}</strong> ({savedLabels.farmerCode}) • {savedLabels.product} •{' '}
            <strong>{savedLabels.totalWeight.toFixed(1)} kg</strong> (${savedLabels.totalPay.toFixed(2)})
          </p>
          <p style={{ fontSize: 12, fontWeight: 700, color: '#14452b', marginBottom: 8 }}>WRITE THESE CODES ON THE PHYSICAL BAGS:</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
            {savedLabels.bags.map((b) => (
              <div key={b.bag_code} style={{ display: 'flex', justifyContent: 'space-between', background: 'white', border: '1px solid #16a34a', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#14452b' }}>{b.bag_code}</span>
                <strong>{b.weight_kg} kg</strong>
              </div>
            ))}
          </div>
          <button type="button" className="btn-primary" onClick={() => setSavedLabels(null)}>Record Next Purchase</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 className="page-title" style={{ marginBottom: 0 }}>Record Purchase</h2>
        <button
          type="button"
          onClick={() => { setHistPage(1); setViewMode('history'); }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid #1d63b8', background: '#eff6ff', color: '#1d63b8', padding: '7px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
        >
          <History size={14} /> History ({purchases.length})
        </button>
      </div>

      <FarmerCodeField farmers={farmers} city={agent.city} value={farmerCode} onChange={setFarmerCode} />
      <div className="form-group">
        <label>Company Product (Set by HQ)</label>
        <select className="form-select" value={selectedProd} onChange={(e) => handleProductChange(e.target.value)}>
          <option value="">-- Select Product --</option>
          {products.map((p) => (
            <option key={p.id} value={p.name}>{p.name} (${Number(p.price_per_kg).toFixed(2)} / kg)</option>
          ))}
        </select>
      </div>
      <div className="form-group"><label>HQ Official Price per kg ($)</label><input className="form-input" value={pricePerKg} disabled /></div>

      <div className="form-group">
        <label>Weigh Bag #{todayCountForFarmer + bags.length + 1} (kg)</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="form-input"
            type="number"
            step="0.01"
            placeholder="e.g. 20"
            value={bagWeight}
            onChange={(e) => setBagWeight(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addBag();
              }
            }}
          />
          <button type="button" className="btn-blue" style={{ width: 'auto', marginBottom: 0, padding: '0 16px', whiteSpace: 'nowrap' }} onClick={addBag}>+ Add Bag</button>
        </div>
      </div>

      {bags.length > 0 && (
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 12, marginBottom: 12, maxHeight: 190, overflowY: 'auto' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#4b5563', marginBottom: 8 }}>WEIGHED BAGS &amp; AUTO CODES ({bags.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {bags.map((w, idx) => {
              const code = buildBagCode({ city: agent.city, ward: farmerWard, farmerCode: farmerCode || 'F000', bagNumber: todayCountForFarmer + idx + 1 });
              return (
                <div key={idx} style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#14452b', padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 800 }}>{code}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong>{w} kg</strong>
                    <button type="button" onClick={() => removeBag(idx)} style={{ border: 'none', background: 'none', color: '#dc2626', fontWeight: 800, cursor: 'pointer', fontSize: 15 }}>×</button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="total-banner">
        <div>{bags.length} Bag(s) • {totalWeight.toFixed(2)} kg</div>
        <div style={{ fontSize: 22, marginTop: 4 }}>Total Payment: ${totalPayment}</div>
      </div>

      <button type="submit" className="btn-primary">Confirm &amp; Generate Bag Codes</button>
    </form>
  );
}