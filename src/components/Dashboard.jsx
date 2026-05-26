import { useState, useEffect, useCallback } from 'react';
import {
  MonitorSmartphone, DollarSign, AlertTriangle, CheckCircle2,
  Brain, TrendingDown, RefreshCw, ArrowRight, ChevronDown, ChevronUp, Loader2,
} from 'lucide-react';
import { api } from '../api';

export default function Dashboard({ stats, devices, onSelectDevice }) {
  if (!stats) return null;

  const [fleet, setFleet] = useState(null);
  const [fleetLoading, setFleetLoading] = useState(false);
  const [fleetError, setFleetError] = useState(null);
  const [expandedRec, setExpandedRec] = useState(null);

  const fetchFleet = useCallback(async () => {
    if (!devices || devices.length === 0) return;
    setFleetLoading(true);
    setFleetError(null);
    try {
      const result = await api.analyzeFleetWithAI();
      setFleet(result);
    } catch (err) {
      setFleetError(err.message);
    } finally {
      setFleetLoading(false);
    }
  }, [devices]);

  // Auto-fetch on first load when devices are available
  useEffect(() => {
    if (devices && devices.length > 0 && !fleet && !fleetLoading) {
      fetchFleet();
    }
  }, [devices]);

  const toggleRec = (key) => setExpandedRec(prev => prev === key ? null : key);

  const cards = [
    {
      label: 'Total Devices',
      value: stats.totalDevices,
      icon: MonitorSmartphone,
      bg: 'bg-primary-50',
      text: 'text-primary-700',
    },
    {
      label: 'Total Invested',
      value: `$${stats.totalInvested.toLocaleString()}`,
      icon: DollarSign,
      bg: 'bg-amber-50',
      text: 'text-amber-700',
    },

    {
      label: 'Active Devices',
      value: stats.byStatus.find((s) => s.status === 'Active')?.count || 0,
      icon: AlertTriangle,
      bg: 'bg-violet-50',
      text: 'text-violet-700',
    },
  ];

  return (
    <div className="space-y-3 mb-4 @2xl/main:mb-6">
      <div className="grid grid-cols-3 gap-2 @2xl/main:gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-[#1a1d2e] rounded-xl p-2.5 @2xl/main:p-4 shadow-sm border border-gray-100 dark:border-gray-700/50"
          >
            <div className="flex items-center justify-between mb-1 @2xl/main:mb-2">
              <span className="text-[10px] @2xl/main:text-xs font-medium text-gray-500 dark:text-gray-400">
                {card.label}
              </span>
              <div className={`w-6 h-6 @2xl/main:w-7 @2xl/main:h-7 rounded-lg ${card.bg} flex items-center justify-center`}>
                <card.icon size={14} className={card.text} />
              </div>
            </div>
            <p className="text-base @2xl/main:text-xl font-bold text-gray-900 dark:text-white">{card.value}</p>
          </div>
        ))}
      </div>

      {/* AI Fleet Insights */}
      {fleetLoading && (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-xl p-3 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="flex items-center gap-2">
            <Loader2 size={14} className="text-primary-500 animate-spin" />
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">AI is analysing your fleet...</span>
          </div>
        </div>
      )}

      {fleet && (fleet.sellCandidates.length > 0 || fleet.replaceCandidates.length > 0 || fleet.expiringSupport.length > 0) ? (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-xl p-3 @2xl/main:p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="flex items-center gap-2 mb-2">
            <Brain size={14} className="text-primary-500" />
            <h3 className="text-xs font-bold text-gray-900 dark:text-white">AI Recommendations</h3>
            <button onClick={fetchFleet} disabled={fleetLoading}
              className="ml-auto flex items-center gap-1 text-[10px] font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 disabled:opacity-50">
              {fleetLoading ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
              Refresh
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {fleet.sellCandidates.length > 0 && (
                <button onClick={() => toggleRec('sell')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 hover:border-amber-400 dark:hover:border-amber-600 transition-colors cursor-pointer">
                  <TrendingDown size={12} className="text-amber-600 dark:text-amber-400" />
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    {fleet.sellCandidates.length} to sell
                  </span>
                  {expandedRec === 'sell' ? <ChevronUp size={10} className="text-amber-500" /> : <ChevronDown size={10} className="text-amber-500" />}
                </button>
              )}

              {fleet.replaceCandidates.length > 0 && (
                <button onClick={() => toggleRec('replace')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 hover:border-orange-400 dark:hover:border-orange-600 transition-colors cursor-pointer">
                  <RefreshCw size={12} className="text-orange-600 dark:text-orange-400" />
                  <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-400">
                    {fleet.replaceCandidates.length} to upgrade
                  </span>
                  {expandedRec === 'replace' ? <ChevronUp size={10} className="text-orange-500" /> : <ChevronDown size={10} className="text-orange-500" />}
                </button>
              )}

              {fleet.expiringSupport.length > 0 && (
                <button onClick={() => toggleRec('support')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 hover:border-red-400 dark:hover:border-red-600 transition-colors cursor-pointer">
                  <AlertTriangle size={12} className="text-red-600 dark:text-red-400" />
                  <span className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                    {fleet.expiringSupport.length} expiring
                  </span>
                  {expandedRec === 'support' ? <ChevronUp size={10} className="text-red-500" /> : <ChevronDown size={10} className="text-red-500" />}
                </button>
              )}
            </div>

            {/* Expanded device list */}
            {expandedRec && (
              <RecDeviceList
                type={expandedRec}
                fleet={fleet}
                onSelectDevice={onSelectDevice}
              />
            )}
          </div>
        </div>
      ) : fleet && !fleetLoading ? (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-xl p-3 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-500" />
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">All devices are in good shape — no action needed</span>
            </div>
            <button onClick={fetchFleet} disabled={fleetLoading}
              className="flex items-center gap-1 text-[10px] font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 disabled:opacity-50">
              <RefreshCw size={10} /> Refresh
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const REC_STYLES = {
  sell: { bg: 'bg-amber-50 dark:bg-amber-900/10', border: 'border-amber-200 dark:border-amber-800/50', badge: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400', hover: 'hover:bg-amber-100/60 dark:hover:bg-amber-900/20' },
  replace: { bg: 'bg-orange-50 dark:bg-orange-900/10', border: 'border-orange-200 dark:border-orange-800/50', badge: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400', hover: 'hover:bg-orange-100/60 dark:hover:bg-orange-900/20' },
  support: { bg: 'bg-red-50 dark:bg-red-900/10', border: 'border-red-200 dark:border-red-800/50', badge: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400', hover: 'hover:bg-red-100/60 dark:hover:bg-red-900/20' },
};

function RecDeviceList({ type, fleet, onSelectDevice }) {
  const items = type === 'sell' ? fleet.sellCandidates
    : type === 'replace' ? fleet.replaceCandidates
    : fleet.expiringSupport;

  const style = REC_STYLES[type];

  return (
    <div className={`rounded-lg border ${style.border} ${style.bg} p-1.5`}>
      <div className="space-y-0.5">
        {items.map((item) => (
          <button
            key={item.device.id}
            onClick={() => onSelectDevice?.(item.device)}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors ${style.hover}`}
          >
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-gray-900 dark:text-white truncate">{item.device.name}</p>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                {item.device.brand} · {item.device.category}
                {item.reason ? ` — ${item.reason}` : ''}
              </p>
            </div>
            <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${style.badge}`}>
              {item.verdict}
            </span>
            <ArrowRight size={10} className="text-gray-400 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
