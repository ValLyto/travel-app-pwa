import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Check, Compass, MapPin, Pencil, Trash2 } from 'lucide-react';
import { getWaypointPhoto } from '../db/travelDb.js';

const categoryLabels = { sight: 'Sight', food: 'Food', stay: 'Stay', route: 'Route' };

export default function WaypointCard({ waypoint, onEdit, onDelete, onStatusChange, onCompass }) {
  const photo = useLiveQuery(() => getWaypointPhoto(waypoint.id), [waypoint.id]);
  const completed = waypoint.checklist.filter((item) => item.done).length;

  return (
    <article className="waypoint-card">
      <div className="waypoint-photo">
        {photo?.imageDataUrl ? <img src={photo.imageDataUrl} alt={`${waypoint.title}`} /> : <MapPin size={24} />}
        <button className="photo-button" type="button" aria-label="Manage waypoint photo" title="Manage photo" onClick={() => onEdit(waypoint)}>
          <Camera size={15} />
        </button>
      </div>
      <div className="waypoint-content">
        <div className="waypoint-topline">
          <span className="category-label">{categoryLabels[waypoint.category]}</span>
          <button
            type="button"
            className={`status-toggle ${waypoint.status === 'visited' ? 'visited' : ''}`}
            aria-pressed={waypoint.status === 'visited'}
            aria-label={waypoint.status === 'visited' ? 'Mark as planned' : 'Mark visited'}
            onClick={() => onStatusChange(waypoint)}
          >
            {waypoint.status === 'visited' ? <Check size={13} /> : null}
            {waypoint.status === 'visited' ? 'Visited' : 'Mark Visited'}
          </button>
        </div>
        <h3>{waypoint.title}</h3>
        {waypoint.note && <p className="waypoint-note">{waypoint.note}</p>}
        {waypoint.address && <p className="waypoint-address">{waypoint.address}</p>}
        {waypoint.coords ? (
          <p className="coordinates">
            {waypoint.coords.lat.toFixed(5)}, {waypoint.coords.lng.toFixed(5)}
          </p>
        ) : (
          <p className="coordinates coordinates-muted">Tap Edit to set GPS</p>
        )}
        <div className="waypoint-footer">
          <span className="subtask-count">{completed}/{waypoint.checklist.length} tasks</span>
          <div className="card-actions">
            <button type="button" className="text-action" onClick={() => onCompass(waypoint)}><Compass size={15} /> Compass</button>
            <button type="button" className="text-action" onClick={() => onEdit(waypoint)}><Pencil size={14} /> Edit</button>
            <button type="button" className="text-action danger-action" onClick={() => onDelete(waypoint)}><Trash2 size={14} /> Delete</button>
          </div>
        </div>
      </div>
    </article>
  );
}
