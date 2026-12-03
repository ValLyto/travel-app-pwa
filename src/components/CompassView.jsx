import { useEffect, useState } from 'react';
import { Check, Compass, Crosshair, Navigation } from 'lucide-react';
import useCompass from '../hooks/useCompass.js';
import useGeolocation, { formatAccuracy, formatCoordinates } from '../hooks/useGeolocation.js';

export default function CompassView({ waypoints, initialWaypointId, compact = false }) {
  const [selectedId, setSelectedId] = useState(initialWaypointId ? String(initialWaypointId) : '');
  const [showDestinationPicker, setShowDestinationPicker] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const geolocation = useGeolocation();
  const target = waypoints.find((waypoint) => String(waypoint.id) === String(selectedId));
  const compass = useCompass(geolocation.coords, target?.coords);
  const gpsStatus = geolocation.position?.manual
    ? 'MANUAL FIX'
    : geolocation.coords
      ? 'GPS FIX'
      : geolocation.error
        ? 'GPS UNAVAILABLE'
        : 'GPS NEEDED';

  useEffect(() => {
    if (initialWaypointId) setSelectedId(String(initialWaypointId));
  }, [initialWaypointId]);

  function setManualLocation(event) {
    event.preventDefault();
    geolocation.setManualCoordinates(manualLat, manualLng);
  }

  return (
    <section className={`compass-view ${compact ? 'compact' : ''}`}>
      {!compact && (
        <div className="page-intro compass-page-heading">
          <div>
            <p className="eyebrow">LIVE BEARING</p>
            <h2>Compass</h2>
            <p className="muted-copy">Stay on course to your next stop.</p>
          </div>
        </div>
      )}

      <section className="active-destination-card" aria-label="Active destination">
        <div className="active-destination-copy">
          <p className="eyebrow">ACTIVE DESTINATION</p>
          <h3>{target?.title || 'Choose a destination'}</h3>
          {target?.address && <p>{target.address}</p>}
        </div>
        <span className={`gps-status ${geolocation.coords ? 'is-ready' : ''}`}>
          <span />
          {gpsStatus}
        </span>
        <button
          className="button secondary destination-change"
          type="button"
          aria-expanded={showDestinationPicker}
          onClick={() => setShowDestinationPicker((shown) => !shown)}
        >
          Change destination
        </button>
        {showDestinationPicker && (
          <label className="destination-picker">
            Destination
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">Choose a waypoint</option>
              {waypoints.map((waypoint) => (
                <option key={waypoint.id} value={waypoint.id}>
                  {waypoint.title}{waypoint.coords ? '' : ' (no coordinates)'}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      <section className="compass-feature-card" aria-label="Live compass">
        <div className="compass-feature-layout">
          <div
            className="compass-dial live-compass feature-compass-dial"
            style={{ '--heading': `${compass.relativeBearing}deg`, '--rose-rotation': `${-compass.heading}deg` }}
            aria-label={`Compass heading ${Math.round(compass.heading)} degrees`}
          >
            <div className="compass-degree-ticks" aria-hidden="true" />
            <div className="compass-rose">
              <span className="compass-north">N</span>
              <span className="compass-east">E</span>
              <span className="compass-south">S</span>
              <span className="compass-west">W</span>
            </div>
            <div className="compass-needle"><span className="needle-north" /><span className="needle-south" /></div>
            <div className="compass-center"><Compass size={18} /></div>
          </div>
          <div className="compass-heading-readout">
            <span>HEADING</span>
            <strong>{Math.round(compass.heading)}°</strong>
            <small>{compass.bearing === null ? 'No target bearing' : `Bearing ${Math.round(compass.bearing)}°`}</small>
          </div>
        </div>
      </section>

      <section className="compass-telemetry" aria-label="Compass telemetry">
        <div><span>DISTANCE</span><strong>{target?.coords ? compass.distance : '—'}</strong></div>
        <div><span>ACCURACY</span><strong>{geolocation.coords ? formatAccuracy(geolocation.coords.accuracy) : '—'}</strong></div>
        <div><span>TARGET</span><strong>{target?.title || 'Not selected'}</strong></div>
      </section>

      <div className="compass-controls">
        <button className="button primary" type="button" disabled={geolocation.loading} onClick={geolocation.startWatching}>
          <Crosshair size={16} /> {geolocation.loading ? 'Locating…' : geolocation.watching ? 'Live location active' : 'Start live location'}
        </button>
        <button className="button secondary" type="button" onClick={compass.requestHeading}>
          <Compass size={16} /> Enable device compass
        </button>
      </div>
      {geolocation.coords && <p className="geo-info">Current position: {formatCoordinates(geolocation.coords)} · {formatAccuracy(geolocation.coords.accuracy)}</p>}
      {geolocation.error && <p className="field-error" role="alert">{geolocation.error}</p>}
      {(geolocation.error || !geolocation.coords) && (
        <form className="manual-coordinate-form compass-manual-location" onSubmit={setManualLocation}>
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
  );
}
