import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, CheckCircle } from 'lucide-react';
import { API_URL } from '../config';

const SCHEMAS = {
  farmers: {
    label: 'Farmers (Registrations)',
    fields: [
      { key: 'farmer_code', label: 'Farmer Code (optional, auto-generated if blank)', guesses: ['farmer_code', 'code', 'farmer code', 'id_code'] },
      { key: 'first_name', label: 'First Name *', guesses: ['first_name', 'first name', 'firstname', 'name'] },
      { key: 'surname', label: 'Surname *', guesses: ['surname', 'last_name', 'last name', 'lastname'] },
      { key: 'gender', label: 'Gender (Male/Female)', guesses: ['gender', 'sex'] },
      { key: 'marital_status', label: 'Marital Status', guesses: ['marital_status', 'marital status', 'marital'] },
      { key: 'date_of_birth', label: 'Date of Birth', guesses: ['date_of_birth', 'dob', 'date of birth', 'birth'] },
      { key: 'national_id', label: 'National ID', guesses: ['national_id', 'national id', 'id number', 'id_number'] },
      { key: 'farmer_type', label: 'Farmer Type (Organic/Inorganic/Both)', guesses: ['farmer_type', 'type', 'farmer type'] },
      { key: 'province', label: 'Province', guesses: ['province'] },
      { key: 'city', label: 'City / District', guesses: ['city', 'district'] },
      { key: 'ward', label: 'Ward', guesses: ['ward'] },
      { key: 'bank_name', label: 'Bank / EcoCash Name', guesses: ['bank_name', 'bank', 'bank name'] },
      { key: 'account_number', label: 'Account / Wallet Number', guesses: ['account_number', 'account', 'account number'] },
    ],
    sample: [
      { farmer_code: 'KA-1001', first_name: 'Tatenda', surname: 'Moyo', gender: 'Female', marital_status: 'Married', date_of_birth: '1992-05-14', national_id: '63-2172505B42', farmer_type: 'Organic', province: 'Mashonaland West', city: 'Kadoma', ward: 'Ward 2 - Rimuka', bank_name: 'EcoCash', account_number: '0772000111' },
    ],
  },
  buying: {
    label: 'Buying / Purchases',
    fields: [
      { key: 'farmer_code', label: 'Farmer Code *', guesses: ['farmer_code', 'farmer code', 'code'] },
      { key: 'city', label: 'City / District', guesses: ['city', 'district'] },
      { key: 'produce_name', label: 'Crop / Product *', guesses: ['produce_name', 'product', 'crop', 'produce'] },
      { key: 'weight_kg', label: 'Weight (kg) *', guesses: ['weight_kg', 'weight', 'kg', 'quantity'] },
      { key: 'price_per_kg', label: 'Price per kg ($)', guesses: ['price_per_kg', 'price', 'price/kg', 'rate'] },
      { key: 'total_payment', label: 'Total Paid ($)', guesses: ['total_payment', 'total', 'amount', 'payout'] },
      { key: 'purchased_at', label: 'Purchase Date (YYYY-MM-DD)', guesses: ['purchased_at', 'date', 'purchase date'] },
    ],
    sample: [
      { farmer_code: 'KA-1001', city: 'Kadoma', produce_name: 'Rosella', weight_kg: 120, price_per_kg: 2.5, total_payment: 300, purchased_at: '2026-11-10' },
    ],
  },
  trainings: {
    label: 'Trainings',
    fields: [
      { key: 'farmer_code', label: 'Farmer Code *', guesses: ['farmer_code', 'farmer code', 'code'] },
      { key: 'city', label: 'City / District', guesses: ['city', 'district'] },
      { key: 'topic', label: 'Training Topic *', guesses: ['topic', 'training', 'training topic', 'course'] },
      { key: 'trainer_name', label: 'Trainer Name', guesses: ['trainer_name', 'trainer', 'officer'] },
      { key: 'training_date', label: 'Training Date (YYYY-MM-DD)', guesses: ['training_date', 'date'] },
      { key: 'notes', label: 'Notes', guesses: ['notes', 'remarks'] },
    ],
    sample: [
      { farmer_code: 'KA-1001', city: 'Kadoma', topic: 'Rosella Organic Cultivation', trainer_name: 'Kadoma Officer', training_date: '2026-10-20', notes: 'Attended full session' },
    ],
  },
  inputs: {
    label: 'Input Supplies',
    fields: [
      { key: 'farmer_code', label: 'Farmer Code *', guesses: ['farmer_code', 'farmer code', 'code'] },
      { key: 'city', label: 'City / District', guesses: ['city', 'district'] },
      { key: 'input_name', label: 'Input Item *', guesses: ['input_name', 'input', 'item', 'product'] },
      { key: 'quantity', label: 'Quantity *', guesses: ['quantity', 'qty', 'amount'] },
      { key: 'unit', label: 'Unit (kg/Bags/Litres)', guesses: ['unit', 'units'] },
      { key: 'unit_cost', label: 'Unit Cost ($)', guesses: ['unit_cost', 'cost', 'price'] },
      { key: 'supply_type', label: 'Terms (Grant/Credit)', guesses: ['supply_type', 'terms', 'type'] },
      { key: 'supplied_at', label: 'Date Given (YYYY-MM-DD)', guesses: ['supplied_at', 'date'] },
      { key: 'notes', label: 'Notes', guesses: ['notes', 'remarks'] },
    ],
    sample: [
      { farmer_code: 'KA-1001', city: 'Kadoma', input_name: 'Rosella Seed', quantity: 5, unit: 'kg', unit_cost: 12, supply_type: 'Grant', supplied_at: '2026-09-15', notes: 'Season start pack' },
    ],
  },
};

