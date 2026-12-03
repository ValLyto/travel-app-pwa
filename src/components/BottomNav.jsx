import { CheckSquare, Compass, Map, MapPinned, Plus } from 'lucide-react';

const items = [
  { id: 'route', label: 'Route', Icon: MapPinned },
  { id: 'map', label: 'Map', Icon: Map },
  { id: 'add', label: 'Add', Icon: Plus, primary: true },
  { id: 'compass', label: 'Compass', Icon: Compass },
  { id: 'checklist', label: 'Trip Gear', Icon: CheckSquare },
];

export default function BottomNav({ activeScreen, onNavigate, onAdd }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {items.map(({ id, label, Icon, primary }) => (
        <button
          key={id}
          type="button"
          className={`nav-item ${activeScreen === id ? 'active' : ''} ${primary ? 'nav-add' : ''}`}
          aria-current={activeScreen === id ? 'page' : undefined}
          onClick={() => primary ? onAdd() : onNavigate(id)}
        >
          <span className="nav-icon"><Icon size={primary ? 23 : 20} strokeWidth={primary ? 2.5 : 2} /></span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
