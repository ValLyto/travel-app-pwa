import { useEffect } from 'react';
import { X } from 'lucide-react';
import CompassView from './CompassView.jsx';

export default function CompassModal({ waypoints, initialWaypointId, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="compass-modal" role="dialog" aria-modal="true" aria-labelledby="compass-title">
        <div className="modal-heading">
          <div><p className="eyebrow">LIVE DIRECTION</p><h2 id="compass-title">Compass</h2></div>
          <button className="icon-button" type="button" aria-label="Close compass" onClick={onClose}><X size={19} /></button>
        </div>
        <CompassView waypoints={waypoints} initialWaypointId={initialWaypointId} compact />
      </section>
    </div>
  );
}
