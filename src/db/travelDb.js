import Dexie from 'dexie';

export const db = new Dexie('WayfarerLogDB');

db.version(1).stores({
  waypoints: '++id, title, note, category, status, createdAt, updatedAt',
  photos: '++id, waypointId, capturedAt',
  tripChecklist: '++id, text, done, createdAt',
});

db.version(2).stores({
  waypoints: '++id, title, note, category, status, createdAt, updatedAt',
  photos: '++id, waypointId, capturedAt',
  tripChecklist: '++id, text, done, createdAt',
  settings: '&key',
});

const categories = new Set(['sight', 'food', 'stay', 'route']);
const statuses = new Set(['planned', 'visited']);
const demoWaypointPhotos = [
  { title: 'Glencoe Visitor Centre', lat: 56.682, lng: -5.1027, photo: '/demo/glencoe.svg' },
  { title: 'Loch Lomond, Balmaha', lat: 56.0798, lng: -4.554, photo: '/demo/loch-lomond.svg' },
  { title: 'Edinburgh Castle', lat: 55.9486, lng: -3.1999, photo: '/demo/edinburgh-castle.svg' },
];

function validateWaypoint(waypoint) {
  if (!waypoint || typeof waypoint !== 'object') throw new TypeError('Waypoint must be an object.');
  if (typeof waypoint.title !== 'string' || !waypoint.title.trim()) {
    throw new TypeError('Waypoint title is required.');
  }
  if (!categories.has(waypoint.category)) throw new TypeError('Waypoint category is invalid.');
  if (!statuses.has(waypoint.status)) throw new TypeError('Waypoint status is invalid.');
  if (!Array.isArray(waypoint.checklist)) throw new TypeError('Waypoint checklist must be an array.');
  if (waypoint.address !== undefined && typeof waypoint.address !== 'string') {
    throw new TypeError('Waypoint address must be text.');
  }
  if (
    waypoint.coords !== null &&
    waypoint.coords !== undefined &&
    (typeof waypoint.coords.lat !== 'number' || typeof waypoint.coords.lng !== 'number')
  ) {
    throw new TypeError('Waypoint coordinates are invalid.');
  }
}

export async function backfillDemoWaypointPhotos() {
  const waypoints = await db.waypoints.toArray();
  const updates = waypoints.flatMap((waypoint) => {
    if (typeof waypoint.photo === 'string' && waypoint.photo.trim()) return [];
    const demo = demoWaypointPhotos.find((item) =>
      item.title === waypoint.title &&
      item.lat === waypoint.coords?.lat &&
      item.lng === waypoint.coords?.lng,
    );
    return demo ? [{ id: waypoint.id, photo: demo.photo }] : [];
  });

  if (!updates.length) return;
  await db.transaction('rw', db.waypoints, async () => {
    for (const update of updates) {
      await db.waypoints.update(update.id, { photo: update.photo });
    }
  });
}

export async function addWaypoint(waypoint) {
  validateWaypoint(waypoint);
  const now = new Date().toISOString();
  return db.waypoints.add({
    note: '',
    address: '',
    status: 'planned',
    coords: null,
    checklist: [],
    ...waypoint,
    title: waypoint.title.trim(),
    createdAt: waypoint.createdAt || now,
    updatedAt: now,
  });
}

export async function updateWaypoint(id, changes) {
  if (!Number.isInteger(Number(id))) throw new TypeError('Waypoint id must be an integer.');
  const current = await db.waypoints.get(Number(id));
  if (!current) throw new Error(`Waypoint ${id} does not exist.`);
  const updated = { ...current, ...changes, updatedAt: new Date().toISOString() };
  validateWaypoint(updated);
  await db.waypoints.update(Number(id), {
    ...changes,
    ...(changes.title ? { title: changes.title.trim() } : {}),
    updatedAt: updated.updatedAt,
  });
}

export async function deleteWaypoint(id) {
  const waypointId = Number(id);
  if (!Number.isInteger(waypointId)) throw new TypeError('Waypoint id must be an integer.');
  await db.transaction('rw', db.waypoints, db.photos, async () => {
    await db.photos.where('waypointId').equals(waypointId).delete();
    await db.waypoints.delete(waypointId);
  });
}

export async function saveWaypointPhoto(waypointId, imageDataUrl) {
  const id = Number(waypointId);
  if (!Number.isInteger(id) || typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
    throw new TypeError('A waypoint id and image data URL are required.');
  }
  const waypointExists = await db.waypoints.get(id);
  if (!waypointExists) throw new Error(`Waypoint ${id} does not exist.`);
  await db.transaction('rw', db.photos, async () => {
    await db.photos.where('waypointId').equals(id).delete();
    await db.photos.add({ waypointId: id, imageDataUrl, capturedAt: new Date().toISOString() });
  });
}

export async function getWaypointPhoto(waypointId) {
  return db.photos.where('waypointId').equals(Number(waypointId)).last();
}

export async function deleteWaypointPhoto(waypointId) {
  const id = Number(waypointId);
  if (!Number.isInteger(id)) throw new TypeError('Waypoint id must be an integer.');
  await db.photos.where('waypointId').equals(id).delete();
}

export async function exportAllData() {
  const [waypoints, photos, tripChecklist, settings] = await Promise.all([
    db.waypoints.toArray(),
    db.photos.toArray(),
    db.tripChecklist.toArray(),
    db.settings.toArray(),
  ]);
  return {
    format: 'wayfarer-log',
    version: 1,
    exportedAt: new Date().toISOString(),
    waypoints,
    photos,
    tripChecklist,
    settings,
  };
}

export async function importAllData(data) {
  if (
    !data ||
    data.format !== 'wayfarer-log' ||
    data.version !== 1 ||
    !Array.isArray(data.waypoints) ||
    !Array.isArray(data.photos) ||
    !Array.isArray(data.tripChecklist) ||
    (data.settings !== undefined && !Array.isArray(data.settings))
  ) {
    throw new TypeError('This file is not a valid Wayfarer Log backup.');
  }
  data.waypoints.forEach(validateWaypoint);
  for (const photo of data.photos) {
    if (
      !Number.isInteger(Number(photo.waypointId)) ||
      typeof photo.imageDataUrl !== 'string' ||
      !photo.imageDataUrl.startsWith('data:image/')
    ) {
      throw new TypeError('Backup contains an invalid photo.');
    }
  }
  for (const item of data.tripChecklist) {
    if (!item || typeof item.text !== 'string' || typeof item.done !== 'boolean') {
      throw new TypeError('Backup contains an invalid checklist item.');
    }
  }
  const settings = data.settings || [];
  for (const setting of settings) {
    if (!setting || typeof setting.key !== 'string' || typeof setting.value !== 'string') {
      throw new TypeError('Backup contains an invalid setting.');
    }
  }

  await db.transaction('rw', db.waypoints, db.photos, db.tripChecklist, db.settings, async () => {
    await db.waypoints.clear();
    await db.photos.clear();
    await db.tripChecklist.clear();
    await db.settings.clear();

    if (data.waypoints.length) await db.waypoints.bulkAdd(data.waypoints);
    if (data.photos.length) await db.photos.bulkAdd(data.photos);
    if (data.tripChecklist.length) await db.tripChecklist.bulkAdd(data.tripChecklist);
    if (settings.length) await db.settings.bulkAdd(settings);
  });
}

export async function addTripChecklistItem(text) {
  const cleanText = text.trim();
  if (!cleanText) throw new TypeError('Checklist item text is required.');
  return db.tripChecklist.add({ text: cleanText, done: false, createdAt: new Date().toISOString() });
}
