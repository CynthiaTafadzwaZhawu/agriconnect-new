import Dexie from 'dexie';

export const db = new Dexie('AgriConnectOfflineDB');

db.version(3).stores({
  meta: 'key',
  farmers: '++id, client_uuid, farmer_code, city, syncStatus',
  mappings: '++id, client_uuid, farmer_code, city, syncStatus',
  purchases: '++id, client_uuid, farmer_code, city, syncStatus',
  input_supplies: '++id, client_uuid, farmer_code, city, syncStatus',
  trainings: '++id, client_uuid, farmer_code, city, syncStatus',
  surveys: '++id, client_uuid, farmer_code, city, syncStatus',
  processing: '++id, client_uuid, batch_code, city, syncStatus',
});