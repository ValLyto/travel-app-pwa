import { useEffect, useState } from 'react';
import { Check, Crosshair, Compass, Navigation, X } from 'lucide-react';
import useCompass from '../hooks/useCompass.js';
import useGeolocation, { formatAccuracy, formatCoordinates } from '../hooks/useGeolocation.js';

export default function CompassModal({ waypoints, initialWaypointId, onClose }) {
  const [selectedId, setSelectedId] = useState(initialWaypointId || '');
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const geolocation = useGeolocation();
  const target = waypoints.find((waypoint) => String(waypoint.id) === String(selectedId));
  const compass = useCompass(geolocation.coords, target?.coords);

  useEffect(() => {
    if (initialWaypointId) setSelectedId(String(initialWaypointId));
  }, [initialWaypointId]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function setManualLocation(event) {
    event.preventDefault();
    geolocation.setManualCoordinates(manualLat, manualLng);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="compass-modal" role="dialog" aria-modal="true" aria-labelledby="compass-title">
        <div className="modal-heading">
          <div><p className="eyebrow">LIVE DIRECTION</p><h2 id="compass-title">Compass</h2></div>
          <button className="icon-button" type="button" aria-label="Close compass" onClick={onClose}><X size={19} /></button>
        </div>
        <label className="field-label">Target waypoint
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            <option value="">Choose a waypoint</option>
            {waypoints.map((waypoint) => <option key={waypoint.id} value={waypoint.id}>{waypoint.title}{waypoint.coords ? '' : ' (no coordinates)'}</option>)}
          </select>
        </label>
        <div className="compass-dashboard">
          <div className="compass-dial live-compass" style={{ '--heading': `${compass.relativeBearing}deg`, '--rose-rotation': `${-compass.heading}deg` }}>
            <div className="compass-rose">
              <span className="compass-north">N</span><span className="compass-east">E</span><span className="compass-south">S</span><span className="compass-west">W</span>
            </div>
            <div className="compass-needle"><span className="needle-north" /><span className="needle-south" /></div>
            <div className="compass-center"><Compass size={17} /></div>
          </div>
          <div className="compass-readings">
            <div><span>BEARING</span><strong>{compass.bearing === null ? '—' : `${Math.round(compass.bearing)}°`}</strong></div>
            <div><span>DISTANCE</span><strong>{target?.coords ? compass.distance : '—'}</strong></div>
            <div><span>HEADING</span><strong>{Math.round(compass.heading)}°</strong></div>
          </div>
        </div>
        {target && <p className="compass-target">{target.coords ? `Direction to ${target.title}` : `${target.title} has no saved coordinates.`}</p>}
        <div className="compass-controls">
          <button className="button primary" type="button" disabled={geolocation.loading} onClick={geolocation.startWatching}>
            <Crosshair size={16} /> {geolocation.loading ? 'Locating…' : geolocation.watching ? 'Live location active' : 'Start live location'}
          </button>
          <button className="button secondary" type="button" onClick={compass.requestHeading}><Compass size={16} /> Enable device compass</button>
        </div>
        {geolocation.coords && <p className="geo-info">Current position: {formatCoordinates(geolocation.coords)} · {formatAccuracy(geolocation.coords.accuracy)}</p>}
        {geolocation.error && <p className="field-error" role="alert">{geolocation.error}</p>}
        {(geolocation.error || !geolocation.coords) && (
          <form className="manual-coordinate-form" onSubmit={setManualLocation}>
            <label>Latitude<input inputMode="decimal" value={manualLat} onChange={(event) => setManualLat(event.target.value)} placeholder="e.g. 48.8584" /></label>
            <label>Longitude<input inputMode="decimal" value={manualLng} onChange={(event) => setManualLng(event.target.value)} placeholder="e.g. 2.2945" /></label>
            <button className="button secondary" type="submit"><Navigation size={15} /> Use manual location</button>
          </form>
        )}
        {compass.headingError && <p className="field-error" role="alert">{compass.headingError}</p>}
        <label className="heading-slider">
          <span>Manual heading <strong>{Math.round(compass.manualHeading)}°</strong></span>
          <input type="range" min="0" max="359" value={compass.manualHeading} onChange={(event) => compass.setManualHeading(Number(event.target.value))} />
        </label>
        {compass.usingDeviceHeading && <p className="sensor-status"><Check size={14} /> Device heading is active</p>}
      </section>
    </div>
  );
}
