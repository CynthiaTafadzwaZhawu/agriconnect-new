import { useState } from 'react';
import { Sprout, User, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Download } from 'lucide-react';
import { API_URL } from '../sync';

export default function LoginScreen({ onSuccess, onInstall }) {
  const [username, setUsername] = useState('kadoma');
  const [password, setPassword] = useState('1234');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Invalid district credentials');
      } else {
        await onSuccess(json);
      }
    } catch {
      setError('Unable to reach HQ server. Connect to internet for first sync.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="phone-frame"
      style={{
        background: 'linear-gradient(165deg, #0d331f 0%, #1d5738 52%, #2c7a4e 100%)',
        justifyContent: 'space-between',
        padding: '44px 22px 24px',
      }}
    >
      <div style={{ textAlign: 'center', color: 'white', marginTop: 10 }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 20,
            background: 'rgba(255, 255, 255, 0.16)',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
            boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
          }}
        >
          <Sprout size={34} color="#a7f3d0" />
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.5px' }}>AgriConnect</h1>
        <p style={{ fontSize: 13, color: '#bbf7d0', marginTop: 4 }}>
          Smart Field Operations • Offline-First
        </p>
      </div>

      <div
        style={{
          background: '#ffffff',
          borderRadius: 24,
          padding: '26px 22px',
          boxShadow: '0 20px 45px rgba(0, 0, 0, 0.28)',
          margin: '20px 0',
        }}
      >
        <h2 style={{ fontSize: 20, fontWeight: 800, color: '#111827', marginBottom: 4 }}>
          District Sign In
        </h2>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>
          Access your assigned wards, buying prices & surveys
        </p>

        {error && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 13,
              marginBottom: 14,
              fontWeight: 500,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={submitLogin}>
          <div className="form-group">
            <label style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#6b7280' }}>
              District Account
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <User size={18} color="#6b7280" style={{ position: 'absolute', left: 13 }} />
              <input
                className="form-input"
                style={{ paddingLeft: 40, background: '#f9fafb', borderRadius: 12 }}
                placeholder="e.g. kadoma or murewa"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#6b7280' }}>
              Access PIN
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Lock size={18} color="#6b7280" style={{ position: 'absolute', left: 13 }} />
              <input
                className="form-input"
                style={{ paddingLeft: 40, paddingRight: 42, background: '#f9fafb', borderRadius: 12 }}
                type={showPass ? 'text' : 'password'}
                placeholder="Enter PIN"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{
                  position: 'absolute',
                  right: 12,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#6b7280',
                  display: 'flex',
                }}
              >
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px 16px',
              borderRadius: 14,
              border: 'none',
              background: 'linear-gradient(135deg, #164e30 0%, #246b43 100%)',
              color: 'white',
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
              marginTop: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 6px 16px rgba(22, 78, 48, 0.3)',
            }}
          >
            {loading ? 'Syncing District Data...' : (
              <>
                Sign In & Sync <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        {onInstall && (
          <button
            type="button"
            onClick={onInstall}
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: 12,
              border: '1px solid #16a34a',
              background: '#ecfdf5',
              color: '#14452b',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              marginTop: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Download size={17} /> Download & Install App on Phone
          </button>
        )}

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #f3f4f6', textAlign: 'center' }}>
          <span style={{ fontSize: 11, color: '#9ca3af', display: 'block', marginBottom: 8 }}>
            QUICK DISTRICT SWITCH
          </span>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
            {[
              { label: 'Kadoma', user: 'kadoma', pin: '1234' },
              { label: 'Murewa', user: 'murewa', pin: '1234' },
            ].map((d) => (
              <button
                key={d.user}
                type="button"
                onClick={() => {
                  setUsername(d.user);
                  setPassword(d.pin);
                }}
                style={{
                  border: username === d.user ? '1px solid #245c3c' : '1px solid #e5e7eb',
                  background: username === d.user ? '#ecfdf5' : '#f9fafb',
                  color: username === d.user ? '#14452b' : '#4b5563',
                  padding: '6px 14px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.75)', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <ShieldCheck size={15} color="#a7f3d0" />
        <span>Encrypted Offline Sync • v1.0</span>
      </div>
    </div>
  );
}