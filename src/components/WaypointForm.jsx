import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Crosshair, Mic, Plus, Square, Trash2, X } from 'lucide-react';
import CameraCapture from './CameraCapture.jsx';
import useGeolocation, { formatAccuracy, formatCoordinates } from '../hooks/useGeolocation.js';
import useSpeechNotes from '../hooks/useSpeechNotes.js';
import { getWaypointPhoto } from '../db/travelDb.js';
import { reverseGeocode } from '../utils/reverseGeocode.js';

const blankWaypoint = {
  title: '',
  category: 'sight',
  note: '',
  address: '',
  status: 'planned',
  coords: null,
  checklist: [],
};

const categoryOptions = [
  { value: 'route', label: 'Trail' },
  { value: 'sight', label: 'Sight' },
  { value: 'food', label: 'Food' },
  { value: 'stay', label: 'Other' },
];

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function WaypointForm({ waypoint, initialCoords, onClose, onSave }) {
  const [form, setForm] = useState(() => waypoint
    ? structuredClone(waypoint)
    : { ...blankWaypoint, coords: initialCoords || null });
  const [newTask, setNewTask] = useState('');
  const [saveError, setSaveError] = useState('');
  const [addressStatus, setAddressStatus] = useState('idle');
  const [photoChange, setPhotoChange] = useState({ changed: false, dataUrl: null });
  const startingCoords = waypoint?.coords || initialCoords;
  const [manualLat, setManualLat] = useState(startingCoords?.lat?.toString() || '');
  const [manualLng, setManualLng] = useState(startingCoords?.lng?.toString() || '');
  const addressRequestId = useRef(0);
  const addressLookup = useRef(Promise.resolve(null));
  const currentAddress = useRef(waypoint?.address || '');
  const geolocation = useGeolocation();
  const speech = useSpeechNotes();
  const savedPhoto = useLiveQuery(
    () => waypoint ? getWaypointPhoto(waypoint.id) : Promise.resolve(undefined),
    [waypoint?.id],
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const patch = useCallback((changes) => {
    setForm((current) => ({ ...current, ...changes }));
  }, []);

  const setWaypointLocation = useCallback(async (coords) => {
    const requestId = addressRequestId.current + 1;
    addressRequestId.current = requestId;
    currentAddress.current = '';
    patch({ coords, address: '' });
    setAddressStatus('searching');

    addressLookup.current = reverseGeocode(coords).catch((error) => {
      console.error('Address lookup failed:', error);
      return null;
    });
    const address = await addressLookup.current;
    if (requestId !== addressRequestId.current) return;

    currentAddress.current = address || '';
    patch({ address: currentAddress.current });
    setAddressStatus(address ? 'found' : 'unavailable');
  }, [patch]);

  const coordinatesToLookUp = initialCoords || (waypoint?.coords && !waypoint.address ? waypoint.coords : null);

  useEffect(() => {
    if (!coordinatesToLookUp) return undefined;
    setWaypointLocation(coordinatesToLookUp);
    return () => {
      addressRequestId.current += 1;
    };
  }, [coordinatesToLookUp, setWaypointLocation]);

  function addTask(event) {
    event.preventDefault();
    const text = newTask.trim();
    if (!text) return;
    patch({ checklist: [...form.checklist, { id: makeId(), text, done: false }] });
    setNewTask('');
  }

  function updateTask(id, changes) {
    patch({ checklist: form.checklist.map((task) => task.id === id ? { ...task, ...changes } : task) });
  }

  async function getLocation() {
    const position = await geolocation.locate();
    if (!position) return;
    const coords = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
    };
    setManualLat(String(position.coords.latitude));
    setManualLng(String(position.coords.longitude));
    await setWaypointLocation(coords);
  }

  function applyManualLocation() {
    const position = geolocation.setManualCoordinates(manualLat, manualLng);
    if (!position) return;
    setWaypointLocation({
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: null,
    });
  }

  function toggleDictation() {
    if (speech.listening) {
      speech.stopListening();
      return;
    }
    speech.startListening((transcript) => {
      setForm((current) => ({
        ...current,
        note: current.note ? `${current.note}${/\s$/.test(current.note) ? '' : ' '}${transcript.trim()}` : transcript.trim(),
      }));
    }, 'en-GB');
  }

  async function submit(event) {
    event.preventDefault();
    setSaveError('');
    try {
      await addressLookup.current;
      await onSave({
        ...form,
        title: form.title.trim(),
        address: currentAddress.current,
      }, photoChange);
    } catch (error) {
      console.error('Waypoint could not be saved:', error);
      setSaveError('Could not save this waypoint. Please try again.');
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="waypoint-modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{waypoint ? 'YOUR COLLECTION' : 'NEW STOP'}</p>
            <h2 id="form-title">{waypoint ? 'Edit waypoint' : 'Add a waypoint'}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="field-label">Name
            <input autoFocus required maxLength={100} value={form.title} onChange={(event) => patch({ title: event.target.value })} placeholder="e.g. Old town square" />
          </label>
          <div className="field-label">
            Category
            <div className="choice-pills" role="group" aria-label="Waypoint category">
              {categoryOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={form.category === option.value ? 'selected' : ''}
                  aria-pressed={form.category === option.value}
                  onClick={() => patch({ category: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field-label">
            Field notes
            <div className="field-notes-editor">
              <textarea aria-label="Field notes" rows="3" maxLength={1000} value={form.note} onChange={(event) => patch({ note: event.target.value })} placeholder="What should you remember?" />
              <button
                className={`button ${speech.listening ? 'recording-button' : 'secondary'}`}
                type="button"
                aria-pressed={speech.listening}
                disabled={!speech.supported}
                onClick={toggleDictation}
              >
                {speech.listening ? <Square size={15} /> : <Mic size={16} />}
                {speech.listening ? 'Stop dictation' : 'Dictate Note'}
              </button>
            </div>
            {!speech.supported && <span className="voice-hint">Voice input unavailable in this browser.</span>}
            {speech.listening && speech.interimTranscript && <span className="voice-hint" aria-live="polite">Listening: {speech.interimTranscript}</span>}
            {speech.error && <span className="field-error" role="alert">{speech.error}</span>}
          </div>

          <div className="field-label">
            Location
            <div className="location-card">
              <button className="location-button" type="button" aria-busy={geolocation.loading} disabled={geolocation.loading} onClick={getLocation}>
                <Crosshair size={16} /> {geolocation.loading ? 'Searching for location…' : form.coords ? 'Refresh GPS' : 'Use my current location'}
              </button>
              {form.coords && (
                <span className="form-coordinates">{formatCoordinates(form.coords)} · {formatAccuracy(form.coords.accuracy)}</span>
              )}
              {form.address && <span className="form-address">Nearby place: {form.address}</span>}
              {addressStatus === 'searching' && <span className="voice-hint" role="status">Searching for a nearby address…</span>}
              {addressStatus === 'unavailable' && <span className="voice-hint" role="status">Address unavailable; coordinates will still be saved.</span>}
              <span className="voice-hint">Address labels use OpenStreetMap when online.</span>
              {geolocation.error && <span className="field-error" role="alert">{geolocation.error}</span>}
              <details className="manual-location">
                <summary>Enter coordinates manually</summary>
                <div className="manual-coordinate-form compact">
                  <label>Latitude<input inputMode="decimal" value={manualLat} onChange={(event) => setManualLat(event.target.value)} placeholder="e.g. 48.8584" /></label>
                  <label>Longitude<input inputMode="decimal" value={manualLng} onChange={(event) => setManualLng(event.target.value)} placeholder="e.g. 2.2945" /></label>
                  <button className="button secondary" type="button" onClick={applyManualLocation}>Use these coordinates</button>
                </div>
              </details>
            </div>
          </div>

          <div className="field-label">
            Photo
            <CameraCapture
              initialPhoto={savedPhoto?.imageDataUrl || waypoint?.photo}
              onChange={(dataUrl) => setPhotoChange({ changed: true, dataUrl })}
            />
          </div>

          <div className="field-label">
            Status
            <div className="choice-pills" role="group" aria-label="Waypoint status">
              {['planned', 'visited'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={form.status === status ? 'selected' : ''}
                  aria-pressed={form.status === status}
                  onClick={() => patch({ status })}
                >
                  {status === 'planned' ? 'Planned' : 'Visited'}
                </button>
              ))}
            </div>
          </div>

          <div className="field-label">
            Tasks
            <div className="task-entry">
              <input value={newTask} onChange={(event) => setNewTask(event.target.value)} placeholder="Add a task" />
              <button className="icon-button" type="button" aria-label="Add task" onClick={addTask}><Plus size={18} /></button>
            </div>
            {form.checklist.length > 0 && (
              <ul className="task-list">
                {form.checklist.map((task) => (
                  <li key={task.id}>
                    <button className={`task-check ${task.done ? 'checked' : ''}`} type="button" aria-label={task.done ? 'Mark as not done' : 'Mark as done'} onClick={() => updateTask(task.id, { done: !task.done })}>
                      {task.done && <Check size={13} />}
                    </button>
                    <span className={task.done ? 'task-done' : ''}>{task.text}</span>
                    <button className="icon-button small danger" type="button" aria-label="Delete task" onClick={() => patch({ checklist: form.checklist.filter((item) => item.id !== task.id) })}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {saveError && <p className="field-error" role="alert">{saveError}</p>}
          <div className="modal-actions waypoint-form-actions">
            <button className="button secondary" type="button" onClick={onClose}>Cancel</button>
            <button className="button primary" type="submit">Save waypoint</button>
          </div>
        </form>
      </section>
    </div>
  );
}
