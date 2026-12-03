import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import useOnlineStatus from '../hooks/useOnlineStatus.js';
import { exportAllData, importAllData } from '../db/travelDb.js';
import ConfirmationDialog from './ConfirmationDialog.jsx';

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
  const [notice, setNotice] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [importing, setImporting] = useState(false);
  const content = screenContent[activeScreen] || screenContent.route;

  function showNotice(message, type = 'status') {
    setNotice({ message, type });
  }

  async function handleExport() {
    try {
      const backup = await exportAllData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `wayfarer-log-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      showNotice('Backup downloaded');
    } catch (error) {
      console.error('Backup export failed:', error);
      showNotice('Could not export the backup', 'alert');
    }
  }

  function handleImportSelection(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) setPendingImport(file);
  }

  async function confirmImport() {
    if (!pendingImport) return;
    setImporting(true);
    try {
      const data = JSON.parse(await pendingImport.text());
      await importAllData(data);
      showNotice('Backup restored');
    } catch (error) {
      console.error('Backup import failed:', error);
      showNotice(error instanceof SyntaxError ? 'The selected file is not valid JSON' : 'Could not import the backup', 'alert');
    } finally {
      setImporting(false);
      setPendingImport(null);
    }
  }

  return (
    <>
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
          <input ref={fileRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={handleImportSelection} />
        </div>
        {notice && <div className={`toast ${notice.type === 'alert' ? 'toast-error' : ''}`} role={notice.type} onAnimationEnd={() => setNotice(null)}>{notice.message}</div>}
      </header>
      {pendingImport && (
        <ConfirmationDialog
          title="Replace this device’s data?"
          message="Importing this backup replaces all current data on this device. Continue?"
          confirmLabel={importing ? 'Restoring…' : 'Import backup'}
          onCancel={() => setPendingImport(null)}
          onConfirm={confirmImport}
          busy={importing}
        />
      )}
    </>
  );
}
