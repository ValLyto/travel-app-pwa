import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Camera, Check, ChevronDown, Compass, Pencil, Trash2 } from 'lucide-react';
import { getWaypointPhoto } from '../db/travelDb.js';

const categoryLabels = { sight: 'Sight', food: 'Food', stay: 'Other', route: 'Trail' };

function formatDistance(distanceMeters) {
  if (!Number.isFinite(distanceMeters)) return '—';
  return distanceMeters < 1000
    ? `${Math.round(distanceMeters)} m`
    : `${(distanceMeters / 1000).toFixed(1)} km`;
}

export default function WaypointCard({
  waypoint,
  distanceMeters,
  onEdit,
  onDelete,
  onStatusChange,
  onTaskToggle,
  onCompass,
}) {
  const photo = useLiveQuery(() => getWaypointPhoto(waypoint.id), [waypoint.id]);
  const [tasksExpanded, setTasksExpanded] = useState(false);
  const [failedPhotoSrc, setFailedPhotoSrc] = useState('');
  const completed = waypoint.checklist.filter((item) => item.done).length;
  const photoSrc = photo?.imageDataUrl || waypoint.photo || '';
  const showPhoto = typeof photoSrc === 'string' && photoSrc.trim() && failedPhotoSrc !== photoSrc;

  return (
    <article className="waypoint-card">
      <div className="waypoint-photo">
        {showPhoto
          ? <img src={photoSrc} alt={waypoint.title} onError={() => setFailedPhotoSrc(photoSrc)} />
          : <Camera size={24} />}
        <button className="photo-button" type="button" aria-label="Manage waypoint photo" title="Manage photo" onClick={() => onEdit(waypoint)}>
          <Camera size={15} />
        </button>
      </div>
      <div className="waypoint-content">
        <div className="waypoint-topline">
          <span className="category-label">{categoryLabels[waypoint.category]}</span>
          {waypoint.coords && (
            <span className="waypoint-distance">
              <span>FROM PREVIOUS (STRAIGHT-LINE)</span>
              <strong>{formatDistance(distanceMeters)}</strong>
            </span>
          )}
        </div>
        <h3>{waypoint.title}</h3>
        {waypoint.note && <p className="waypoint-note">{waypoint.note}</p>}
        <div className="waypoint-location">
          {waypoint.coords ? (
            <p className="coordinates">
              {waypoint.coords.lat.toFixed(5)}, {waypoint.coords.lng.toFixed(5)}
            </p>
          ) : (
            <p className="coordinates coordinates-muted">Tap Edit to set GPS</p>
          )}
          {waypoint.address && <p className="waypoint-address">{waypoint.address}</p>}
        </div>
        <div className="waypoint-footer">
          <button
            type="button"
            className={`status-toggle ${waypoint.status === 'visited' ? 'visited' : 'planned'}`}
            aria-pressed={waypoint.status === 'visited'}
            aria-label={waypoint.status === 'visited' ? 'Mark as planned' : 'Mark visited'}
            onClick={() => onStatusChange(waypoint)}
          >
            {waypoint.status === 'visited' ? <Check size={13} /> : null}
            {waypoint.status === 'visited' ? 'Visited' : 'Planned'}
          </button>
          <button
            type="button"
            className="subtask-count"
            aria-expanded={tasksExpanded}
            onClick={() => setTasksExpanded((expanded) => !expanded)}
          >
            {completed}/{waypoint.checklist.length} tasks
            <ChevronDown size={13} className={tasksExpanded ? 'expanded' : ''} />
          </button>
          <div className="card-actions">
            <button type="button" className="text-action" onClick={() => onCompass(waypoint)}><Compass size={15} /> Compass</button>
            <button type="button" className="text-action" onClick={() => onEdit(waypoint)}><Pencil size={14} /> Edit</button>
            <button type="button" className="text-action danger-action" onClick={() => onDelete(waypoint)}><Trash2 size={14} /> Delete</button>
          </div>
        </div>
        {tasksExpanded && (
          <ul className="inline-waypoint-tasks">
            {waypoint.checklist.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className={`task-check ${task.done ? 'checked' : ''}`}
                  aria-label={task.done ? 'Mark task as not done' : 'Mark task as done'}
                  onClick={() => onTaskToggle(waypoint, task.id)}
                >
                  {task.done && <Check size={12} />}
                </button>
                <span className={task.done ? 'task-done' : ''}>{task.text}</span>
              </li>
            ))}
            {!waypoint.checklist.length && <li className="empty-inline">No waypoint tasks yet.</li>}
          </ul>
        )}
      </div>
    </article>
  );
}
