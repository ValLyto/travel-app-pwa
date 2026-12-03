import { useCallback, useEffect, useMemo, useState } from 'react';

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees) {
  return degrees * Math.PI / 180;
}

function getLatitude(coords) {
  return coords?.latitude ?? coords?.lat;
}

function getLongitude(coords) {
  return coords?.longitude ?? coords?.lng;
}

export function calculateBearingAndDistance(from, to) {
  const fromLat = getLatitude(from);
  const fromLng = getLongitude(from);
  const toLat = getLatitude(to);
  const toLng = getLongitude(to);
  if (![fromLat, fromLng, toLat, toLng].every(Number.isFinite)) return null;

  const latitudeDelta = toRadians(toLat - fromLat);
  const longitudeDelta = toRadians(toLng - fromLng);
  const lat1 = toRadians(fromLat);
  const lat2 = toRadians(toLat);
  const haversine = Math.min(1, Math.max(0,
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(longitudeDelta / 2) ** 2,
  ));
  const distanceMeters = 2 * EARTH_RADIUS_METERS * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  const y = Math.sin(longitudeDelta) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(longitudeDelta);
  const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return { bearing, distanceMeters };
}

function distanceLabel(distanceMeters) {
  if (!Number.isFinite(distanceMeters)) return '—';
  return distanceMeters < 1000
    ? `${Math.round(distanceMeters)} m`
    : `${(distanceMeters / 1000).toFixed(2)} km`;
}

export default function useCompass(currentCoords, targetCoords) {
  const [deviceHeading, setDeviceHeading] = useState(null);
  const [manualHeading, setManualHeading] = useState(0);
  const [listening, setListening] = useState(false);
  const [headingError, setHeadingError] = useState('');
  const heading = deviceHeading ?? manualHeading;
  const measurement = useMemo(
    () => calculateBearingAndDistance(currentCoords, targetCoords),
    [currentCoords, targetCoords],
  );

  const requestHeading = useCallback(async () => {
    const OrientationEvent = window.DeviceOrientationEvent;
    if (!OrientationEvent) {
      setHeadingError('Device compass is unavailable. Use the manual heading control below.');
      return;
    }
    try {
      if (typeof OrientationEvent.requestPermission === 'function') {
        const permission = await OrientationEvent.requestPermission();
        if (permission !== 'granted') throw new Error('Motion sensor permission was not granted.');
      }
      setHeadingError('');
      setListening(true);
    } catch (error) {
      setHeadingError(`${error.message || 'Compass access was denied.'} Use the manual heading control below.`);
    }
  }, []);

  useEffect(() => {
    if (!listening) return undefined;
    const handleOrientation = (event) => {
      const value = Number.isFinite(event.webkitCompassHeading)
        ? event.webkitCompassHeading
        : Number.isFinite(event.alpha)
          ? (360 - event.alpha + 360) % 360
          : null;
      if (value !== null) setDeviceHeading(value);
    };
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => window.removeEventListener('deviceorientation', handleOrientation, true);
  }, [listening]);

  return {
    bearing: measurement?.bearing ?? null,
    distanceMeters: measurement?.distanceMeters ?? null,
    distance: distanceLabel(measurement?.distanceMeters),
    heading,
    manualHeading,
    setManualHeading,
    relativeBearing: measurement ? (measurement.bearing - heading + 360) % 360 : 0,
    headingError,
    requestHeading,
    usingDeviceHeading: deviceHeading !== null,
  };
}
