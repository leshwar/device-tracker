import { useState, useMemo } from 'react';
import DeviceCard from './DeviceCard';
import { PackageOpen, ArrowUpDown, Layers, ChevronDown } from 'lucide-react';
import { CATEGORIES } from '../data/categories';

const SORT_OPTIONS = [
  { value: 'name-asc', label: 'Name (A → Z)' },
  { value: 'name-desc', label: 'Name (Z → A)' },
  { value: 'brand-asc', label: 'Brand (A → Z)' },
  { value: 'value-desc', label: 'Value (High → Low)' },
  { value: 'value-asc', label: 'Value (Low → High)' },
  { value: 'date-desc', label: 'Newest First' },
  { value: 'date-asc', label: 'Oldest First' },
  { value: 'condition', label: 'Condition' },
];

const GROUP_OPTIONS = [
  { value: 'none', label: 'No Grouping' },
  { value: 'category', label: 'Category' },
  { value: 'brand', label: 'Brand' },
  { value: 'owner', label: 'Owner' },
  { value: 'status', label: 'Status' },
  { value: 'condition', label: 'Condition' },
];

const CONDITION_ORDER = { Excellent: 0, Good: 1, Fair: 2, Poor: 3 };

function sortDevices(devices, sortBy) {
  const sorted = [...devices];
  const [field, dir] = sortBy.split('-');
  sorted.sort((a, b) => {
    let cmp = 0;
    switch (field) {
      case 'name':
        cmp = (a.name || '').localeCompare(b.name || '');
        break;
      case 'brand':
        cmp = (a.brand || '').localeCompare(b.brand || '') || (a.name || '').localeCompare(b.name || '');
        break;
      case 'value':
        cmp = (a.purchase_price || 0) - (b.purchase_price || 0);
        break;
      case 'date':
        cmp = (a.purchase_date || '').localeCompare(b.purchase_date || '');
        break;
      case 'condition':
        cmp = (CONDITION_ORDER[a.condition] ?? 9) - (CONDITION_ORDER[b.condition] ?? 9);
        break;
      default:
        break;
    }
    return dir === 'desc' ? -cmp : cmp;
  });
  return sorted;
}

function groupDevices(devices, groupBy) {
  if (groupBy === 'none') return null;
  const groups = {};
  for (const d of devices) {
    const key = d[groupBy] || 'Other';
    if (!groups[key]) groups[key] = [];
    groups[key].push(d);
  }
  // Sort group keys
  const sortedKeys = Object.keys(groups).sort((a, b) => {
    if (groupBy === 'condition') return (CONDITION_ORDER[a] ?? 9) - (CONDITION_ORDER[b] ?? 9);
    if (a === 'Other') return 1;
    if (b === 'Other') return -1;
    return a.localeCompare(b);
  });
  return sortedKeys.map((key) => ({ key, devices: groups[key] }));
}

export default function DeviceGrid({ devices, loading, onSelectDevice, category }) {
  const catLabel = CATEGORIES.find((c) => c.id === category)?.label || 'All Devices';
  const [sortBy, setSortBy] = useState('name-asc');
  const [groupBy, setGroupBy] = useState(category === 'all' ? 'category' : 'none');

  const sorted = useMemo(() => sortDevices(devices, sortBy), [devices, sortBy]);
  const groups = useMemo(() => groupDevices(sorted, groupBy), [sorted, groupBy]);

  if (loading) {
    return (
      <div>
        <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-3">{catLabel}</h2>
        <div className="grid grid-cols-2 @sm/main:grid-cols-2 @2xl/main:grid-cols-3 @5xl/main:grid-cols-4 gap-2.5 @2xl/main:gap-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white dark:bg-[#1a1d2e] rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700/50 animate-pulse">
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
              <div className="h-2.5 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-3" />
              <div className="h-2.5 bg-gray-100 dark:bg-gray-700/50 rounded w-full mb-1.5" />
              <div className="h-2.5 bg-gray-100 dark:bg-gray-700/50 rounded w-2/3" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const renderGrid = (items) => (
    <div className="grid grid-cols-2 @sm/main:grid-cols-2 @2xl/main:grid-cols-3 @5xl/main:grid-cols-4 gap-2.5 @2xl/main:gap-3">
      {items.map((device) => (
        <DeviceCard key={device.id} device={device} onClick={() => onSelectDevice(device)} />
      ))}
    </div>
  );

  return (
    <div>
      {/* Header row: title + sort/group controls */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">{catLabel}</h2>
          <span className="text-[11px] text-gray-400 dark:text-gray-500">{devices.length}</span>
        </div>

        {devices.length > 1 && (
          <div className="flex items-center gap-1.5">
            {/* Sort */}
            <ArrowUpDown size={11} className="text-gray-400" />
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="pl-1.5 pr-5 py-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-[11px] text-gray-700 dark:text-gray-300
                           appearance-none focus:outline-none focus:ring-1 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={10} className="absolute right-1.5 top-1.5 text-gray-400 pointer-events-none" />
            </div>

            <div className="w-px h-4 bg-gray-200 dark:bg-gray-700" />

            {/* Group */}
            <Layers size={11} className="text-gray-400" />
            <div className="relative">
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                className="pl-1.5 pr-5 py-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-[11px] text-gray-700 dark:text-gray-300
                           appearance-none focus:outline-none focus:ring-1 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
              >
                {GROUP_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={10} className="absolute right-1.5 top-1.5 text-gray-400 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {devices.length === 0 ? (
        <div className="text-center py-12 animate-fade-in">
          <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-3">
            <PackageOpen size={22} className="text-gray-400" />
          </div>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">No devices yet</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Click "Add Device" to start tracking
          </p>
        </div>
      ) : groups ? (
        /* Grouped view */
        <div className="space-y-5">
          {groups.map(({ key, devices: groupDevices }) => (
            <div key={key}>
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300">{key}</h3>
                <span className="text-[10px] text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded-full">
                  {groupDevices.length}
                </span>
              </div>
              {renderGrid(groupDevices)}
            </div>
          ))}
        </div>
      ) : (
        /* Flat view */
        renderGrid(sorted)
      )}
    </div>
  );
}
