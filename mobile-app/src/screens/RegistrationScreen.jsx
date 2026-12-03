import { useState } from 'react';
import { db } from '../db';
import { makeUuid, generateFarmerCode } from '../utils';

export default function RegistrationScreen({ agent, wards, farmers = [], onSaved, onGoHome }) {
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [gender, setGender] = useState('Male');
  const [maritalStatus, setMaritalStatus] = useState('Single');
  const [dob, setDob] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [cellNumber, setCellNumber] = useState('');
  const [hectares, setHectares] = useState('');
  const [farmerType, setFarmerType] = useState('Organic');
  const [ward, setWard] = useState(wards[0]?.ward || '');
  const [hasBank, setHasBank] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFarmer, setSavedFarmer] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanId = nationalId.trim().toUpperCase();
    const idPattern = /^\d{2}-?\d{5,8}-?[A-Z]-?\d{2}$/;

    if (!firstName || !surname || !dob || !cleanId || !ward) {
      alert('Please fill First Name, Surname, Date of Birth, National ID, and Ward.');
      return;
    }
    if (!idPattern.test(cleanId)) {
      alert('Invalid National ID format. Use format like: 63-2172505B42 or 63-989578-N-77');
      return;
    }
    if (hasBank && (!bankName || !accountNumber)) {
      alert('Please enter Bank Name and Account Number.');
      return;
    }

    setSaving(true);
    try {
      const farmerCode = generateFarmerCode(agent.city, ward, farmers);
      await db.farmers.add({
        client_uuid: makeUuid(),
        farmer_code: farmerCode,
        first_name: firstName,
        surname,
        gender,
        marital_status: maritalStatus,
        date_of_birth: dob,
        national_id: cleanId,
        cell_number: cellNumber.trim(),
        hectares: Number(hectares || 0),
        farmer_type: farmerType,
        ward,
        city: agent.city,
        province: agent.province,
        has_bank_details: hasBank,
        bank_name: hasBank ? bankName : '',
        account_number: hasBank ? accountNumber : '',
        syncStatus: 'pending',
      });

      setSavedFarmer({ farmerCode, fullName: `${firstName} ${surname}` });
      setFirstName('');
      setSurname('');
      setMaritalStatus('Single');
      setDob('');
      setNationalId('');
      setCellNumber('');
      setHectares('');
      setHasBank(false);
      setBankName('');
      setAccountNumber('');

      await onSaved(`Farmer ${farmerCode} saved!`);
    } finally {
      setSaving(false);
    }
  };

  if (savedFarmer) {
    return (
      <div>
        <h2 className="page-title">Farmer Registration</h2>
        <div className="success-card">
          <h3>✅ Registration Saved!</h3>
          <p style={{ color: '#374151', fontSize: 15 }}>
            <strong>{savedFarmer.fullName}</strong> ({agent.city})
          </p>
          <div className="success-code">{savedFarmer.farmerCode}</div>
          <button type="button" className="btn-primary" onClick={() => setSavedFarmer(null)}>
            Register Another Farmer
          </button>
          <button type="button" className="btn-blue" style={{ marginTop: 10 }} onClick={onGoHome}>
            Back to Home Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave}>
      <h2 className="page-title">Farmer Registration</h2>
      <div className="form-group">
        <label>First Name</label>
        <input className="form-input" placeholder="Enter name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
      </div>
      <div className="form-group">
        <label>Surname</label>
        <input className="form-input" placeholder="Enter surname" value={surname} onChange={(e) => setSurname(e.target.value)} />
      </div>
      <div className="form-group">
        <label>Gender</label>
        <div className="two-col">
          {['Male', 'Female'].map((g) => (
            <button
              type="button"
              key={g}
              className={`pill-option ${gender === g ? 'active' : ''}`}
              onClick={() => setGender(g)}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="form-group">
        <label>Marital Status</label>
        <select className="form-select" value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value)}>
          <option value="Single">Single</option>
          <option value="Married">Married</option>
          <option value="Widowed">Widowed</option>
          <option value="Divorced">Divorced</option>
        </select>
      </div>
      <div className="form-group">
        <label>Date of Birth</label>
        <input
          className="form-input"
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          value={dob}
          onChange={(e) => setDob(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label>ID Number (e.g. 63-2172505B42 or 63-989578-N-77)</label>
        <input
          className="form-input"
          placeholder="63-989578-N-77"
          maxLength={16}
          value={nationalId}
          onChange={(e) => setNationalId(e.target.value.toUpperCase())}
        />
      </div>
      <div className="two-col">
        <div className="form-group">
          <label>Cell Number</label>
          <input
            className="form-input"
            type="tel"
            placeholder="0776501399"
            value={cellNumber}
            onChange={(e) => setCellNumber(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label>Hectarage (ha)</label>
          <input
            className="form-input"
            type="number"
            step="0.01"
            placeholder="e.g. 0.10"
            value={hectares}
            onChange={(e) => setHectares(e.target.value)}
          />
        </div>
      </div>
      <div className="form-group">
        <label>Farmer Type</label>
        <div className="pill-group">
          {['Organic', 'Inorganic', 'Both'].map((t) => (
            <button
              type="button"
              key={t}
              className={`pill-option ${farmerType === t ? 'active' : ''}`}
              onClick={() => setFarmerType(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label>Province &amp; City (Assigned)</label>
        <div className="two-col">
          <input className="form-input" value={agent.province} disabled />
          <input className="form-input" value={agent.city} disabled />
        </div>
      </div>

      <div className="form-group">
        <label>Ward in {agent.city}</label>
        <select className="form-select" value={ward} onChange={(e) => setWard(e.target.value)}>
          <option value="">-- Select {agent.city} Ward --</option>
          {wards.map((w) => (
            <option key={w.id} value={w.ward}>{w.ward}</option>
          ))}
        </select>
      </div>

      <label className="checkbox-row">
        <input type="checkbox" checked={hasBank} onChange={(e) => setHasBank(e.target.checked)} />
        Has Bank Details?
      </label>

      {hasBank && (
        <div style={{ background: '#eef7f1', border: '1px solid #a7f3d0', padding: 14, borderRadius: 12, marginBottom: 14 }}>
          <div className="form-group">
            <label>Bank / Mobile Money Name</label>
            <input className="form-input" placeholder="e.g. CBZ Bank / EcoCash" value={bankName} onChange={(e) => setBankName(e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Account / Wallet Number</label>
            <input className="form-input" placeholder="Enter account number" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
          </div>
        </div>
      )}

      <button type="submit" className="btn-primary" disabled={saving}>
        {saving ? 'Saving...' : 'Save Farmer'}
      </button>
    </form>
  );
}