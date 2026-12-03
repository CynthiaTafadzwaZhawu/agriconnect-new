import {
  UserPlus,
  ShoppingCart,
  Map,
  GraduationCap,
  ClipboardList,
  Settings,
  Sprout,
} from 'lucide-react';

export default function HomeGrid({ onSelect }) {
  const modules = [
    { key: 'registration', title: 'Registration', sub: 'Onboard farmers', bg: '#e8f5e9', color: '#2e7d32', icon: UserPlus },
    { key: 'inputs', title: 'Input Supply', sub: 'Seeds & fertilizers', bg: '#ecfdf5', color: '#047857', icon: Sprout },
    { key: 'buying', title: 'Buying', sub: 'Batch bag weighing', bg: '#fff3e0', color: '#8d4b00', icon: ShoppingCart },
    { key: 'mapping', title: 'Farm Mapping', sub: 'GPS capture', bg: '#e3f2fd', color: '#1565c0', icon: Map },
    { key: 'training', title: 'Training', sub: 'Lessons & videos', bg: '#ede7f6', color: '#5e35b1', icon: GraduationCap },
    { key: 'survey', title: 'Survey', sub: 'HQ surveys', bg: '#fbe9e7', color: '#963718', icon: ClipboardList },
    { key: 'processing', title: 'Processing', sub: 'Oil & packaging', bg: '#e0f2f1', color: '#00695c', icon: Settings },
  ];

  return (
    <>
      <div className="section-label">FIELD MODULES</div>
      <div className="module-grid">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <button key={m.key} className="module-card" onClick={() => onSelect(m.key)}>
              <div className="module-icon-box" style={{ background: m.bg, color: m.color }}>
                <Icon size={22} />
              </div>
              <h3>{m.title}</h3>
              <p>{m.sub}</p>
            </button>
          );
        })}
      </div>
    </>
  );
}