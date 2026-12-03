import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import useOnlineStatus from '../hooks/useOnlineStatus.js';
import { exportAllData, importAllData } from '../db/travelDb.js';

const screenContent = {
  route: {
    eyebrow: '01 / ROUTE JOURNAL',
    title: 'Wayfarer Log',
    subtitle: 'A field journal for every journey.',
  },
  map: {
    eyebrow: '02 / FIELD MAP',
    title: 'Map',
    subtitle: 'Your places and route at a glance.',
  },
  add: {
    eyebrow: '03 / NEW WAYPOINT',
    title: 'Add waypoint',
    subtitle: 'Save the places worth remembering.',
  },
  compass: {
    eyebrow: '04 / BEARING',
    title: 'Compass',
    subtitle: 'Find your direction to the next stop.',
  },
  checklist: {
    eyebrow: '05 / TRIP GEAR',
    title: 'Trip Gear',
    subtitle: 'Everything to prepare before you go.',
  },
};

export default function HeaderBar({ activeScreen }) {
  const online = useOnlineStatus();
  const fileRef = useRef(null);
  const [message, setMessage] = useState('');
  const content = screenContent[activeScreen] || screenContent.route;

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
      <div className="header-copy">
        <p className="header-eyebrow">{content.eyebrow}</p>
        <h1 className="header-title">{content.title}</h1>
        <p className="header-subtitle">{content.subtitle}</p>
      </div>
      <div className="header-actions">
        <span className={`status-pill ${online ? 'is-online' : 'is-offline'}`} aria-label={`Connection status: ${online ? 'Online' : 'Offline Ready'}`}>
          <span className="status-dot" />
          {online ? 'Online' : 'Offline Ready'}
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
