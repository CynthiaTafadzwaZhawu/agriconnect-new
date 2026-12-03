import { db } from './db';

export const API_URL = import.meta.env.DEV
  ? `http://${window.location.hostname}:5000`
  : window.location.origin;

export async function getPendingCount() {
  const counts = await Promise.all([
    db.farmers.where('syncStatus').equals('pending').count(),
    db.mappings.where('syncStatus').equals('pending').count(),
    db.purchases.where('syncStatus').equals('pending').count(),
    db.input_supplies.where('syncStatus').equals('pending').count(),
    db.trainings.where('syncStatus').equals('pending').count(),
    db.surveys.where('syncStatus').equals('pending').count(),
    db.processing.where('syncStatus').equals('pending').count(),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

export async function syncPendingData() {
  if (!navigator.onLine) {
    return { status: 'offline', syncedCount: 0 };
  }

  const [farmers, mappings, purchases, inputSupplies, trainings, surveys, processing] = await Promise.all([
    db.farmers.where('syncStatus').equals('pending').toArray(),
    db.mappings.where('syncStatus').equals('pending').toArray(),
    db.purchases.where('syncStatus').equals('pending').toArray(),
    db.input_supplies.where('syncStatus').equals('pending').toArray(),
    db.trainings.where('syncStatus').equals('pending').toArray(),
    db.surveys.where('syncStatus').equals('pending').toArray(),
    db.processing.where('syncStatus').equals('pending').toArray(),
  ]);

  const totalPending =
    farmers.length +
    mappings.length +
    purchases.length +
    inputSupplies.length +
    trainings.length +
    surveys.length +
    processing.length;

  if (totalPending === 0) {
    return { status: 'synced', syncedCount: 0 };
  }

  try {
    const response = await fetch(`${API_URL}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        farmers,
        mappings,
        purchases,
        inputSupplies,
        trainings,
        surveys,
        processing,
      }),
    });

    if (!response.ok) throw new Error('Server rejected sync');
    const data = await response.json();

    if (data.success) {
      await Promise.all([
        db.farmers.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.mappings.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.purchases.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.input_supplies.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.trainings.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.surveys.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
        db.processing.where('syncStatus').equals('pending').modify({ syncStatus: 'synced' }),
      ]);
      return { status: 'synced', syncedCount: totalPending };
    }
    return { status: 'error', syncedCount: 0 };
  } catch (err) {
    console.warn('Waiting for backend/connection:', err.message);
    return { status: 'error', syncedCount: 0 };
  }
}