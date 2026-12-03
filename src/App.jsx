import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MapPin, Plus, Search, X } from 'lucide-react';
import HeaderBar from './components/HeaderBar.jsx';
import WaypointCard from './components/WaypointCard.jsx';
import WaypointForm from './components/WaypointForm.jsx';
import BottomNav from './components/BottomNav.jsx';
import MapView from './components/MapView.jsx';
import CompassModal from './components/CompassModal.jsx';
import CompassView from './components/CompassView.jsx';
import ChecklistView from './components/ChecklistView.jsx';
import ConfirmationDialog from './components/ConfirmationDialog.jsx';
import {
  addTripChecklistItem,
  addWaypoint,
  backfillDemoWaypointPhotos,
  db,
  deleteWaypoint,
  deleteWaypointPhoto,
  saveWaypointPhoto,
  updateWaypoint,
} from './db/travelDb.js';
import { calculateBearingAndDistance } from './hooks/useCompass.js';
import { reverseGeocode } from './utils/reverseGeocode.js';

const DEFAULT_TRIP_TITLE = 'Scottish Highlands Field Trip';
const filterOptions = [
  { id: 'all', label: 'All' },
  { id: 'planned', label: 'Planned' },
  { id: 'visited', label: 'Visited' },
  { id: 'route', label: 'Trails' },
  { id: 'sight', label: 'Sights' },
  { id: 'food', label: 'Food' },
];

