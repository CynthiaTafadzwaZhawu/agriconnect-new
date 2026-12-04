import { useEffect, useState } from 'react';
import {
  UserPlus,
  ShoppingCart,
  Map,
  GraduationCap,
  ClipboardList,
  Settings,
  Home,
  Cloud,
  CloudOff,
  Menu,
  ArrowLeft,
  RefreshCw,
  LogOut,
  Download,
  Sprout,
} from 'lucide-react';
import { db } from './db';
import { getPendingCount, syncPendingData, API_URL } from './sync';

import LoginScreen from './screens/LoginScreen';
import HomeGrid from './screens/HomeGrid';
import RegistrationScreen from './screens/RegistrationScreen';
import InputSupplyScreen from './screens/InputSupplyScreen';
import BuyingScreen from './screens/BuyingScreen';
import MappingScreen from './screens/MappingScreen';
import TrainingScreen from './screens/TrainingScreen';
import SurveyScreen from './screens/SurveyScreen';
import ProcessingScreen from './screens/ProcessingScreen';

const APP_VERSION = '1.0.0';

export default function App() {
  const [session, setSession] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [screen, setScreen] = useState('home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');
  const [farmersList, setFarmersList] = useState([]);
  const [bagsList, setBagsList] = useState([]);
  const [purchasesList, setPurchasesList] = useState([]);
  const [updateInfo, setUpdateInfo] = useState(null);

  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(
    window.matchMedia('(display-mode: standalone)').matches
  );

  const isOnline = networkOnline && !simulatedOffline;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerInstallApp = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } else {
      alert(
        'To install on your phone:\n• Android Chrome: Tap ⋮ (top-right) → "Install app" or "Add to Home screen"\n• iPhone Safari: Tap Share (↑) → "Add to Home Screen"'
      );
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const saved = await db.meta.get('session');
        if (saved && saved.value) {
          setSession(saved.value);
        }
      } finally {
        setLoadingSession(false);
      }
    })();
  }, []);

  const checkAppUpdate = async () => {
    if (!navigator.onLine || simulatedOffline) return;
    try {
      const res = await fetch(`${API_URL}/api/app-version`);
      if (res.ok) {
        const json = await res.json();
        if (json.latest && json.latest.version && json.latest.version !== APP_VERSION) {
          setUpdateInfo(json.latest);
        } else {
          setUpdateInfo(null);
        }
      }
    } catch {
      // Ignore offline
    }
  };

  const refreshLocalState = async (activeSession = session) => {
    if (!activeSession) return;
    const city = activeSession.agent.city;

    const count = await getPendingCount();
    setPendingCount(count);

    const localCityFarmers = await db.farmers.where('city').equals(city).toArray();
    const localPurchases = await db.purchases.where('city').equals(city).toArray();
    let updatedSession = activeSession;

    if (networkOnline && !simulatedOffline) {
      try {
        const res = await fetch(`${API_URL}/api/mobile-config?city=${encodeURIComponent(city)}`);
        if (res.ok) {
          const cfg = await res.json();
          updatedSession = {
            agent: activeSession.agent,
            wards: cfg.wards || [],
            products: cfg.products || [],
            processedProducts: cfg.processedProducts || [],
            processingCenters: cfg.processingCenters || [],
            inputCatalog: cfg.inputCatalog || [],
            trainings: cfg.trainings || [],
            surveyTemplates: cfg.surveyTemplates || [],
            remoteFarmers: cfg.farmers || [],
            remoteBags: cfg.bags || [],
            remotePurchases: cfg.purchases || [],
          };
          setSession(updatedSession);
          await db.meta.put({ key: 'session', value: updatedSession });
        }
      } catch {
        // Offline cache fallback
      }
    }

    const mergedFarmers = [...localCityFarmers];
    for (const remoteF of updatedSession.remoteFarmers || []) {
      if (!mergedFarmers.some((f) => f.farmer_code === remoteF.farmer_code)) {
        mergedFarmers.push(remoteF);
      }
    }
    setFarmersList(mergedFarmers);

    const mergedPurchases = [...localPurchases.reverse()];
    for (const remoteP of updatedSession.remotePurchases || []) {
      if (!mergedPurchases.some((p) => p.client_uuid === remoteP.client_uuid)) {
        mergedPurchases.push(remoteP);
      }
    }
    setPurchasesList(mergedPurchases);

    const localBags = [];
    for (const p of localPurchases) {
      for (const b of p.bags_detail || []) {
        localBags.push({
          ...b,
          farmer_code: p.farmer_code,
          produce_name: p.produce_name,
        });
      }
    }
    const mergedBags = [...localBags];
    for (const remoteB of updatedSession.remoteBags || []) {
      if (!mergedBags.some((b) => b.bag_code === remoteB.bag_code)) {
        mergedBags.push(remoteB);
      }
    }
    setBagsList(mergedBags);
  };

  const runAutoSync = async (showNotice = false, forceOnlineCheck = false) => {
    const currentlyOnline = forceOnlineCheck ? navigator.onLine : isOnline;
    if (!currentlyOnline || !session) return;

    setSyncing(true);
    const result = await syncPendingData();
    setSyncing(false);
    await refreshLocalState(session);
    await checkAppUpdate();
    if (showNotice && result.syncedCount > 0) {
      showToast(`Auto-synced ${result.syncedCount} offline record(s) to HQ Dashboard!`);
    }
  };

  const toggleOfflineDemo = async () => {
    const nextSimulatedOffline = !simulatedOffline;
    setSimulatedOffline(nextSimulatedOffline);
    if (nextSimulatedOffline) {
      showToast('Offline Mode ON — captures will queue locally.');
    } else {
      showToast('Back Online — syncing pending records...');
      if (navigator.onLine) {
        await runAutoSync(true, true);
      }
    }
  };

  useEffect(() => {
    if (!session) return;
    refreshLocalState(session);
    if (isOnline) {
      runAutoSync(false);
      checkAppUpdate();
    }

    const handleOnline = () => {
      setNetworkOnline(true);
      if (!simulatedOffline) runAutoSync(true, true);
    };
    const handleOffline = () => {
      setNetworkOnline(false);
      showToast('Network lost. Saving locally offline.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(() => {
      if (navigator.onLine && !simulatedOffline) {
        runAutoSync(true);
      }
    }, 8000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [session?.agent?.city, simulatedOffline]);

  const handleLoginSuccess = async (loginData) => {
    const newSession = {
      agent: loginData.agent,
      wards: loginData.config.wards || [],
      products: loginData.config.products || [],
      processedProducts: loginData.config.processedProducts || [],
      processingCenters: loginData.config.processingCenters || [],
      inputCatalog: loginData.config.inputCatalog || [],
      trainings: loginData.config.trainings || [],
      surveyTemplates: loginData.config.surveyTemplates || [],
      remoteFarmers: loginData.config.farmers || [],
      remoteBags: loginData.config.bags || [],
      remotePurchases: loginData.config.purchases || [],
    };
    await db.meta.put({ key: 'session', value: newSession });
    setSession(newSession);
    setScreen('home');
    showToast(`Logged into ${loginData.agent.city} District`);
  };

  const handleLogout = async () => {
    await db.meta.delete('session');
    setSession(null);
    setMenuOpen(false);
  };

  if (loadingSession) {
    return <div className="phone-frame" style={{ padding: 30 }}>Loading AgriConnect...</div>;
  }

  if (!session) {
    return (
      <LoginScreen
        onSuccess={handleLoginSuccess}
        onInstall={!isInstalled ? triggerInstallApp : null}
      />
    );
  }

  const navigate = (target) => {
    setScreen(target);
    setMenuOpen(false);
  };

  const handleAfterSave = async (msg) => {
    showToast(msg);
    await refreshLocalState(session);
    if (isOnline) {
      await runAutoSync(true);
    }
  };

  const {
    agent,
    wards,
    products,
    processedProducts,
    processingCenters,
    inputCatalog,
    trainings,
    surveyTemplates,
  } = session;

  return (
    <div className="phone-frame">
      {menuOpen && (
        <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: 22, marginBottom: 2 }}>AgriConnect</h2>
            <p style={{ fontSize: 13, color: '#a7f3d0', marginBottom: 20 }}>
              {agent.city} • {agent.province} • v{APP_VERSION}
            </p>

            <button className="drawer-item" onClick={() => navigate('home')}>
              <Home size={18} /> Home Overview
            </button>
            <button className="drawer-item" onClick={() => navigate('registration')}>
              <UserPlus size={18} /> Registration
            </button>
            <button className="drawer-item" onClick={() => navigate('inputs')}>
              <Sprout size={18} /> Input Supply
            </button>
            <button className="drawer-item" onClick={() => navigate('buying')}>
              <ShoppingCart size={18} /> Buying Produce
            </button>
            <button className="drawer-item" onClick={() => navigate('mapping')}>
              <Map size={18} /> Farm Mapping
            </button>
            <button className="drawer-item" onClick={() => navigate('training')}>
              <GraduationCap size={18} /> Training &amp; Materials
            </button>
            <button className="drawer-item" onClick={() => navigate('survey')}>
              <ClipboardList size={18} /> Field Survey
            </button>
            <button className="drawer-item" onClick={() => navigate('processing')}>
              <Settings size={18} /> Processing &amp; Packaging
            </button>

            <div style={{ marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 12 }}>
              {!isInstalled && (
                <button className="drawer-item" style={{ color: '#a7f3d0' }} onClick={triggerInstallApp}>
                  <Download size={18} /> Install App on Phone
                </button>
              )}
              <button className="drawer-item" style={{ color: '#fca5a5' }} onClick={handleLogout}>
                <LogOut size={18} /> Switch City / Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'home' ? (
        <div className="home-header">
          <div className="home-header-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                className="menu-btn"
                style={{ background: 'rgba(255,255,255,0.18)' }}
                onClick={() => setMenuOpen(true)}
              >
                <Menu size={20} />
              </button>
              <h1>AgriConnect</h1>
            </div>
            <button
              type="button"
              onClick={toggleOfflineDemo}
              style={{ border: 'none', cursor: 'pointer' }}
              className={`status-pill ${isOnline ? 'status-online' : 'status-offline'}`}
            >
              {isOnline ? 'Online (Tap Offline)' : 'Offline (Tap Sync)'}
            </button>
          </div>
          <p>
            <strong>{agent.city}</strong> District • {agent.province}
          </p>
        </div>
      ) : (
        <div className="page-topbar" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="menu-btn" onClick={() => setMenuOpen(true)}>
              <Menu size={20} />
            </button>
            <button className="back-btn" onClick={() => setScreen('home')}>
              <ArrowLeft size={16} /> Back
            </button>
          </div>
          <button
            type="button"
            onClick={toggleOfflineDemo}
            style={{ border: 'none', cursor: 'pointer' }}
            className={`status-pill ${isOnline ? 'status-online' : 'status-offline'}`}
          >
            {isOnline ? `${agent.city} • Online` : `${agent.city} • Offline`}
          </button>
        </div>
      )}

      <div className="content-area">
        {toast && <div className="toast">{toast}</div>}

        {updateInfo && isOnline && (
          <div
            style={{
              background: '#eff6ff',
              border: '1px solid #3b82f6',
              borderRadius: 12,
              padding: '10px 12px',
              marginBottom: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, color: '#1e3a8a' }}>
              <strong>🆕 Update v{updateInfo.version} Available!</strong>
              {updateInfo.release_notes && <div>{updateInfo.release_notes}</div>}
            </div>
            <a
              href={`${API_URL}/download/latest.apk`}
              style={{
                background: '#1d63b8',
                color: 'white',
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Update Now
            </a>
          </div>
        )}

        {screen === 'home' && <HomeGrid onSelect={navigate} />}
        {screen === 'registration' && (
          <RegistrationScreen
            agent={agent}
            wards={wards}
            farmers={farmersList}
            onSaved={handleAfterSave}
            onGoHome={() => setScreen('home')}
          />
        )}
        {screen === 'inputs' && (
          <InputSupplyScreen
            agent={agent}
            farmers={farmersList}
            inputCatalog={inputCatalog || []}
            onSaved={handleAfterSave}
          />
        )}
        {screen === 'buying' && (
          <BuyingScreen
            agent={agent}
            farmers={farmersList}
            products={products}
            existingBags={bagsList}
            purchases={purchasesList}
            onSaved={handleAfterSave}
          />
        )}
        {screen === 'mapping' && (
          <MappingScreen agent={agent} farmers={farmersList} onSaved={handleAfterSave} />
        )}
        {screen === 'training' && (
          <TrainingScreen
            agent={agent}
            farmers={farmersList}
            trainings={trainings}
            onSaved={handleAfterSave}
          />
        )}
        {screen === 'survey' && (
          <SurveyScreen
            agent={agent}
            farmers={farmersList}
            surveyTemplates={surveyTemplates || []}
            onSaved={handleAfterSave}
          />
        )}
        {screen === 'processing' && (
          <ProcessingScreen
            agent={agent}
            farmers={farmersList}
            processedProducts={processedProducts || []}
            processingCenters={processingCenters || []}
            bags={bagsList}
            onSaved={handleAfterSave}
          />
        )}
      </div>

      <div className="bottom-bar">
        <button className="bottom-btn" style={{ color: '#245c3c' }} onClick={() => setScreen('home')}>
          <Home size={20} /> Home
        </button>

        <button className="bottom-btn" onClick={() => runAutoSync(true)}>
          {syncing ? (
            <>
              <RefreshCw size={18} color="#245c3c" /> Syncing...
            </>
          ) : isOnline ? (
            <>
              <Cloud size={20} color={pendingCount > 0 ? '#d97706' : '#16a34a'} />
              <span>{pendingCount > 0 ? `Sync Now (${pendingCount})` : 'All Synced'}</span>
            </>
          ) : (
            <>
              <CloudOff size={20} color="#dc2626" />
              <span style={{ color: '#dc2626' }}>Offline ({pendingCount} pending)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}