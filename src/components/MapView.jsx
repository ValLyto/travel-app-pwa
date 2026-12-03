import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, Navigation } from 'lucide-react';
import useGeolocation, { formatAccuracy, formatCoordinates } from '../hooks/useGeolocation.js';
import { calculateBearingAndDistance } from '../hooks/useCompass.js';

const GLASGOW_CENTER = [55.8642, -4.2518];
const DEFAULT_ZOOM = 11;
const MAX_ROUTE_ZOOM = 14;

function markerIcon(number, selected = false) {
  return L.divIcon({
    className: `waypoint-marker-icon ${selected ? 'selected' : ''}`,
    html: `<span><i>${number}</i></span>`,
    iconSize: [34, 42],
    iconAnchor: [17, 40],
  });
}

function toPoint(coords) {
  return [coords.lat, coords.lng];
}

export default function MapView({ waypoints, onOpenCompass, onPickLocation, onUpdateWaypointLocation }) {
  const containerRef = useRef(null);
  const markerRefs = useRef(new Map());
  const [map, setMap] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [centerOnNextLocation, setCenterOnNextLocation] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [pickWaypointId, setPickWaypointId] = useState(null);
  const [pickError, setPickError] = useState('');
  const geolocation = useGeolocation();
  const routeWaypoints = useMemo(
    () => [...waypoints].filter((item) => item.coords).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [waypoints],
  );
  const selectedWaypoint = routeWaypoints.find((waypoint) => waypoint.id === selectedId);
  const routeDistanceKm = useMemo(() => {
    let distanceMeters = 0;
    for (let index = 1; index < routeWaypoints.length; index += 1) {
      const segment = calculateBearingAndDistance(
        routeWaypoints[index - 1].coords,
        routeWaypoints[index].coords,
      );
      if (segment) distanceMeters += segment.distanceMeters;
    }
    return distanceMeters / 1000;
  }, [routeWaypoints]);

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const leafletMap = L.map(containerRef.current, { zoomControl: true }).setView(GLASGOW_CENTER, DEFAULT_ZOOM);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(leafletMap);
    setMap(leafletMap);

    return () => {
      leafletMap.remove();
    };
  }, []);

  useEffect(() => {
    if (!map) return undefined;
    const routeLayer = L.layerGroup().addTo(map);
    const points = [];
    routeWaypoints.forEach((waypoint, index) => {
      const point = toPoint(waypoint.coords);
      points.push(point);
      const marker = L.marker(point, { icon: markerIcon(index + 1) }).addTo(routeLayer);
      markerRefs.current.set(waypoint.id, marker);
      marker.on('click', () => {
        setSelectedId(waypoint.id);
        map.panTo(point, { animate: true, duration: 0.55 });
      });
    });
    if (points.length > 1) {
      L.polyline(points, { color: '#1C342B', weight: 3, opacity: 0.75, dashArray: '7 7' }).addTo(routeLayer);
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds.pad(0.18), { maxZoom: MAX_ROUTE_ZOOM });
    } else if (points.length === 1) {
      map.setView(points[0], MAX_ROUTE_ZOOM);
    } else {
      map.setView(GLASGOW_CENTER, DEFAULT_ZOOM);
    }
    return () => {
      markerRefs.current.clear();
      routeLayer.remove();
    };
  }, [map, routeWaypoints]);

  useEffect(() => {
    routeWaypoints.forEach((waypoint, index) => {
      const marker = markerRefs.current.get(waypoint.id);
      if (marker) marker.setIcon(markerIcon(index + 1, waypoint.id === selectedId));
    });
  }, [routeWaypoints, selectedId]);

  useEffect(() => {
    if (!map || !geolocation.coords) return undefined;
    const point = [geolocation.coords.latitude, geolocation.coords.longitude];
    const marker = L.circleMarker(point, {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#D96843',
      fillOpacity: 1,
    }).addTo(map).bindTooltip('Your location');
    return () => marker.remove();
  }, [map, geolocation.coords]);

  useEffect(() => {
    if (!map || !geolocation.coords || !centerOnNextLocation) return;
    map.setView([geolocation.coords.latitude, geolocation.coords.longitude], 15, { animate: true });
    setCenterOnNextLocation(false);
  }, [centerOnNextLocation, geolocation.coords, map]);

  useEffect(() => {
    if (!map || !pickMode) return undefined;
    const container = map.getContainer();
    container.style.cursor = 'crosshair';
    const handleMapClick = async (event) => {
      const coords = { lat: event.latlng.lat, lng: event.latlng.lng, accuracy: null };
      try {
        if (pickWaypointId !== null) {
          await onUpdateWaypointLocation(pickWaypointId, coords);
        } else {
          onPickLocation(coords);
        }
        setPickMode(false);
        setPickWaypointId(null);
        setPickError('');
      } catch (error) {
        console.error('Map location could not be saved:', error);
        setPickError('Could not set the waypoint location. Please try again.');
      }
    };
    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
      container.style.cursor = '';
    };
  }, [map, onPickLocation, onUpdateWaypointLocation, pickMode, pickWaypointId]);

  function centerOnMe() {
    setCenterOnNextLocation(true);
    geolocation.startWatching();
  }

  function startPickingLocation(waypointId = null) {
    setPickError('');
    setPickWaypointId(waypointId);
    setPickMode(true);
  }

  function cancelPickingLocation() {
    setPickMode(false);
    setPickWaypointId(null);
    setPickError('');
  }

  function toggleDropPinMode() {
    if (pickMode && pickWaypointId === null) {
      cancelPickingLocation();
      return;
    }
    startPickingLocation();
  }

  function fitRoute() {
    if (!map) return;
    if (routeWaypoints.length > 1) {
      map.fitBounds(L.latLngBounds(routeWaypoints.map((waypoint) => toPoint(waypoint.coords))).pad(0.18), {
        maxZoom: MAX_ROUTE_ZOOM,
        animate: true,
        duration: 0.55,
      });
    } else if (routeWaypoints.length === 1) {
      map.setView(toPoint(routeWaypoints[0].coords), MAX_ROUTE_ZOOM, { animate: true });
    } else {
      map.setView(GLASGOW_CENTER, DEFAULT_ZOOM, { animate: true });
    }
  }

  function setManualLocation(event) {
    event.preventDefault();
    const position = geolocation.setManualCoordinates(manualLat, manualLng);
    if (position && map) {
      map.setView([position.coords.latitude, position.coords.longitude], 15, { animate: true });
    }
  }

  return (
    <section className="map-view-section">
      <div className="page-intro">
        <div><p className="eyebrow">YOUR PLACES</p><h2>Map</h2><p className="muted-copy">Waypoint locations and your route, available on the map.</p></div>
        <button className="button secondary center-map-button" type="button" disabled={geolocation.loading} onClick={centerOnMe}>
          <Crosshair size={16} /> <span>{geolocation.loading ? 'Locating…' : 'Center on Me'}</span>
        </button>
      </div>
      <div className="map-route-summary">
        <p><span>Route distance</span><strong>{routeDistanceKm.toFixed(1)} km</strong></p>
        <div className="map-actions">
          <button className="button secondary" type="button" disabled={!map} onClick={fitRoute}>Fit Route</button>
          <button
            className={`button drop-pin-button ${pickMode && pickWaypointId === null ? 'active' : ''}`}
            type="button"
            aria-pressed={pickMode && pickWaypointId === null}
            onClick={toggleDropPinMode}
          >
            <MapPin size={16} /> {pickMode && pickWaypointId === null ? 'Cancel Drop Pin' : '+ Drop Pin on Map'}
          </button>
        </div>
      </div>
      {pickMode && (
        <p className="map-pick-hint" role="status">
          {pickWaypointId === null ? 'Click the map to add a waypoint at that location.' : 'Click the map to move this waypoint.'}
        </p>
      )}
      {pickError && <p className="field-error" role="alert">{pickError}</p>}
      <div className="map-canvas-wrap">
        <div className="leaflet-map" ref={containerRef} aria-label="Interactive waypoint map" />
        {selectedWaypoint && (
          <article className="map-preview-card">
            <span className="map-preview-icon"><MapPin size={18} /></span>
            <div>
              <strong>{selectedWaypoint.title}</strong>
              <small>{[selectedWaypoint.address, formatCoordinates(selectedWaypoint.coords)].filter(Boolean).join(' · ')}</small>
            </div>
            <button
              className={`button secondary ${pickMode && pickWaypointId === selectedWaypoint.id ? 'active' : ''}`}
              type="button"
              aria-pressed={pickMode && pickWaypointId === selectedWaypoint.id}
              onClick={() => pickMode && pickWaypointId === selectedWaypoint.id
                ? cancelPickingLocation()
                : startPickingLocation(selectedWaypoint.id)}
            >
              {pickMode && pickWaypointId === selectedWaypoint.id ? 'Cancel move' : 'Move on map'}
            </button>
            <button className="button primary" type="button" onClick={() => onOpenCompass(selectedWaypoint)}>Compass</button>
          </article>
        )}
      </div>
      {geolocation.error && <p className="field-error geo-error" role="alert">{geolocation.error}</p>}
      {geolocation.coords && <p className="geo-info">Current location: {formatCoordinates(geolocation.coords)} · {formatAccuracy(geolocation.coords.accuracy)}</p>}
      {geolocation.error && (
        <form className="manual-coordinate-form compact" onSubmit={setManualLocation}>
          <label>Latitude<input inputMode="decimal" value={manualLat} onChange={(event) => setManualLat(event.target.value)} placeholder="e.g. 48.8584" /></label>
          <label>Longitude<input inputMode="decimal" value={manualLng} onChange={(event) => setManualLng(event.target.value)} placeholder="e.g. 2.2945" /></label>
          <button className="button secondary" type="submit"><Navigation size={15} /> Set map location</button>
        </form>
      )}
      <div className="map-legend"><span><i className="legend-waypoint">1</i> Waypoints</span><span><i className="legend-route" /> Route</span><span><i className="legend-current" /> Your location</span></div>
    </section>
  );
}
