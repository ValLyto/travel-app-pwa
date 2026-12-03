import { useCallback, useEffect, useRef, useState } from 'react';

function getErrorMessage(error) {
  if (!error) return 'Your location could not be determined. Enter coordinates manually.';
  if (error.code === 1) return 'Location permission was denied. Enable access in your browser settings or enter coordinates manually.';
  if (error.code === 2) return 'Your current location is unavailable. Check your device settings or enter coordinates manually.';
  if (error.code === 3) return 'The location request timed out. Try again or enter coordinates manually.';
  return error.message || 'Your location could not be determined. Enter coordinates manually.';
}

export function formatCoordinates(coords, digits = 5) {
  if (!coords) return '';
  const latitude = coords.latitude ?? coords.lat;
  const longitude = coords.longitude ?? coords.lng;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return '';
  return `${latitude.toFixed(digits)}, ${longitude.toFixed(digits)}`;
}

export function formatAccuracy(accuracy) {
  return Number.isFinite(accuracy) ? `±${Math.round(accuracy)} m` : 'Manual coordinates';
}

export default function useGeolocation() {
  const watchId = useRef(null);
  const [position, setPosition] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [permissionState, setPermissionState] = useState('unknown');
  const [watching, setWatching] = useState(false);

  useEffect(() => {
    if (!navigator.permissions?.query) return undefined;
    let active = true;
    let permission;
    const handlePermissionChange = () => setPermissionState(permission.state);
    navigator.permissions.query({ name: 'geolocation' }).then((result) => {
      if (!active) return;
      permission = result;
      setPermissionState(result.state);
      result.addEventListener('change', handlePermissionChange);
    }).catch(() => {
      if (active) setPermissionState('unknown');
    });
    return () => {
      active = false;
      permission?.removeEventListener('change', handlePermissionChange);
    };
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setPermissionState('unavailable');
      setError('Geolocation is not supported by this browser. Enter coordinates manually.');
      return Promise.resolve(null);
    }

    setLoading(true);
    setError('');
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (result) => {
          setPosition(result);
          setPermissionState('granted');
          setLoading(false);
          resolve(result);
        },
        (locationError) => {
          setError(getErrorMessage(locationError));
          if (locationError.code === 1) setPermissionState('denied');
          else if (locationError.code === 2) setPermissionState('unavailable');
          setLoading(false);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
      );
    });
  }, []);

  const stopWatching = useCallback(() => {
    if (watchId.current === null) return;
    navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setWatching(false);
    setLoading(false);
  }, []);

  const startWatching = useCallback(() => {
    if (!navigator.geolocation) {
      setPermissionState('unavailable');
      setError('Geolocation is not supported by this browser. Enter coordinates manually.');
      return;
    }
    if (watchId.current !== null) return;

    setLoading(true);
    setError('');
    watchId.current = navigator.geolocation.watchPosition(
      (result) => {
        setPosition(result);
        setPermissionState('granted');
        setLoading(false);
        setError('');
      },
      (locationError) => {
        setError(getErrorMessage(locationError));
        if (locationError.code === 1) {
          setPermissionState('denied');
          stopWatching();
        } else if (locationError.code === 2) {
          setPermissionState('unavailable');
        }
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
    setWatching(true);
  }, [stopWatching]);

  const setManualCoordinates = useCallback((latitudeValue, longitudeValue) => {
    if (!String(latitudeValue).trim() || !String(longitudeValue).trim()) {
      setError('Enter a valid latitude (-90 to 90) and longitude (-180 to 180).');
      return null;
    }

    const latitude = Number(latitudeValue);
    const longitude = Number(longitudeValue);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setError('Enter a valid latitude (-90 to 90) and longitude (-180 to 180).');
      return null;
    }

    stopWatching();
    const result = {
      coords: { latitude, longitude, accuracy: null },
      timestamp: Date.now(),
      manual: true,
    };
    setPosition(result);
    setError('');
    return result;
  }, [stopWatching]);

  useEffect(() => () => {
    if (watchId.current !== null) navigator.geolocation?.clearWatch(watchId.current);
  }, []);

  return {
    position,
    coords: position?.coords || null,
    loading,
    watching,
    error,
    permissionState,
    locate,
    startWatching,
    stopWatching,
    setManualCoordinates,
    clearError: () => setError(''),
  };
}