export default function ExcelImportPage({ onImported }) {
  const [importType, setImportType] = useState('farmers');
  const [fileName, setFileName] = useState('');
  const [excelColumns, setExcelColumns] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [importing, setImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState('');

  const schema = SCHEMAS[importType];

  const autoGuessMapping = (cols, fields) => {
    const map = {};
    for (const f of fields) {
      const match = cols.find((c) => {
        const clean = c.toLowerCase().trim();
        return clean === f.key || f.guesses.some((g) => clean.includes(g));
      });
      map[f.key] = match || '';
    }
    return map;
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResultMsg('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = new Uint8Array(evt.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      if (json.length === 0) {
        alert('This spreadsheet has no data rows.');
        return;
      }
      const cols = Object.keys(json[0]);
      setExcelColumns(cols);
      setRawRows(json);
      setMapping(autoGuessMapping(cols, schema.fields));
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet(schema.sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `AgriConnect_${importType}_Template.xlsx`);
  };

  const handleImport = async () => {
    if (rawRows.length === 0) return;
    setImporting(true);
    setResultMsg('');
    try {
      const mappedRows = rawRows.map((row) => {
        const obj = {};
        for (const f of schema.fields) {
          const excelCol = mapping[f.key];
          obj[f.key] = excelCol ? row[excelCol] : '';
        }
        return obj;
      });

      const res = await fetch(`${API_URL}/api/admin/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: importType, rows: mappedRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(`Import failed: ${json.error || res.statusText}`);
      } else {
        setResultMsg(`✅ Successfully imported ${json.importedCount} ${schema.label} rows into MySQL!`);
        setRawRows([]);
        setExcelColumns([]);
        setFileName('');
        if (onImported) onImported();
      }
    } catch {
      alert('Cannot reach backend server.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ marginBottom: 4 }}>📥 Bulk Import Historical Excel Data</h3>
            <p style={{ fontSize: 13, color: '#6b7280' }}>
              Upload existing <code>.xlsx</code>, <code>.xls</code>, or <code>.csv</code> sheets for Farmers, Buying, Trainings, or Input Supplies.
            </p>
          </div>
          <button type="button" className="btn-sm-green" style={{ background: '#1d63b8' }} onClick={downloadTemplate}>
            <FileSpreadsheet size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Download Sample Excel Template
          </button>
        </div>

        {resultMsg && (
          <div style={{ background: '#d1fae5', border: '1px solid #16a34a', color: '#065f46', padding: 12, borderRadius: 10, marginBottom: 14, fontWeight: 700 }}>
            {resultMsg}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#4b5563', display: 'block', marginBottom: 4 }}>
              1. Select What You Are Importing
            </label>
            <select
              className="city-select"
              value={importType}
              onChange={(e) => {
                setImportType(e.target.value);
                setRawRows([]);
                setExcelColumns([]);
                setFileName('');
                setResultMsg('');
              }}
            >
              <option value="farmers">Farmers (Registrations)</option>
              <option value="buying">Buying / Purchases</option>
              <option value="trainings">Trainings</option>
              <option value="inputs">Input Supplies</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#4b5563', display: 'block', marginBottom: 4 }}>
              2. Choose Excel File (.xlsx / .xls / .csv)
            </label>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} />
          </div>
        </div>

        {rawRows.length > 0 && (
          <div>
            <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 12, padding: 14, marginBottom: 16 }}>
              <h4 style={{ fontSize: 14, marginBottom: 10 }}>
                3. Match Excel Columns ({fileName} — {rawRows.length} rows found)
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                {schema.fields.map((f) => (
                  <div key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}>{f.label}</span>
                    <select
                      className="inline-input"
                      value={mapping[f.key] || ''}
                      onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                    >
                      <option value="">-- Skip / Not in file --</option>
                      {excelColumns.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: '#4b5563' }}>
                Previewing first {Math.min(5, rawRows.length)} of {rawRows.length} rows:
              </span>
              <button type="button" className="btn-sm-green" disabled={importing} onClick={handleImport}>
                <Upload size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                {importing ? 'Importing...' : `Confirm & Import ${rawRows.length} Rows`}
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {schema.fields.filter((f) => mapping[f.key]).map((f) => (
                      <th key={f.key}>{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rawRows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      {schema.fields.filter((f) => mapping[f.key]).map((f) => (
                        <td key={f.key}>{String(r[mapping[f.key]] ?? '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}