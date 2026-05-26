import { useState, useEffect, useRef } from 'react';
import {
  LayoutGrid, Laptop, Smartphone, Tablet,
  Camera, Tv, Gamepad2, Watch, TrendingDown, GripVertical, Users,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { api } from '../api';

const iconMap = {
  LayoutGrid, Laptop, Smartphone, Tablet,
  Camera, Tv, Gamepad2, Watch,
};

const STORAGE_KEY = 'dt-category-order';

function loadCategoryOrder() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const ids = JSON.parse(saved);
      // Rebuild from saved order, adding any new categories at the end
      const known = new Set(ids);
      const ordered = ids
        .map(id => CATEGORIES.find(c => c.id === id))
        .filter(Boolean);
      for (const cat of CATEGORIES) {
        if (!known.has(cat.id)) ordered.push(cat);
      }
      return ordered;
    }
  } catch {}
  return CATEGORIES;
}

export default function Sidebar({ category, onCategoryChange, stats, isOpen, owner, onOwnerChange }) {
  const [categories, setCategories] = useState(loadCategoryOrder);
  const [owners, setOwners] = useState([]);
  const dragItem = useRef(null);
  const dragOver = useRef(null);

  useEffect(() => {
    api.getOwners().then(setOwners).catch(() => {});
  }, []);

  const getCategoryCount = (catId) => {
    if (!stats) return 0;
    if (catId === 'all') return stats.totalDevices;
    const found = stats.byCategory.find((c) => c.category === catId);
    return found ? found.count : 0;
  };

  const handleDragStart = (idx) => {
    dragItem.current = idx;
  };

  const handleDragEnter = (idx) => {
    dragOver.current = idx;
  };

  const handleDragEnd = () => {
    if (dragItem.current === null || dragOver.current === null) return;
    const copy = [...categories];
    const dragged = copy.splice(dragItem.current, 1)[0];
    copy.splice(dragOver.current, 0, dragged);
    setCategories(copy);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(copy.map(c => c.id)));
    dragItem.current = null;
    dragOver.current = null;
  };

  return (
    <aside
      className={`
        fixed lg:static inset-y-0 left-0 z-40
        w-56 bg-[var(--color-sidebar)] flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}
    >
      {/* Logo area */}
      <div className="px-4 py-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-400 to-accent-400 flex items-center justify-center shadow-lg">
            <LayoutGrid size={16} className="text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-sm">Device Tracker</p>
            <p className="text-gray-400 text-[10px]">Manage your electronics</p>
          </div>
        </div>
      </div>

      {/* Owner filter */}
      {owners.length > 0 && (
        <div className="px-2.5 pt-3 pb-1">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider px-2.5 mb-1.5">
            Owner
          </p>
          <div className="relative px-0.5">
            <Users size={12} className="absolute left-3 top-2 text-gray-500 pointer-events-none" />
            <select
              value={owner || 'all'}
              onChange={(e) => onOwnerChange(e.target.value === 'all' ? null : e.target.value)}
              className="w-full pl-7 pr-2 py-1.5 bg-[var(--color-sidebar-hover)] border border-white/5 rounded-lg text-[11px] text-gray-300
                         appearance-none focus:outline-none focus:ring-1 focus:ring-primary-500/30 cursor-pointer"
            >
              <option value="all">All Users</option>
              {owners.map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Categories */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider px-2.5 mb-2">
          Categories
        </p>
        <ul className="space-y-0.5">
          {categories.map((cat, idx) => {
            const Icon = iconMap[cat.icon] || LayoutGrid;
            const isActive = category === cat.id;
            const count = getCategoryCount(cat.id);

            return (
              <li
                key={cat.id}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragEnter={() => handleDragEnter(idx)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => e.preventDefault()}
                className="group"
              >
                <button
                  onClick={() => onCategoryChange(cat.id)}
                  className={`
                    w-full flex items-center gap-2 px-2 py-2 rounded-lg text-[13px] font-medium
                    transition-all duration-150
                    ${isActive
                      ? 'bg-[var(--color-sidebar-active)] text-white shadow-sm'
                      : 'text-gray-400 hover:bg-[var(--color-sidebar-hover)] hover:text-gray-200'
                    }
                  `}
                >
                  <GripVertical size={12} className="text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 cursor-grab active:cursor-grabbing" />
                  <Icon size={16} className={isActive ? 'text-primary-400' : ''} />
                  <span className="flex-1 text-left">{cat.label}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-primary-500/30 text-primary-300'
                          : 'bg-white/10 text-gray-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Value summary */}
      {stats && (
        <div className="px-3 py-3 border-t border-white/10">
          <div className="bg-[var(--color-sidebar-hover)] rounded-lg p-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-gray-500">Total Invested</span>
              <TrendingDown size={12} className="text-accent-400" />
            </div>
            <p className="text-white font-bold text-sm">
              ${stats.totalInvested.toLocaleString()}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
