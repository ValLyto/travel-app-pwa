import { useRef, useState } from 'react';
import { Download, MapPin, Upload, Wifi, WifiOff } from 'lucide-react';
import useOnlineStatus from '../hooks/useOnlineStatus.js';
import { exportAllData, importAllData } from '../db/travelDb.js';

export default function HeaderBar({ waypointCount }) {
  const online = useOnlineStatus();
  const fileRef = useRef(null);
  const [message, setMessage] = useState('');

  async function handleExport() {
    try {
      const backup = await exportAllData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `travel-app-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage('Backup downloaded');
    } catch (error) {
      console.error('Backup export failed:', error);
      setMessage('Could not export the backup');
    }
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (!window.confirm('Importing this backup replaces all current data on this device. Continue?')) return;
      const data = JSON.parse(await file.text());
      await importAllData(data);
      setMessage('Backup restored');
    } catch (error) {
      console.error('Backup import failed:', error);
      setMessage(error instanceof SyntaxError ? 'The selected file is not valid JSON' : 'Could not import the backup');
    } finally {
      event.target.value = '';
    }
  }

  return (
    <header className="header-bar">
      <div className="brand">
        <div className="brand-mark"><MapPin size={20} strokeWidth={2.2} /></div>
        <div>
          <h1>Travel <span>App</span></h1>
          <p>{waypointCount} {waypointCount === 1 ? 'waypoint' : 'waypoints'}</p>
        </div>
      </div>
      <div className="header-actions">
        <span className={`connection-badge ${online ? 'is-online' : 'is-offline'}`}>
          {online ? <Wifi size={14} /> : <WifiOff size={14} />}
          {online ? 'Online' : 'Offline'}
        </span>
        <button className="icon-button" type="button" aria-label="Export JSON" title="Export backup" onClick={handleExport}>
          <Download size={18} />
        </button>
        <button className="icon-button" type="button" aria-label="Import JSON" title="Import backup" onClick={() => fileRef.current?.click()}>
          <Upload size={18} />
        </button>
        <input ref={fileRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={handleImport} />
      </div>
      {message && <div className="toast" role="status" onAnimationEnd={() => setMessage('')}>{message}</div>}
    </header>
  );
}