export default function App() {
  const waypoints = useLiveQuery(() => db.waypoints.orderBy('createdAt').reverse().toArray(), [], []);
  const tripItems = useLiveQuery(() => db.tripChecklist.orderBy('createdAt').reverse().toArray(), [], []);
  const tripTitleSetting = useLiveQuery(() => db.settings.get('tripTitle'), [], null);
  const [screen, setScreen] = useState('route');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tripTitle, setTripTitle] = useState(DEFAULT_TRIP_TITLE);
  const [tripTitleError, setTripTitleError] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [editing, setEditing] = useState(null);
  const [initialWaypointCoords, setInitialWaypointCoords] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [compassOpen, setCompassOpen] = useState(false);
  const [compassTargetId, setCompassTargetId] = useState(null);
  const [tripTask, setTripTask] = useState('');
  const [tripError, setTripError] = useState('');
  const [actionNotice, setActionNotice] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const searchTerm = search.trim().toLocaleLowerCase();
  const visibleWaypoints = useMemo(() => waypoints.filter((waypoint) => {
    const matchesFilter = filter === 'all' ||
      (filter === 'planned' || filter === 'visited'
        ? waypoint.status === filter
        : waypoint.category === filter);
    const matchesSearch = !searchTerm ||
      `${waypoint.title} ${waypoint.note} ${waypoint.address}`.toLocaleLowerCase().includes(searchTerm);
    return matchesFilter && matchesSearch;
  }), [waypoints, filter, searchTerm]);
  const distanceByWaypointId = useMemo(() => {
    const orderedWaypoints = waypoints
      .filter((waypoint) => waypoint.coords)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const distances = {};
    orderedWaypoints.forEach((waypoint, index) => {
      if (index === 0) {
        distances[waypoint.id] = null;
        return;
      }
      distances[waypoint.id] = calculateBearingAndDistance(
        orderedWaypoints[index - 1].coords,
        waypoint.coords,
      )?.distanceMeters ?? null;
    });
    return distances;
  }, [waypoints]);
  const routeDistanceKm = useMemo(() => {
    const orderedWaypoints = waypoints
      .filter((waypoint) => waypoint.coords)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let distanceMeters = 0;
    for (let index = 1; index < orderedWaypoints.length; index += 1) {
      const segment = calculateBearingAndDistance(
        orderedWaypoints[index - 1].coords,
        orderedWaypoints[index].coords,
      );
      if (segment) distanceMeters += segment.distanceMeters;
    }
    return distanceMeters / 1000;
  }, [waypoints]);
  const visitedCount = waypoints.filter((waypoint) => waypoint.status === 'visited').length;

  useEffect(() => {
    if (tripTitleSetting?.value) setTripTitle(tripTitleSetting.value);
  }, [tripTitleSetting?.value]);

  useEffect(() => {
    backfillDemoWaypointPhotos().catch((error) => {
      console.error('Demo waypoint photos could not be updated:', error);
    });
  }, []);

  function openNewWaypoint() {
    setEditing(null);
    setInitialWaypointCoords(null);
    setFormOpen(true);
  }

  function startWaypointAtMapLocation(coords) {
    setEditing(null);
    setInitialWaypointCoords(coords);
    setFormOpen(true);
  }

  async function updateWaypointLocation(waypointId, coords) {
    await updateWaypoint(waypointId, { coords, address: '' });
    reverseGeocode(coords)
      .then(async (address) => {
        const latestWaypoint = await db.waypoints.get(waypointId);
        const locationIsCurrent = latestWaypoint?.coords?.lat === coords.lat &&
          latestWaypoint.coords.lng === coords.lng;
        if (address && locationIsCurrent) await updateWaypoint(waypointId, { address });
      })
      .catch((error) => console.error('Address lookup failed:', error));
  }

  async function saveWaypoint(form, photoChange) {
    let waypointId;
    if (editing) {
      waypointId = editing.id;
      await updateWaypoint(waypointId, form);
    } else {
      waypointId = await addWaypoint(form);
    }

    if (photoChange.changed) {
      if (photoChange.dataUrl) await saveWaypointPhoto(waypointId, photoChange.dataUrl);
      else {
        await deleteWaypointPhoto(waypointId);
        await updateWaypoint(waypointId, { photo: '' });
      }
    }

    setFormOpen(false);
    setEditing(null);
    setInitialWaypointCoords(null);
  }

  async function saveTripTitle() {
    const title = tripTitle.trim() || DEFAULT_TRIP_TITLE;
    setTripTitle(title);
    try {
      await db.settings.put({ key: 'tripTitle', value: title });
      setTripTitleError('');
    } catch (error) {
      console.error('Trip title could not be saved:', error);
      setTripTitleError('Could not save the trip title.');
    }
  }

  async function loadDemoRoute() {
    if (waypoints.length || demoLoading) return;
    const firstCreatedAt = Date.now();
    const demoWaypoints = [
      {
        title: 'Edinburgh Castle',
        photo: '/demo/edinburgh-castle.svg',
        note: 'Start with the castle esplanade and panoramic views over the Old Town.',
        category: 'sight',
        status: 'visited',
        coords: { lat: 55.9486, lng: -3.1999, accuracy: null },
        checklist: [
          { id: 'demo-edinburgh-audio', text: 'Pick up an audio guide', done: true },
          { id: 'demo-edinburgh-viewpoint', text: 'Find the best city viewpoint', done: false },
        ],
      },
      {
        title: 'Loch Lomond, Balmaha',
        photo: '/demo/loch-lomond.svg',
        note: 'A scenic lochside stop with a short walk up to the view from Conic Hill.',
        category: 'route',
        status: 'planned',
        coords: { lat: 56.0798, lng: -4.554, accuracy: null },
        checklist: [
          { id: 'demo-balmaha-parking', text: 'Check the visitor centre opening hours', done: false },
          { id: 'demo-balmaha-water', text: 'Pack water for the trail', done: false },
        ],
      },
      {
        title: 'Glencoe Visitor Centre',
        photo: '/demo/glencoe.svg',
        note: 'Learn about the glen before taking the short woodland trail nearby.',
        category: 'sight',
        status: 'planned',
        coords: { lat: 56.682, lng: -5.1027, accuracy: null },
        checklist: [
          { id: 'demo-glencoe-trail', text: 'Walk the woodland trail', done: false },
          { id: 'demo-glencoe-weather', text: 'Check the mountain weather forecast', done: false },
        ],
      },
    ];

    setDemoLoading(true);
    setDemoError('');
    try {
      await db.transaction('rw', db.waypoints, async () => {
        for (const [index, waypoint] of demoWaypoints.entries()) {
          await addWaypoint({
            ...waypoint,
            createdAt: new Date(firstCreatedAt + index * 1000).toISOString(),
          });
        }
      });
    } catch (error) {
      console.error('Demo route could not be loaded:', error);
      setDemoError('Could not load the demo route. Please try again.');
    } finally {
      setDemoLoading(false);
    }
  }

  async function changeStatus(waypoint) {
    try {
      await updateWaypoint(waypoint.id, { status: waypoint.status === 'visited' ? 'planned' : 'visited' });
      setActionNotice({ message: 'Waypoint status updated.', type: 'status' });
    } catch (error) {
      console.error('Waypoint status could not be updated:', error);
      setActionNotice({ message: 'Could not update the waypoint status.', type: 'alert' });
    }
  }

  async function removeWaypoint(waypoint) {
    setDeleteError('');
    setPendingDelete(waypoint);
  }

  async function confirmDeleteWaypoint() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteWaypoint(pendingDelete.id);
      setPendingDelete(null);
      setActionNotice({ message: 'Waypoint deleted.', type: 'status' });
    } catch (error) {
      console.error('Waypoint could not be deleted:', error);
      setDeleteError('Could not delete the waypoint. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  function openCompass(waypoint) {
    setCompassTargetId(waypoint?.id ?? null);
    setCompassOpen(true);
  }

  function openCompassScreen(waypoint) {
    setCompassOpen(false);
    setCompassTargetId(waypoint?.id ?? null);
    setScreen('compass');
  }

  function navigate(screenId) {
    if (screenId === 'compass') {
      openCompassScreen(null);
      return;
    }
    setScreen(screenId);
  }

  async function toggleWaypointTask(waypoint, taskId) {
    await updateWaypoint(waypoint.id, {
      checklist: waypoint.checklist.map((task) =>
        task.id === taskId ? { ...task, done: !task.done } : task,
      ),
    });
  }

  async function addTripTask(event) {
    event.preventDefault();
    try {
      await addTripChecklistItem(tripTask);
      setTripTask('');
      setTripError('');
    } catch (error) {
      console.error('Trip checklist item could not be added:', error);
      setTripError('Enter a task before adding it.');
    }
  }

  const allSubtasks = waypoints.flatMap((waypoint) =>
    waypoint.checklist.map((task) => ({ ...task, waypointTitle: waypoint.title, waypointId: waypoint.id })),
  );
  const activeScreen = formOpen ? 'add' : compassOpen ? 'compass' : screen;

  return (
    <div className="app-shell">
      <HeaderBar activeScreen={activeScreen} />
      <BottomNav
        activeScreen={activeScreen}
        onNavigate={navigate}
        onAdd={openNewWaypoint}
      />
      <main className="main-content">
        {actionNotice && (
          <div className={`app-notice ${actionNotice.type}`} role={actionNotice.type}>
            <span>{actionNotice.message}</span>
            <button type="button" aria-label="Dismiss message" onClick={() => setActionNotice(null)}><X size={15} /></button>
          </div>
        )}
        {screen === 'route' && (
          <section className="route-screen">
            <TripSummaryCard
              title={tripTitle}
              onTitleChange={setTripTitle}
              onTitleBlur={saveTripTitle}
              titleError={tripTitleError}
              stopCount={waypoints.length}
              visitedCount={visitedCount}
              routeDistanceKm={routeDistanceKm}
              onLoadDemo={loadDemoRoute}
              demoLoading={demoLoading}
              demoError={demoError}
            />
            <section className="page-intro">
              <div>
                <p className="eyebrow">YOUR JOURNEY</p>
                <p className="muted-copy">Collect the places you want to remember.</p>
              </div>
              <button className="button primary desktop-add" type="button" onClick={openNewWaypoint}><Plus size={17} /> New waypoint</button>
            </section>
            <section className="route-tools" aria-label="Search and filters">
              <label className="search-field">
                <Search size={18} />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search waypoints..." />
              </label>
              <div className="filter-tabs">
                {filterOptions.map((option) => {
                  const count = option.id === 'all'
                    ? waypoints.length
                    : option.id === 'planned' || option.id === 'visited'
                      ? waypoints.filter((waypoint) => waypoint.status === option.id).length
                      : waypoints.filter((waypoint) => waypoint.category === option.id).length;
                  return (
                    <button
                      key={option.id}
                      className={filter === option.id ? 'selected' : ''}
                      type="button"
                      aria-pressed={filter === option.id}
                      onClick={() => setFilter(option.id)}
                    >
                      {option.label}<span className="filter-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            {visibleWaypoints.length ? (
              <section className="waypoint-grid" aria-label="Route waypoints">
                {visibleWaypoints.map((waypoint) => (
                  <WaypointCard
                    key={waypoint.id}
                    waypoint={waypoint}
                    distanceMeters={distanceByWaypointId[waypoint.id]}
                    onEdit={(item) => { setEditing(item); setFormOpen(true); }}
                    onDelete={removeWaypoint}
                    onStatusChange={changeStatus}
                    onTaskToggle={toggleWaypointTask}
                    onCompass={openCompass}
                  />
                ))}
              </section>
            ) : (
              <section className="empty-state">
                <div className="empty-icon"><MapPin size={25} /></div>
                <h3>{waypoints.length ? 'No waypoints found' : 'Start building your route'}</h3>
                <p>{waypoints.length ? 'Try another search or filter.' : 'Add your first place. It will be available offline.'}</p>
                {!waypoints.length && <button className="button primary" type="button" onClick={openNewWaypoint}><Plus size={17} /> Add a waypoint</button>}
              </section>
            )}
          </section>
        )}

        {screen === 'map' && (
          <MapView
            waypoints={waypoints}
            onOpenCompass={openCompassScreen}
            onPickLocation={startWaypointAtMapLocation}
            onUpdateWaypointLocation={updateWaypointLocation}
          />
        )}
        {screen === 'compass' && (
          <CompassView waypoints={waypoints} initialWaypointId={compassTargetId} />
        )}
        {screen === 'checklist' && (
          <ChecklistView
            items={tripItems}
            waypoints={waypoints}
            subtasks={allSubtasks}
            value={tripTask}
            onChange={setTripTask}
            onAdd={addTripTask}
            error={tripError}
          />
        )}
      </main>
      {formOpen && (
        <WaypointForm
          waypoint={editing}
          initialCoords={initialWaypointCoords}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
            setInitialWaypointCoords(null);
          }}
          onSave={saveWaypoint}
        />
      )}
      {compassOpen && (
        <CompassModal
          waypoints={waypoints}
          initialWaypointId={compassTargetId}
          onClose={() => setCompassOpen(false)}
        />
      )}
      {pendingDelete && (
        <ConfirmationDialog
          title="Delete waypoint?"
          message={`Delete “${pendingDelete.title}” and its photo? This cannot be undone.`}
          confirmLabel={deleting ? 'Deleting…' : 'Delete waypoint'}
          onCancel={() => {
            setPendingDelete(null);
            setDeleteError('');
          }}
          onConfirm={confirmDeleteWaypoint}
          busy={deleting}
          error={deleteError}
          danger
        />
      )}
    </div>
  );
}

