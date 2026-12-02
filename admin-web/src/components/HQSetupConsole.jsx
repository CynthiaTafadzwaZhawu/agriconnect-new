import { useState, useRef } from 'react';
import {
  Trash2,
  Pencil,
  Check,
  X,
  ArrowLeft,
  DollarSign,
  MapPin,
  GraduationCap,
  ClipboardList,
  Smartphone,
  Package,
  Factory,
  Download,
} from 'lucide-react';
import { API_URL, parseJsonSafe } from '../config';

function formatHeaderQuestion(col) {
  const clean = col.replace(/^\uFEFF/, '').replace(/_/g, ' ').trim();
  if (!clean) return '';
  const capped = clean.charAt(0).toUpperCase() + clean.slice(1);
  return capped.endsWith('?') ? capped : `${capped}?`;
}

export default function HQSetupConsole({ config, onUpdated }) {
  const locations = Array.isArray(config?.locations) ? config.locations : [];
  const products = Array.isArray(config?.products) ? config.products : [];
  const processedProducts = Array.isArray(config?.processedProducts) ? config.processedProducts : [];
  const processingCenters = Array.isArray(config?.processingCenters) ? config.processingCenters : [];
  const trainings = Array.isArray(config?.trainings) ? config.trainings : [];
  const agents = Array.isArray(config?.agents) ? config.agents : [];
  const surveyTemplates = Array.isArray(config?.surveyTemplates) ? config.surveyTemplates : [];
  const appReleases = Array.isArray(config?.appReleases) ? config.appReleases : [];

  const [section, setSection] = useState('menu');
  const [statusMsg, setStatusMsg] = useState('');

  const [newProd, setNewProd] = useState({ name: '', price_per_kg: '' });
  const [editingProdId, setEditingProdId] = useState(null);
  const [editingPrice, setEditingPrice] = useState('');

  const [locForm, setLocForm] = useState({ province: '', city: '', ward: '' });

  const [trainTitle, setTrainTitle] = useState('');
  const [trainNotes, setTrainNotes] = useState('');
  const [trainFile, setTrainFile] = useState(null);
  const [uploadingTrain, setUploadingTrain] = useState(false);

  const [surveyMode, setSurveyMode] = useState('csv');
  const [surveyTitle, setSurveyTitle] = useState('');
  const [manualQuestionsText, setManualQuestionsText] = useState('');
  const [uploadedSurveyQuestions, setUploadedSurveyQuestions] = useState([]);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const surveyFileRef = useRef(null);

  const [agentForm, setAgentForm] = useState({ username: '', password: '', province: '', city: '' });
  const [procProdForm, setProcProdForm] = useState({ name: '', source_crop: '', unit: 'Litres' });
  const [centerForm, setCenterForm] = useState({ name: '', city: '' });

  // App Release / APK Upload State
  const [relVersion, setRelVersion] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [relFile, setRelFile] = useState(null);
  const [uploadingRel, setUploadingRel] = useState(false);

  const showSuccess = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const requestJson = async (path, method, body, successText) => {
    try {
      const res = await fetch(`${API_URL}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(`Error: ${json.error || json.message || res.statusText}`);
        return false;
      }
      showSuccess(successText);
      onUpdated();
      return true;
    } catch {
      alert('Cannot reach backend server');
      return false;
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!newProd.name || !newProd.price_per_kg) {
      alert('Enter Product Name and Buying Price ($/kg).');
      return;
    }
    const ok = await requestJson('/api/admin/products', 'POST', newProd, `Added "${newProd.name}" at $${newProd.price_per_kg}/kg!`);
    if (ok) setNewProd({ name: '', price_per_kg: '' });
  };

  const saveEditedPrice = async (prod) => {
    if (!editingPrice) {
      alert('Enter a price.');
      return;
    }
    const ok = await requestJson(
      '/api/admin/products/price',
      'PUT',
      { id: prod.id, price_per_kg: editingPrice },
      `Updated ${prod.name} price to $${Number(editingPrice).toFixed(2)}/kg!`
    );
    if (ok) {
      setEditingProdId(null);
      setEditingPrice('');
    }
  };

  const addLocation = async (e) => {
    e.preventDefault();
    if (!locForm.province || !locForm.city || !locForm.ward) {
      alert('Fill Province, City, and Ward.');
      return;
    }
    const ok = await requestJson('/api/admin/locations', 'POST', locForm, `Added ${locForm.ward} to ${locForm.city}`);
    if (ok) setLocForm({ ...locForm, ward: '' });
  };

  const addTraining = async (e) => {
    e.preventDefault();
    if (!trainTitle) {
      alert('Enter a Training Topic Title.');
      return;
    }
    setUploadingTrain(true);
    try {
      const fd = new FormData();
      fd.append('title', trainTitle);
      fd.append('material_content', trainNotes);
      if (trainFile) fd.append('file', trainFile);

      const res = await fetch(`${API_URL}/api/admin/trainings`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(`Error: ${json.error || res.statusText}`);
      } else {
        showSuccess(`Saved training "${trainTitle}"!`);
        setTrainTitle('');
        setTrainNotes('');
        setTrainFile(null);
        onUpdated();
      }
    } catch {
      alert('Upload failed — check backend server.');
    } finally {
      setUploadingTrain(false);
    }
  };

  const handleSurveyFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = String(reader.result || '').replace(/^\uFEFF/, '');
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length === 0) {
        alert('This file appears to be empty.');
        return;
      }

      const defaultTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
      setUploadedFileName(file.name);
      setSurveyTitle((prev) => (prev.trim() ? prev : defaultTitle));

      if (lines[0].includes(',')) {
        const headers = lines[0].split(',').map((h) => formatHeaderQuestion(h));
        const optionsByCol = headers.map(() => new Set());

        for (let r = 1; r < lines.length; r++) {
          const cells = lines[r].split(',').map((c) => c.trim());
          headers.forEach((_, idx) => {
            if (cells[idx]) optionsByCol[idx].add(cells[idx]);
          });
        }

        const structured = headers
          .map((label, idx) => ({
            label,
            options: [...optionsByCol[idx]],
          }))
          .filter((q) => q.label);

        setUploadedSurveyQuestions(structured);
      } else {
        setUploadedSurveyQuestions(lines.map((q) => ({ label: q, options: [] })));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const addSurvey = async (e) => {
    e.preventDefault();
    const cleanTitle = surveyTitle.trim();
    if (!cleanTitle) {
      alert('Please enter a Survey Title.');
      return;
    }

    let questionsToSave = [];
    if (surveyMode === 'csv') {
      if (uploadedSurveyQuestions.length === 0) {
        alert('Please choose a .csv or .txt survey file first.');
        return;
      }
      questionsToSave = uploadedSurveyQuestions;
    } else {
      if (!manualQuestionsText.trim()) {
        alert('Please type at least 1 question (1 per line).');
        return;
      }
      const sep = manualQuestionsText.includes('\n') ? /\r?\n/ : ',';
      questionsToSave = manualQuestionsText
        .split(sep)
        .map((q) => q.trim())
        .filter(Boolean);
    }

    const ok = await requestJson(
      '/api/admin/surveys',
      'POST',
      { title: cleanTitle, questions: questionsToSave },
      `Created survey "${cleanTitle}" (${questionsToSave.length} questions)!`
    );
    if (ok) {
      setSurveyTitle('');
      setManualQuestionsText('');
      setUploadedSurveyQuestions([]);
      setUploadedFileName('');
    }
  };

  const addAgent = async (e) => {
    e.preventDefault();
    if (!agentForm.username || !agentForm.password || !agentForm.city) {
      alert('Enter Username, Password, and select a City.');
      return;
    }
    const ok = await requestJson('/api/admin/agents', 'POST', agentForm, `Saved phone login "${agentForm.username}" for ${agentForm.city}`);
    if (ok) setAgentForm({ username: '', password: '', province: '', city: '' });
  };

  const addProcessedProduct = async (e) => {
    e.preventDefault();
    if (!procProdForm.name || !procProdForm.source_crop) {
      alert('Enter Processed Product name (e.g. Rosella Oil) and Source Crop.');
      return;
    }
    const ok = await requestJson('/api/admin/processed-products', 'POST', procProdForm, `Added "${procProdForm.name}"`);
    if (ok) setProcProdForm({ name: '', source_crop: '', unit: 'Litres' });
  };

  const addCenter = async (e) => {
    e.preventDefault();
    if (!centerForm.name || !centerForm.city) {
      alert('Enter Processing Center Name and select a City.');
      return;
    }
    const ok = await requestJson('/api/admin/processing-centers', 'POST', centerForm, `Added "${centerForm.name}"!`);
    if (ok) setCenterForm({ name: '', city: '' });
  };

  const publishRelease = async (e) => {
    e.preventDefault();
    if (!relVersion || !relFile) {
      alert('Enter Version (e.g. 1.1.0) and choose an .apk file.');
      return;
    }
    setUploadingRel(true);
    try {
      const fd = new FormData();
      fd.append('version', relVersion);
      fd.append('release_notes', relNotes);
      fd.append('apk', relFile);

      const res = await fetch(`${API_URL}/api/admin/app-releases`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(`Error: ${json.error || res.statusText}`);
      } else {
        showSuccess(`Published AgriConnect v${relVersion}! Already-installed phones will prompt to update when online.`);
        setRelVersion('');
        setRelNotes('');
        setRelFile(null);
        onUpdated();
      }
    } catch {
      alert('APK upload failed.');
    } finally {
      setUploadingRel(false);
    }
  };

  const delItem = async (path) => {
    await fetch(`${API_URL}${path}`, { method: 'DELETE' });
    onUpdated();
  };

  const uniqueCities = Object.values(
    locations.reduce((acc, l) => {
      if (l.city && !acc[l.city]) acc[l.city] = l;
      return acc;
    }, {})
  );

  const latestRelease = appReleases[0] || null;

  const menuCards = [
    { id: 'products', title: 'Raw Products & Prices', desc: 'Set official crops & $/kg buying rates', count: products.length, icon: DollarSign, bg: '#ecfdf5', color: '#14452b' },
    { id: 'wards', title: 'Provinces, Cities & Wards', desc: 'Manage geographical hierarchy', count: locations.length, icon: MapPin, bg: '#eff6ff', color: '#1d4ed8' },
    { id: 'training', title: 'Training & Materials', desc: 'Upload videos, PDFs & lesson notes', count: trainings.length, icon: GraduationCap, bg: '#f5f3ff', color: '#6d28d9' },
    { id: 'surveys', title: 'Company Surveys', desc: 'Upload CSV surveys or create manually', count: surveyTemplates.length, icon: ClipboardList, bg: '#fef2f2', color: '#b91c1c' },
    { id: 'agents', title: 'City Phone Logins', desc: 'Assign field device usernames & PINs', count: agents.length, icon: Smartphone, bg: '#fffbeb', color: '#b45309' },
    { id: 'processed', title: 'Processed Products', desc: 'Define oils, powders & output units', count: processedProducts.length, icon: Package, bg: '#f0fdfa', color: '#0f766e' },
    { id: 'centers', title: 'Processing Centers', desc: 'Manage regional processing depots', count: processingCenters.length, icon: Factory, bg: '#f3f4f6', color: '#374151' },
    { id: 'releases', title: 'Mobile App Releases (APK)', desc: 'Upload new APK builds & auto-update phones', count: appReleases.length, icon: Download, bg: '#dbeafe', color: '#1e40af' },
  ];

  return (
    <div>
      {statusMsg && (
        <div className="card" style={{ background: '#d1fae5', borderColor: '#16a34a', color: '#065f46', padding: 12 }}>
          <strong>✅ {statusMsg}</strong>
        </div>
      )}

      {section === 'menu' && (
        <div>
          <div className="card" style={{ marginBottom: 18 }}>
            <h3 style={{ marginBottom: 4 }}>HQ Configuration Modules</h3>
            <p style={{ fontSize: 13, color: '#6b7280' }}>
              Select any setting category below to configure it on its own clean page.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
            }}
          >
            {menuCards.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="card"
                  style={{
                    marginBottom: 0,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <div
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 12,
                          background: item.bg,
                          color: item.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon size={22} />
                      </div>
                      <span className="badge badge-green">{item.count} items</span>
                    </div>
                    <h3 style={{ marginBottom: 6 }}>{item.title}</h3>
                    <p style={{ fontSize: 13, color: '#6b7280' }}>{item.desc}</p>
                  </div>
                  <div style={{ marginTop: 14, fontSize: 13, fontWeight: 700, color: '#245c3c' }}>
                    Open Settings →
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {section !== 'menu' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setSection('menu')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 10,
              border: '1px solid #d1d5db',
              background: 'white',
              color: '#14452b',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} /> All HQ Settings
          </button>

          {menuCards.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSection(m.id)}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: section === m.id ? '1px solid #245c3c' : '1px solid #e5e7eb',
                background: section === m.id ? '#245c3c' : 'white',
                color: section === m.id ? 'white' : '#4b5563',
                fontWeight: 600,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {m.title}
            </button>
          ))}
        </div>
      )}

      {section === 'products' && (
        <div className="card">
          <h3>Raw Products &amp; Official Buying Prices</h3>
          <form className="inline-form" onSubmit={handleAddProduct}>
            <input className="inline-input" placeholder="Product Name (e.g. Rosella, Marula)" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} />
            <input className="inline-input" type="number" step="0.01" placeholder="Price $/kg" value={newProd.price_per_kg} onChange={(e) => setNewProd({ ...newProd, price_per_kg: e.target.value })} />
            <button className="btn-sm-green" type="submit">Add Product</button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Product</th><th>Price / kg</th><th style={{ width: 110 }}>Actions</th></tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isEditing = editingProdId === p.id;
                  return (
                    <tr key={p.id}>
                      <td><strong>{p.name}</strong></td>
                      <td>
                        {isEditing ? (
                          <input
                            className="inline-input"
                            type="number"
                            step="0.01"
                            style={{ width: 100, padding: '4px 8px' }}
                            value={editingPrice}
                            onChange={(e) => setEditingPrice(e.target.value)}
                            autoFocus
                          />
                        ) : (
                          <span className="badge badge-green">${Number(p.price_per_kg).toFixed(2)}</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {isEditing ? (
                            <>
                              <button type="button" className="btn-del" style={{ background: '#d1fae5', color: '#065f46' }} onClick={() => saveEditedPrice(p)}>
                                <Check size={14} />
                              </button>
                              <button type="button" className="btn-del" style={{ background: '#e5e7eb', color: '#374151' }} onClick={() => setEditingProdId(null)}>
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn-del"
                                style={{ background: '#dbeafe', color: '#1d4ed8' }}
                                onClick={() => {
                                  setEditingProdId(p.id);
                                  setEditingPrice(String(p.price_per_kg));
                                }}
                              >
                                <Pencil size={14} />
                              </button>
                              <button type="button" className="btn-del" onClick={() => delItem(`/api/admin/products/${p.id}`)}>
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'wards' && (
        <div className="card">
          <h3>Provinces, Cities &amp; Wards</h3>
          <form className="inline-form" onSubmit={addLocation}>
            <input className="inline-input" placeholder="Province (e.g. Mashonaland West)" value={locForm.province} onChange={(e) => setLocForm({ ...locForm, province: e.target.value })} />
            <input className="inline-input" placeholder="City (e.g. Kadoma)" value={locForm.city} onChange={(e) => setLocForm({ ...locForm, city: e.target.value })} />
            <input className="inline-input" placeholder="Ward (e.g. Ward 3)" value={locForm.ward} onChange={(e) => setLocForm({ ...locForm, ward: e.target.value })} />
            <button className="btn-sm-green" type="submit">Add Ward</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Province</th><th>City</th><th>Ward</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {locations.map((l) => (
                  <tr key={l.id}>
                    <td>{l.province}</td>
                    <td><strong>{l.city}</strong></td>
                    <td>{l.ward}</td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/locations/${l.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'training' && (
        <div className="card">
          <h3>Training Topics &amp; Materials</h3>
          <form onSubmit={addTraining} style={{ marginBottom: 18 }}>
            <div className="inline-form" style={{ marginBottom: 8 }}>
              <input className="inline-input" placeholder="Topic Title (e.g. Rosella Harvesting)" value={trainTitle} onChange={(e) => setTrainTitle(e.target.value)} />
            </div>
            <textarea className="inline-input" style={{ width: '100%', marginBottom: 8 }} rows={3} placeholder="Training lesson notes / instructions..." value={trainNotes} onChange={(e) => setTrainNotes(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ fontSize: 13, color: '#374151' }}>
                Upload Video / PDF / Image:{' '}
                <input type="file" accept="video/*,application/pdf,image/*" onChange={(e) => setTrainFile(e.target.files?.[0] || null)} />
              </label>
              <button className="btn-sm-green" type="submit" disabled={uploadingTrain}>
                {uploadingTrain ? 'Uploading...' : 'Add Training'}
              </button>
            </div>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Topic</th><th>Notes</th><th>Attached File</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {trainings.map((t) => (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong></td>
                    <td style={{ fontSize: 13, maxWidth: 320 }}>{t.material_content || '-'}</td>
                    <td style={{ fontSize: 13 }}>
                      {t.material_file_url ? (
                        <a href={`${API_URL}${t.material_file_url}`} target="_blank" rel="noreferrer" style={{ color: '#1565c0', fontWeight: 600 }}>
                          {t.material_file_type?.startsWith('video/') ? '🎬 Video: ' : '📎 '}
                          {t.material_file_name}
                        </a>
                      ) : '-'}
                    </td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/trainings/${t.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'surveys' && (
        <div className="card">
          <h3>Company Surveys (Upload CSV or Type Questions)</h3>

          <div style={{ display: 'flex', gap: 8, marginBottom: 14, maxWidth: 420 }}>
            <button
              type="button"
              onClick={() => setSurveyMode('csv')}
              style={{
                flex: 1, padding: '9px 12px', borderRadius: 8,
                border: surveyMode === 'csv' ? '1px solid #245c3c' : '1px solid #d1d5db',
                background: surveyMode === 'csv' ? '#ecfdf5' : '#f9fafb',
                color: surveyMode === 'csv' ? '#14452b' : '#4b5563',
                fontWeight: 700, fontSize: 13, cursor: 'pointer',
              }}
            >
              📄 Upload CSV / TXT
            </button>
            <button
              type="button"
              onClick={() => setSurveyMode('manual')}
              style={{
                flex: 1, padding: '9px 12px', borderRadius: 8,
                border: surveyMode === 'manual' ? '1px solid #245c3c' : '1px solid #d1d5db',
                background: surveyMode === 'manual' ? '#ecfdf5' : '#f9fafb',
                color: surveyMode === 'manual' ? '#14452b' : '#4b5563',
                fontWeight: 700, fontSize: 13, cursor: 'pointer',
              }}
            >
              ✍️ Type Questions
            </button>
          </div>

          <form onSubmit={addSurvey} style={{ marginBottom: 18 }}>
            <div className="inline-form" style={{ marginBottom: 10 }}>
              <input className="inline-input" placeholder="Survey Title (e.g. Rosella Farmer Survey)" value={surveyTitle} onChange={(e) => setSurveyTitle(e.target.value)} />
            </div>

            {surveyMode === 'csv' ? (
              <div style={{ background: '#f9fafb', border: '1px dashed #9ca3af', borderRadius: 10, padding: 14, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input ref={surveyFileRef} type="file" accept=".csv,.txt" onChange={handleSurveyFileUpload} style={{ fontSize: 13 }} />
                  <button className="btn-sm-green" type="submit">Create Survey</button>
                </div>
                {uploadedSurveyQuestions.length > 0 ? (
                  <div style={{ marginTop: 8, fontSize: 13, color: '#065f46', fontWeight: 600 }}>
                    ✅ Ready ({uploadedFileName}): {uploadedSurveyQuestions.length} questions detected (
                    {uploadedSurveyQuestions.slice(0, 3).map((q) => q.label).join(' • ')}...)
                  </div>
                ) : (
                  <div style={{ marginTop: 8, fontSize: 12, color: '#6b7280' }}>
                    CSV format: Row 1 = Questions, Rows 2+ = Dropdown answer choices.
                  </div>
                )}
              </div>
            ) : (
              <div>
                <textarea className="inline-input" style={{ width: '100%', marginBottom: 8 }} rows={4} placeholder="Type 1 question per line..." value={manualQuestionsText} onChange={(e) => setManualQuestionsText(e.target.value)} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
                  <button className="btn-sm-green" type="submit">Create Survey</button>
                </div>
              </div>
            )}
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Survey Title</th><th>Questions</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {surveyTemplates.map((st) => {
                  const qs = parseJsonSafe(st.questions, []);
                  const labels = Array.isArray(qs) ? qs.map((q) => (typeof q === 'string' ? q : q.label)) : [];
                  return (
                    <tr key={st.id}>
                      <td><strong>{st.title}</strong></td>
                      <td style={{ fontSize: 13 }}><strong>{labels.length} questions:</strong> {labels.join(' • ')}</td>
                      <td>
                        <button className="btn-del" onClick={() => delItem(`/api/admin/surveys/${st.id}`)}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'agents' && (
        <div className="card">
          <h3>City Phone Logins</h3>
          <form className="inline-form" onSubmit={addAgent}>
            <input className="inline-input" placeholder="Username (e.g. kadoma2)" value={agentForm.username} onChange={(e) => setAgentForm({ ...agentForm, username: e.target.value })} />
            <input className="inline-input" placeholder="Password / PIN" value={agentForm.password} onChange={(e) => setAgentForm({ ...agentForm, password: e.target.value })} />
            <select
              className="inline-input"
              value={agentForm.city}
              onChange={(e) => {
                const found = uniqueCities.find((c) => c.city === e.target.value);
                setAgentForm({ ...agentForm, city: e.target.value, province: found ? found.province : '' });
              }}
            >
              <option value="">-- Assign City --</option>
              {uniqueCities.map((c) => (
                <option key={c.city} value={c.city}>{c.city} ({c.province})</option>
              ))}
            </select>
            <button className="btn-sm-green" type="submit">Save Phone Login</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Username</th><th>Password</th><th>Assigned City</th><th>Province</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id}>
                    <td><span className="code-pill">{a.username}</span></td>
                    <td><code>{a.password}</code></td>
                    <td><strong>{a.city}</strong></td>
                    <td>{a.province}</td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/agents/${a.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'processed' && (
        <div className="card">
          <h3>Processed Products (Value-Added)</h3>
          <form className="inline-form" onSubmit={addProcessedProduct}>
            <input className="inline-input" placeholder="Processed Item (e.g. Rosella Oil)" value={procProdForm.name} onChange={(e) => setProcProdForm({ ...procProdForm, name: e.target.value })} />
            <select className="inline-input" value={procProdForm.source_crop} onChange={(e) => setProcProdForm({ ...procProdForm, source_crop: e.target.value })}>
              <option value="">-- Source Crop --</option>
              {products.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
            <select className="inline-input" value={procProdForm.unit} onChange={(e) => setProcProdForm({ ...procProdForm, unit: e.target.value })}>
              <option value="Litres">Litres</option>
              <option value="kg">kg</option>
              <option value="Bottles">Bottles</option>
              <option value="Packets">Packets</option>
            </select>
            <button className="btn-sm-green" type="submit">Add Processed Product</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Processed Product</th><th>From Crop</th><th>Unit</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {processedProducts.map((pp) => (
                  <tr key={pp.id}>
                    <td><strong>{pp.name}</strong></td>
                    <td>{pp.source_crop}</td>
                    <td><span className="badge badge-blue">{pp.unit}</span></td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/processed-products/${pp.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'centers' && (
        <div className="card">
          <h3>Processing Centers</h3>
          <form className="inline-form" onSubmit={addCenter}>
            <input className="inline-input" placeholder="Center Name (e.g. Kadoma Central Hub)" value={centerForm.name} onChange={(e) => setCenterForm({ ...centerForm, name: e.target.value })} />
            <select className="inline-input" value={centerForm.city} onChange={(e) => setCenterForm({ ...centerForm, city: e.target.value })}>
              <option value="">-- Select City --</option>
              {uniqueCities.map((c) => (
                <option key={c.city} value={c.city}>{c.city}</option>
              ))}
            </select>
            <button className="btn-sm-green" type="submit">Add Center</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Center Name</th><th>City</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {processingCenters.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.city}</td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/processing-centers/${c.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. MOBILE APP RELEASES & LATEST APK PAGE */}
      {section === 'releases' && (
        <div className="card">
          <h3>Mobile App Releases &amp; APK Distribution</h3>

          {/* Current Latest Download Banner */}
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #16a34a',
              borderRadius: 12,
              padding: 16,
              marginBottom: 18,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#065f46' }}>LATEST AVAILABLE MOBILE APP</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#14452b', marginTop: 2 }}>
                {latestRelease ? `AgriConnect v${latestRelease.version} (.apk)` : 'AgriConnect PWA (v1.0.0)'}
              </div>
              <div style={{ fontSize: 12, color: '#4b5563', marginTop: 2 }}>
                {latestRelease
                  ? `${latestRelease.release_notes || 'Latest build'} • ${latestRelease.file_size_mb} MB`
                  : 'No .apk uploaded yet — clicking Download opens the instant Phone PWA Installer (/app/).'}
              </div>
            </div>
            <a
              href={`${API_URL}/download/latest.apk`}
              className="btn-sm-green"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '11px 16px' }}
            >
              <Download size={16} /> Download Latest {latestRelease ? `v${latestRelease.version}` : 'App'}
            </a>
          </div>

          <form onSubmit={publishRelease} style={{ marginBottom: 18 }}>
            <div className="inline-form" style={{ marginBottom: 8 }}>
              <input
                className="inline-input"
                placeholder="New Version (e.g. 1.1.0)"
                value={relVersion}
                onChange={(e) => setRelVersion(e.target.value)}
              />
              <input
                className="inline-input"
                style={{ flex: 2 }}
                placeholder="Release Notes (e.g. Added Bag Traceability & Survey Pages)"
                value={relNotes}
                onChange={(e) => setRelNotes(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ fontSize: 13, color: '#374151' }}>
                Select Android Build (<code>.apk</code>):{' '}
                <input type="file" accept=".apk,application/vnd.android.package-archive" onChange={(e) => setRelFile(e.target.files?.[0] || null)} />
              </label>
              <button className="btn-sm-green" type="submit" disabled={uploadingRel}>
                {uploadingRel ? 'Uploading APK...' : 'Publish New Release'}
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Version</th><th>File</th><th>Size</th><th>Release Notes</th><th>Download</th><th style={{ width: 70 }}></th></tr>
              </thead>
              <tbody>
                {appReleases.map((r) => (
                  <tr key={r.id}>
                    <td><span className="code-pill">v{r.version}</span></td>
                    <td>{r.file_name}</td>
                    <td>{r.file_size_mb} MB</td>
                    <td style={{ fontSize: 13 }}>{r.release_notes || '-'}</td>
                    <td>
                      <a href={`${API_URL}${r.file_url}`} download style={{ color: '#1565c0', fontWeight: 600, fontSize: 13 }}>
                        Download
                      </a>
                    </td>
                    <td>
                      <button className="btn-del" onClick={() => delItem(`/api/admin/app-releases/${r.id}`)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
                {appReleases.length === 0 && (
                  <tr><td colSpan="6">No APK builds uploaded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}