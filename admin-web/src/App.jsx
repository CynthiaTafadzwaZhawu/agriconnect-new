import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Map as MapIcon,
  GraduationCap,
  ClipboardList,
  Package,
  RefreshCw,
  Search,
  Sliders,
  Download,
  Sprout,
  Upload,
} from 'lucide-react';
import { API_URL } from './config';
import ExcelExportBar from './components/ExcelExportBar';
import ExcelImportPage from './components/ExcelImportPage';
import TabKpis from './components/TabKpis';
import OverviewSection from './components/Charts';
import HQSetupConsole from './components/HQSetupConsole';
import {
  FarmersTable,
  InputSupplyTable,
  BuyingTable,
  MappingTable,
  TrainingTable,
  SurveysTable,
  ProcessingTable,
} from './components/DataTables';

export default function App() {
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [lastUpdated, setLastUpdated] = useState('');
  const [connError, setConnError] = useState('');

  const [data, setData] = useState({
    cities: [],
    analytics: {
      totalFarmers: 0,
      totalMappings: 0,
      totalPurchases: 0,
      totalBags: 0,
      totalInputs: 0,
      totalWeightKg: 0,
      totalSpentUsd: 0,
      totalTrainings: 0,
      totalSurveys: 0,
      totalBatches: 0,
    },
    farmers: [],
    mappings: [],
    purchases: [],
    bags: [],
    inputSupplies: [],
    trainings: [],
    surveys: [],
    processing: [],
  });

  const [config, setConfig] = useState({
    locations: [],
    products: [],
    processedProducts: [],
    processingCenters: [],
    inputCatalog: [],
    trainings: [],
    agents: [],
    surveyTemplates: [],
    appReleases: [],
  });

  const fetchDashboard = async (cityFilter = selectedCity) => {
    try {
      const res = await fetch(`${API_URL}/api/dashboard?city=${encodeURIComponent(cityFilter)}`);
      if (!res.ok) throw new Error('Backend error');
      const json = await res.json();
      if (json && json.analytics) {
        setData(json);
        setLastUpdated(new Date().toLocaleTimeString());
        setConnError('');
      }
    } catch {
      setConnError('Cannot reach backend server');
    }
  };

  const fetchConfig = async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/config`);
      if (!res.ok) return;
      const json = await res.json();
      setConfig({
        locations: json.locations || [],
        products: json.products || [],
        processedProducts: json.processedProducts || [],
        processingCenters: json.processingCenters || [],
        inputCatalog: json.inputCatalog || [],
        trainings: json.trainings || [],
        agents: json.agents || [],
        surveyTemplates: json.surveyTemplates || [],
        appReleases: json.appReleases || [],
      });
    } catch {
      // handled by connError
    }
  };

  useEffect(() => {
    fetchDashboard(selectedCity);
    fetchConfig();
    const timer = setInterval(() => fetchDashboard(selectedCity), 5000);
    return () => clearInterval(timer);
  }, [selectedCity]);

  const q = search.toLowerCase();
  const match = (obj) => JSON.stringify(obj).toLowerCase().includes(q);

  const farmersFiltered = (data.farmers || []).filter(match);
  const inputsFiltered = (data.inputSupplies || []).filter(match);
  const purchasesFiltered = (data.purchases || []).filter(match);
  const bagsFiltered = (data.bags || []).filter(match);
  const mappingsFiltered = (data.mappings || []).filter(match);
  const trainingsFiltered = (data.trainings || []).filter(match);
  const surveysFiltered = (data.surveys || []).filter(match);
  const processingFiltered = (data.processing || []).filter(match);

  const farmerTotals = {};
  for (const p of data.purchases || []) {
    if (!farmerTotals[p.farmer_code]) {
      farmerTotals[p.farmer_code] = { kg: 0, usd: 0 };
    }
    farmerTotals[p.farmer_code].kg += Number(p.weight_kg || 0);
    farmerTotals[p.farmer_code].usd += Number(p.total_payment || 0);
  }

  const latestApp = (config.appReleases || [])[0];

  const navItems = [
    { id: 'overview', label: 'Analytics Overview', icon: LayoutDashboard },
    { id: 'console', label: 'HQ Setup Console', icon: Sliders },
    { id: 'import', label: 'Import Excel Data', icon: Upload },
    { id: 'farmers', label: `Farmers (${(data.farmers || []).length})`, icon: Users },
    { id: 'inputs', label: `Input Supply (${(data.inputSupplies || []).length})`, icon: Sprout },
    { id: 'buying', label: `Buying & Prices (${(data.purchases || []).length})`, icon: ShoppingCart },
    { id: 'mapping', label: `Farm Mapping (${(data.mappings || []).length})`, icon: MapIcon },
    { id: 'training', label: `Training (${(data.trainings || []).length})`, icon: GraduationCap },
    { id: 'surveys', label: `Field Surveys (${(data.surveys || []).length})`, icon: ClipboardList },
    { id: 'processing', label: `Processing & Packaging (${(data.processing || []).length})`, icon: Package },
  ];

  return (
    <div className="dash-layout">
      <aside className="sidebar">
        <div className="brand">
          <h1>AgriConnect</h1>
          <p>Web Analytics &amp; HQ Console</p>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-btn ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <Icon size={18} />
              {item.label}
            </button>
          );
        })}

        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.15)' }}>
          <a
            href={`${API_URL}/download/latest.apk`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: '#245c3c',
              color: '#d1fae5',
              padding: '11px 12px',
              borderRadius: 10,
              textDecoration: 'none',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            <Download size={17} />
            <div>
              <div>Download Field App</div>
              <div style={{ fontSize: 11, fontWeight: 500, color: '#a7f3d0' }}>
                {latestApp ? `Latest: v${latestApp.version} (.apk)` : 'PWA / Latest Build'}
              </div>
            </div>
          </a>
        </div>
      </aside>

      <main className="main-panel">
        <div className="topbar">
          <div>
            <h2>Field Operations Dashboard</h2>
            <p style={{ fontSize: 13, color: '#6b7280' }}>
              {selectedCity === 'ALL' ? 'All Districts' : `${selectedCity} District`} • Auto-synced from Field Apps
            </p>
          </div>

          <div className="topbar-actions">
            <select
              className="city-select"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
            >
              <option value="ALL">All Cities / Districts</option>
              {(data.cities || []).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <span className="live-badge">
              {connError ? 'Disconnected' : `Live Sync ${lastUpdated ? `• ${lastUpdated}` : ''}`}
            </span>

            <div className="search-box">
              <Search size={16} color="#6b7280" />
              <input
                placeholder="Search name, code, crop..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button
              className="refresh-btn"
              onClick={() => {
                fetchDashboard(selectedCity);
                fetchConfig();
              }}
            >
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {connError && (
          <div className="card" style={{ background: '#fee2e2', borderColor: '#fca5a5', color: '#991b1b' }}>
            <strong>{connError}</strong> — Make sure <code>node server.js</code> is running.
          </div>
        )}

        <ExcelExportBar tab={tab} data={data} selectedCity={selectedCity} />

        <TabKpis tab={tab} data={data} />

        {tab === 'overview' && <OverviewSection data={data} />}
        {tab === 'console' && (
          <HQSetupConsole
            config={config}
            onUpdated={() => {
              fetchConfig();
              fetchDashboard(selectedCity);
            }}
          />
        )}
        {tab === 'import' && (
          <ExcelImportPage onImported={() => fetchDashboard(selectedCity)} />
        )}
        {tab === 'farmers' && <FarmersTable farmers={farmersFiltered} farmerTotals={farmerTotals} />}
        {tab === 'inputs' && <InputSupplyTable inputSupplies={inputsFiltered} />}
        {tab === 'buying' && (
          <BuyingTable
            purchases={purchasesFiltered}
            bags={bagsFiltered}
            onRefresh={() => fetchDashboard(selectedCity)}
          />
        )}
        {tab === 'mapping' && <MappingTable mappings={mappingsFiltered} />}
        {tab === 'training' && <TrainingTable trainings={trainingsFiltered} />}
        {tab === 'surveys' && <SurveysTable surveys={surveysFiltered} />}
        {tab === 'processing' && <ProcessingTable processing={processingFiltered} />}
      </main>
    </div>
  );
}