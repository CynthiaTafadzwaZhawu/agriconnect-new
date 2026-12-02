export function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateFarmerCode(city) {
  const prefix = (city || 'AG').slice(0, 2).toUpperCase();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

export function getCityShort(city = '') {
  const c = city.trim().toLowerCase();
  const map = { murewa: 'MRW', kadoma: 'KDM', marondera: 'MRD', harare: 'HRE', mutare: 'MTR', gweru: 'GWR' };
  if (map[c]) return map[c];
  return (city.replace(/[^a-zA-Z]/g, '').slice(0, 3) || 'AGR').toUpperCase();
}

export function getWardShort(ward = '') {
  const numMatch = ward.match(/ward\s*(\d+)/i) || ward.match(/(\d+)/);
  if (numMatch) {
    return `W${numMatch[1].padStart(2, '0')}`;
  }
  const letters = ward.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
  return letters || 'W00';
}

export function buildBagCode({ city, ward, farmerCode, bagNumber }) {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yy}${mm}${dd}`;

  const cShort = getCityShort(city);
  const wShort = getWardShort(ward);
  const fShort = (farmerCode || 'F000').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();
  const bShort = String(bagNumber).padStart(2, '0');

  return `${cShort}-${datePart}-${wShort}-${fShort}-${bShort}`;
}