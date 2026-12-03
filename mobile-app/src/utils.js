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

const DISTRICT_CODES = {
  chiredzi: 'CR',
  mwenezi: 'MW',
  chipinge: 'CP',
  beitbridge: 'BB',
  hurungwe: 'HR',
  binga: 'BN',
  nyaminyami: 'NY',
  mbire: 'MB',
  rushinga: 'RS',
  'mt. darwin': 'MD',
  'mt darwin': 'MD',
  murewa: 'MR',
  mudzi: 'MU',
  gwanda: 'GW',
  mutoko: 'MT',
  zvimba: 'ZV',
  kadoma: 'KD',
  marondera: 'MA',
};

export function getDistrict2Code(city = '') {
  const key = String(city).trim().toLowerCase();
  if (DISTRICT_CODES[key]) return DISTRICT_CODES[key];
  return (key.replace(/[^a-z]/g, '').slice(0, 2) || 'AG').toUpperCase();
}

export function getWardNumberOnly(ward = '') {
  const m = String(ward).match(/(\d+)/);
  return m ? m[1] : '1';
}

// Grower Number (Farmer Code) Formula: A + District2 + WardNum + "-" + 0001
export function generateFarmerCode(city, ward = '1', existingFarmers = []) {
  const d2 = getDistrict2Code(city);
  const wNum = getWardNumberOnly(ward);
  const prefixBase = `${d2}${wNum}-`;

  let maxNum = 0;
  for (const f of existingFarmers) {
    const code = String(f.farmer_code || '');
    if (code.slice(1).startsWith(prefixBase)) {
      const parts = code.split('-');
      const num = parseInt(parts[1], 10);
      if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    }
  }

  const n = maxNum + 1;
  const letter = String.fromCharCode(65 + Math.floor((n - 1) / 9999));
  const seq = String(((n - 1) % 9999) + 1).padStart(4, '0');
  return `${letter}${d2}${wNum}-${seq}`;
}

export function getCityShort(city = '') {
  return getDistrict2Code(city);
}

export function getWardShort(ward = '') {
  const m = String(ward).match(/(\d+)/);
  if (m) return `W${m[1].padStart(2, '0')}`;
  return (String(ward).replace(/[^a-zA-Z]/g, '').slice(0, 3) || 'W00').toUpperCase();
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