function TripSummaryCard({
  title,
  onTitleChange,
  onTitleBlur,
  titleError,
  stopCount,
  visitedCount,
  routeDistanceKm,
  onLoadDemo,
  demoLoading,
  demoError,
}) {
  const progress = stopCount ? Math.round((visitedCount / stopCount) * 100) : 0;
  return (
    <section className="trip-summary-card" aria-label="Trip summary">
      <div className="trip-summary-heading">
        <div>
          <p className="eyebrow">TRIP SUMMARY</p>
          <input
            className="trip-title-input"
            aria-label="Trip title"
            maxLength={100}
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            onBlur={onTitleBlur}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
        </div>
        {stopCount === 0 && (
          <button className="button primary demo-route-button" type="button" disabled={demoLoading} onClick={onLoadDemo}>
            <Plus size={16} /> {demoLoading ? 'Loading demo route…' : 'Load Demo Route'}
          </button>
        )}
      </div>
      <div className="trip-summary-stats">
        <div><span>Total stops</span><strong>{stopCount}</strong></div>
        <div><span>Visited</span><strong>{visitedCount} of {stopCount}</strong></div>
        <div><span>Route distance (straight-line)</span><strong>{routeDistanceKm.toFixed(1)} km</strong></div>
      </div>
      <div className="trip-progress-copy"><span>Visit progress</span><span>{visitedCount} of {stopCount} visited</span></div>
      <div
        className="trip-progress-track"
        role="progressbar"
        aria-label="Visited stops"
        aria-valuemin="0"
        aria-valuemax={Math.max(stopCount, 1)}
        aria-valuenow={visitedCount}
        aria-valuetext={`${visitedCount} of ${stopCount} visited`}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      {titleError && <p className="field-error" role="alert">{titleError}</p>}
      {demoError && <p className="field-error" role="alert">{demoError}</p>}
    </section>
  );
}

