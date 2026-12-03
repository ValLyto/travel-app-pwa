import { Check, ListChecks, MapPin, Plus, Trash2 } from 'lucide-react';
import { db, updateWaypoint } from '../db/travelDb.js';

export default function ChecklistView({ items, waypoints, subtasks, value, onChange, onAdd, error }) {
  const completedCount = items.filter((item) => item.done).length +
    subtasks.filter((item) => item.done).length;
  const totalCount = items.length + subtasks.length;
  const progress = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  async function toggleTripItem(item) {
    await db.tripChecklist.update(item.id, { done: !item.done });
  }

  async function removeTripItem(item) {
    await db.tripChecklist.delete(item.id);
  }

  async function toggleSubtask(task) {
    const waypoint = waypoints.find((item) => item.id === task.waypointId);
    if (!waypoint) return;
    await updateWaypoint(waypoint.id, {
      checklist: waypoint.checklist.map((item) =>
        item.id === task.id ? { ...item, done: !item.done } : item,
      ),
    });
  }

  return (
    <section className="checklist-view">
      <div className="page-intro">
        <div>
          <p className="eyebrow">BEFORE YOU GO</p>
          <h2>Trip Gear</h2>
          <p className="muted-copy">Trip-wide tasks and notes for each waypoint.</p>
        </div>
      </div>
      <section className="gear-summary-card" aria-label="Trip gear progress">
        <div className="gear-summary-heading">
          <div>
            <p className="eyebrow">PACKING PROGRESS</p>
            <h3>Ready for the hills?</h3>
          </div>
          <strong>{completedCount} / {totalCount}</strong>
        </div>
        <div
          className="gear-progress-track"
          role="progressbar"
          aria-label="Trip tasks completed"
          aria-valuemin="0"
          aria-valuemax={Math.max(totalCount, 1)}
          aria-valuenow={completedCount}
          aria-valuetext={`${completedCount} of ${totalCount} tasks complete`}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      </section>
      <form className="checklist-add" onSubmit={onAdd}>
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder="e.g. Check train tickets" aria-label="New trip task" />
        <button className="button primary" type="submit"><Plus size={17} /> Add item</button>
      </form>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="checklist-section">
        <h3 className="section-title"><ListChecks size={18} /> Trip tasks <span>{items.filter((item) => item.done).length}/{items.length}</span></h3>
        <div className="task-card">
          {items.map((item) => (
            <div className="checklist-row" key={item.id}>
              <button
                className={`task-check ${item.done ? 'checked' : ''}`}
                type="button"
                aria-label={item.done ? 'Mark as not done' : 'Mark as done'}
                onClick={() => toggleTripItem(item)}
              >
                {item.done && <Check size={13} />}
              </button>
              <span className={item.done ? 'task-done' : ''}>{item.text}</span>
              <button className="icon-button small danger" type="button" aria-label="Delete task" onClick={() => removeTripItem(item)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {!items.length && <p className="empty-inline">Add trip-wide tasks to keep everything in one place.</p>}
        </div>
      </div>
      <div className="checklist-section">
        <h3 className="section-title"><MapPin size={18} /> Waypoint tasks <span>{subtasks.filter((item) => item.done).length}/{subtasks.length}</span></h3>
        <div className="task-card">
          {subtasks.map((task) => (
            <div className="checklist-row" key={`${task.waypointId}-${task.id}`}>
              <button
                className={`task-check ${task.done ? 'checked' : ''}`}
                type="button"
                aria-label={task.done ? 'Mark as not done' : 'Mark as done'}
                onClick={() => toggleSubtask(task)}
              >
                {task.done && <Check size={13} />}
              </button>
              <span className={task.done ? 'task-done' : ''}>
                {task.text}
                <small className="task-parent">{task.waypointTitle}</small>
              </span>
            </div>
          ))}
          {!subtasks.length && <p className="empty-inline">Waypoint tasks from your route will appear here.</p>}
        </div>
      </div>
    </section>
  );
}
