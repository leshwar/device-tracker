import { useState, useEffect } from 'react';
import {
  X, Trash2, Edit3, Save, Calendar, DollarSign, User,
  ShieldCheck, ShieldAlert, Clock, Tag, ChevronDown, Loader2,
  Plus, Camera, Pencil, Brain, TrendingDown, RefreshCw, Sparkles, Lightbulb,
} from 'lucide-react';
import { STATUSES, CONDITIONS, STATUS_CLASSES, CONDITION_CLASSES } from '../data/categories';
import { api } from '../api';
import { getBrandLogoUrl } from '../utils/brandLogos';

function getSupportInfo(supportEnd) {
  if (!supportEnd) return null;
  const end = new Date(supportEnd);
  const now = new Date();
  const diffMonths = (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());

  if (diffMonths < 0) return { label: 'Expired', color: 'text-red-600', bg: 'bg-red-50 border-red-200', urgent: true };
  if (diffMonths <= 6) return { label: `${diffMonths}mo left`, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', urgent: true };
  if (diffMonths <= 12) return { label: `${diffMonths}mo left`, color: 'text-yellow-600', bg: 'bg-yellow-50 border-yellow-200', urgent: false };
  const years = Math.floor(diffMonths / 12);
  const months = diffMonths % 12;
  const timeStr = months > 0 ? `${years}y ${months}mo` : `${years}y`;
  return { label: timeStr, color: 'text-green-600', bg: 'bg-green-50 border-green-200', urgent: false };
}

export default function DeviceDetailModal({ device, onClose, onUpdate, onDelete, onRefresh }) {
  const [editing, setEditing] = useState(false);
  const [editingSpecs, setEditingSpecs] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingSpecs, setSavingSpecs] = useState(false);
  const [showLensForm, setShowLensForm] = useState(false);
  const [showLensPicker, setShowLensPicker] = useState(false);
  const [allLenses, setAllLenses] = useState([]);
  const [lenses, setLenses] = useState(device.lenses || []);
  const [editableSpecs, setEditableSpecs] = useState({ ...(device.specs || {}) });
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  const [form, setForm] = useState({
    name: device.name,
    brand: device.brand,
    model: device.model,
    category: device.category,
    purchase_date: device.purchase_date || '',
    purchase_price: device.purchase_price || '',
    condition: device.condition,
    software_support_end: device.software_support_end || '',
    security_support_end: device.security_support_end || '',
    notes: device.notes || '',
    owner: device.owner || '',
    status: device.status,
  });

  const [lensForm, setLensForm] = useState({
    name: '', brand: '', focal_length: '', aperture: '',
    mount_type: '', purchase_price: '', condition: 'Good',
  });

  const osSupport = getSupportInfo(device.software_support_end);
  const secSupport = getSupportInfo(device.security_support_end);
  // Use the most critical (security) for the banner, fallback to OS support
  const support = secSupport || osSupport;
  const hasDualSupport = device.software_support_end && device.security_support_end && device.software_support_end !== device.security_support_end;
  const statusClass = STATUS_CLASSES[device.status] || '';
  const conditionClass = CONDITION_CLASSES[device.condition] || '';

  const handleAIAnalyze = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await api.analyzeWithAI(device.id);
      setAiAnalysis(result);
    } catch (err) {
      setAiError(err.message || 'AI analysis failed');
    } finally {
      setAiLoading(false);
    }
  };

  // Auto-trigger AI analysis on mount
  useEffect(() => {
    setAiAnalysis(null);
    setAiError(null);
    handleAIAnalyze();
  }, [device.id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdate(device.id, {
        ...form,
        purchase_price: form.purchase_price ? Number(form.purchase_price) : null,
        specs: editableSpecs,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
      setEditing(false);
    }
  };

  const handleSaveSpecs = async () => {
    setSavingSpecs(true);
    try {
      await onUpdate(device.id, { specs: editableSpecs });
    } catch (err) {
      console.error(err);
    } finally {
      setSavingSpecs(false);
      setEditingSpecs(false);
    }
  };

  const updateSpec = (key, value) => {
    setEditableSpecs((prev) => ({ ...prev, [key]: value }));
  };

  const addSpec = (key) => {
    if (key && !editableSpecs[key]) {
      setEditableSpecs((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const removeSpec = (key) => {
    setEditableSpecs((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(device.id);
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddLens = async (e) => {
    e.preventDefault();
    if (!lensForm.name) return;
    try {
      const lens = await api.addLens(device.id, {
        ...lensForm,
        purchase_price: lensForm.purchase_price ? Number(lensForm.purchase_price) : null,
      });
      setLenses([...lenses, lens]);
      setLensForm({ name: '', brand: '', focal_length: '', aperture: '', mount_type: '', purchase_price: '', condition: 'Good' });
      setShowLensForm(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenLensPicker = async () => {
    setShowLensPicker(true);
    try {
      const all = await api.getAllLenses();
      // Filter out lenses already attached to this device
      const currentNames = new Set(lenses.map((l) => `${l.name}|${l.brand}`));
      setAllLenses(all.filter((l) => !currentNames.has(`${l.name}|${l.brand}`)));
    } catch (err) {
      console.error(err);
    }
  };

  const handlePickLens = async (existing) => {
    try {
      const lens = await api.addLens(device.id, {
        name: existing.name,
        brand: existing.brand,
        focal_length: existing.focal_length,
        aperture: existing.aperture,
        mount_type: existing.mount_type,
        condition: 'Good',
      });
      setLenses([...lenses, lens]);
      setAllLenses((prev) => prev.filter((l) => l.name !== existing.name || l.brand !== existing.brand));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteLens = async (lensId) => {
    try {
      await api.deleteLens(device.id, lensId);
      setLenses(lenses.filter((l) => l.id !== lensId));
    } catch (err) {
      console.error(err);
    }
  };

  const updateForm = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="min-h-full flex flex-col bg-white dark:bg-[#1a1d2e] border-l border-gray-200 dark:border-gray-700/50 shadow-xl animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700/50 sticky top-0 bg-white dark:bg-[#1a1d2e] z-10">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white line-clamp-1">
              {editing ? 'Edit Device' : device.name}
            </h2>
            {!editing && (
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${statusClass}`}>
                {device.status}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title="Edit"
              >
                <Edit3 size={16} className="text-gray-500" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X size={18} className="text-gray-500 dark:text-gray-400" />
            </button>
          </div>
        </div>

        <div className="flex-1">
          {editing ? (
            /* ── Edit Mode ── */
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Device Name</label>
                <input type="text" value={form.name} onChange={(e) => updateForm('name', e.target.value)}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Brand</label>
                  <input type="text" value={form.brand} onChange={(e) => updateForm('brand', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Model</label>
                  <input type="text" value={form.model} onChange={(e) => updateForm('model', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Status</label>
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map((s) => (
                    <button key={s} type="button" onClick={() => updateForm('status', s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors
                        ${form.status === s
                          ? 'bg-primary-50 dark:bg-primary-900/30 border-primary-300 dark:border-primary-600 text-primary-700 dark:text-primary-300'
                          : 'bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-600'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Condition</label>
                  <div className="relative">
                    <select value={form.condition} onChange={(e) => updateForm('condition', e.target.value)}
                      className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500">
                      {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">OS/Software Support Until</label>
                  <input type="month" value={form.software_support_end} onChange={(e) => updateForm('software_support_end', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Security Updates Until</label>
                  <input type="month" value={form.security_support_end} onChange={(e) => updateForm('security_support_end', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Purchase Price ($)</label>
                <input type="number" min="0" step="0.01" value={form.purchase_price} onChange={(e) => updateForm('purchase_price', e.target.value)}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Owner</label>
                  <input type="text" value={form.owner} onChange={(e) => updateForm('owner', e.target.value)}
                    placeholder="Who owns this?"
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Notes</label>
                  <input type="text" value={form.notes} onChange={(e) => updateForm('notes', e.target.value)}
                    placeholder="Any notes..."
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setEditing(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  Cancel
                </button>
                <button onClick={handleSave} disabled={saving}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-primary-600 to-primary-700 text-white
                             hover:from-primary-700 hover:to-primary-800 disabled:opacity-50 transition-all shadow-md shadow-primary-200 dark:shadow-primary-900/30
                             flex items-center justify-center gap-2">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Save Changes
                </button>
              </div>
            </div>
          ) : (
            /* ── View Mode ── */
            <div className="p-6 space-y-5">
              {/* Device header with brand logo */}
              <div className="flex items-start gap-4">
                {(() => {
                  const logoUrl = getBrandLogoUrl(device.brand);
                  if (logoUrl) {
                    return (
                      <div className="w-20 h-20 rounded-xl bg-white dark:bg-gray-200 flex items-center justify-center shadow-md shrink-0 p-3">
                        <img src={logoUrl} alt={device.brand} className="w-full h-full object-contain" />
                      </div>
                    );
                  }
                  return null;
                })()}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                    <Tag size={14} />
                    <span>{device.brand} · {device.model || device.category}</span>
                  </div>
                </div>
              </div>

              {/* Support status banner */}
              {(osSupport || secSupport) && (
                <div className="space-y-1.5">
                  {hasDualSupport ? (
                    <>
                      <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border ${osSupport?.bg || 'bg-gray-50 border-gray-200'}`}>
                        <ShieldCheck size={14} className={osSupport?.color || 'text-gray-500'} />
                        <span className={`text-xs font-semibold ${osSupport?.color || 'text-gray-500'}`}>OS Updates: {osSupport?.label}</span>
                        <span className="text-[10px] text-gray-500 ml-auto">Until {device.software_support_end}</span>
                      </div>
                      <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border ${secSupport?.bg || 'bg-gray-50 border-gray-200'}`}>
                        <ShieldAlert size={14} className={secSupport?.color || 'text-gray-500'} />
                        <span className={`text-xs font-semibold ${secSupport?.color || 'text-gray-500'}`}>Security Updates: {secSupport?.label}</span>
                        <span className="text-[10px] text-gray-500 ml-auto">Until {device.security_support_end}</span>
                      </div>
                    </>
                  ) : (
                    <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border ${support?.bg || 'bg-gray-50 border-gray-200'}`}>
                      <ShieldCheck size={14} className={support?.color || 'text-gray-500'} />
                      <span className={`text-xs font-semibold ${support?.color || 'text-gray-500'}`}>Support: {support?.label}</span>
                      <span className="text-[10px] text-gray-500 ml-auto">Until {device.software_support_end}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Key metrics */}
              <div className="grid grid-cols-2 gap-3">
                {device.purchase_date && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1">
                      <Calendar size={12} /> Purchased
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {new Date(device.purchase_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                )}
                {device.purchase_price && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1">
                      <DollarSign size={12} /> Paid
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">${device.purchase_price.toLocaleString()}</p>
                  </div>
                )}

                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                  <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1">
                    <Clock size={12} /> Condition
                  </div>
                  <p className={`text-sm font-semibold ${conditionClass}`}>{device.condition}</p>
                </div>
                {device.owner && (
                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1">
                      <User size={12} /> Owner
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{device.owner}</p>
                  </div>
                )}
              </div>

              {/* AI Insights */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Brain size={14} className="text-primary-500" />
                    <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">AI Insights</h3>
                  </div>
                  <button
                    onClick={handleAIAnalyze}
                    disabled={aiLoading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                               bg-gradient-to-r from-violet-500 to-purple-600 text-white
                               hover:from-violet-600 hover:to-purple-700 disabled:opacity-50
                               transition-all shadow-sm"
                  >
                    {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <Brain size={12} />}
                    {aiLoading ? 'Analyzing...' : aiAnalysis ? 'Re-analyze' : 'Analyze'}
                  </button>
                </div>

                {aiLoading && !aiAnalysis && (
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-4 animate-pulse space-y-3">
                    <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
                    <div className="h-3 w-full bg-gray-200 dark:bg-gray-700 rounded" />
                    <div className="h-3 w-3/4 bg-gray-200 dark:bg-gray-700 rounded" />
                  </div>
                )}

                {aiError && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 text-xs text-red-700 dark:text-red-400">
                    {aiError}. Make sure Ollama is running locally.
                  </div>
                )}

                {aiAnalysis && (
                  <div className="space-y-3 animate-slide-in">
                    {/* Verdict */}
                    <div className={`rounded-xl p-4 border ${
                      aiAnalysis.verdict?.includes('KEEP') ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' :
                      aiAnalysis.verdict?.includes('SELL SOON') || aiAnalysis.verdict?.includes('PLAN') ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800' :
                      aiAnalysis.verdict?.includes('SELL NOW') || aiAnalysis.verdict?.includes('REPLACE') ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' :
                      'bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-800'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles size={14} className={
                          aiAnalysis.verdict?.includes('KEEP') ? 'text-emerald-600' :
                          aiAnalysis.verdict?.includes('SELL') || aiAnalysis.verdict?.includes('REPLACE') ? 'text-red-600' :
                          'text-amber-600'
                        } />
                        <span className={`text-sm font-bold ${
                          aiAnalysis.verdict?.includes('KEEP') ? 'text-emerald-700 dark:text-emerald-400' :
                          aiAnalysis.verdict?.includes('SELL SOON') || aiAnalysis.verdict?.includes('PLAN') ? 'text-amber-700 dark:text-amber-400' :
                          aiAnalysis.verdict?.includes('SELL NOW') || aiAnalysis.verdict?.includes('REPLACE') ? 'text-red-700 dark:text-red-400' :
                          'text-violet-700 dark:text-violet-400'
                        }`}>
                          {aiAnalysis.verdict}
                        </span>
                      </div>
                      {aiAnalysis.reasoning && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{aiAnalysis.reasoning}</p>
                      )}
                    </div>

                    {/* AI predictions grid */}
                    <div className="grid grid-cols-2 gap-2">
                      {aiAnalysis.bestSellTime && aiAnalysis.bestSellTime !== 'N/A' && (
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-2.5">
                          <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">
                            <DollarSign size={10} /> Best Sell Time
                          </div>
                          <p className="text-xs font-semibold text-gray-900 dark:text-white">{aiAnalysis.bestSellTime}</p>
                        </div>
                      )}
                      {aiAnalysis.refreshDate && aiAnalysis.refreshDate !== 'N/A' && (
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-2.5">
                          <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">
                            <RefreshCw size={10} /> AI Refresh Date
                          </div>
                          <p className="text-xs font-semibold text-gray-900 dark:text-white">{aiAnalysis.refreshDate}</p>
                        </div>
                      )}
                      {aiAnalysis.estimatedValue6mo && (
                        <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-2.5">
                          <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400 mb-0.5">
                            <TrendingDown size={10} /> AI Est. 6mo Value
                          </div>
                          <p className="text-xs font-semibold text-gray-900 dark:text-white">${aiAnalysis.estimatedValue6mo.toLocaleString()}</p>
                        </div>
                      )}
                    </div>

                    {/* Tip */}
                    {aiAnalysis.tip && (
                      <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800">
                        <Lightbulb size={14} className="text-violet-500 shrink-0 mt-0.5" />
                        <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">{aiAnalysis.tip}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Specs */}
              {editableSpecs && Object.keys(editableSpecs).length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Specifications</h3>
                    <button
                      onClick={() => setEditingSpecs(!editingSpecs)}
                      className="flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 font-semibold hover:text-primary-700 dark:hover:text-primary-300"
                    >
                      {editingSpecs ? (
                        <>
                          <X size={12} /> Cancel
                        </>
                      ) : (
                        <>
                          <Pencil size={12} /> Edit Specs
                        </>
                      )}
                    </button>
                  </div>

                  {editingSpecs ? (
                    <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-3">
                      {Object.entries(editableSpecs).map(([key, val]) => (
                        <div key={key} className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase w-24 shrink-0">{key}</span>
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => updateSpec(key, e.target.value)}
                            className="flex-1 px-2.5 py-1.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          />
                          <button
                            onClick={() => removeSpec(key)}
                            className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/30 text-gray-400 hover:text-red-500 transition-colors"
                            title="Remove spec"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}

                      {/* Add new spec */}
                      <div className="flex items-center gap-2 pt-2 border-t border-gray-200 dark:border-gray-600">
                        <input
                          type="text"
                          id="new-spec-key"
                          placeholder="New field name..."
                          className="flex-1 px-2.5 py-1.5 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && e.target.value.trim()) {
                              addSpec(e.target.value.trim());
                              e.target.value = '';
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const input = document.getElementById('new-spec-key');
                            if (input?.value.trim()) {
                              addSpec(input.value.trim());
                              input.value = '';
                            }
                          }}
                          className="p-1.5 rounded-lg bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors"
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          onClick={handleSaveSpecs}
                          disabled={savingSpecs}
                          className="flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white rounded-lg text-xs font-semibold hover:bg-primary-700 disabled:opacity-50 transition-colors"
                        >
                          {savingSpecs ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                          Save Specs
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 space-y-2">
                      {Object.entries(editableSpecs).map(([key, val]) => (
                        <div key={key} className="flex items-start gap-3">
                          <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase w-28 shrink-0 pt-0.5">{key}</span>
                          <span className="text-sm text-gray-700 dark:text-gray-200">{val}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Lenses section for cameras */}
              {device.category === 'Cameras' && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Lenses ({lenses.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <button onClick={handleOpenLensPicker}
                        className="flex items-center gap-1 text-xs text-primary-600 font-semibold hover:text-primary-700">
                        <Plus size={14} /> Pick Existing
                      </button>
                      <button onClick={() => { setShowLensForm(!showLensForm); setShowLensPicker(false); }}
                        className="flex items-center gap-1 text-xs text-primary-600 font-semibold hover:text-primary-700">
                        <Plus size={14} /> New Lens
                      </button>
                    </div>
                  </div>

                  {/* Existing lens picker */}
                  {showLensPicker && (
                    <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 mb-3 space-y-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Select from existing lenses</span>
                        <button onClick={() => setShowLensPicker(false)}
                          className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-400 hover:text-gray-600 transition-colors">
                          <X size={14} />
                        </button>
                      </div>
                      {allLenses.length > 0 ? (
                        allLenses.map((lens, i) => (
                          <button
                            key={`${lens.name}-${lens.brand}-${i}`}
                            onClick={() => handlePickLens(lens)}
                            className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-white dark:hover:bg-gray-700 border border-transparent hover:border-gray-200 dark:hover:border-gray-600 transition-colors text-left"
                          >
                            <Camera size={14} className="text-gray-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{lens.name}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {[lens.brand, lens.focal_length, lens.aperture].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                          </button>
                        ))
                      ) : (
                        <p className="text-xs text-gray-400 text-center py-2">No other lenses found</p>
                      )}
                    </div>
                  )}

                  {showLensForm && (
                    <form onSubmit={handleAddLens} className="bg-gray-50 rounded-xl p-4 mb-3 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" placeholder="Lens name *" value={lensForm.name}
                          onChange={(e) => setLensForm({ ...lensForm, name: e.target.value })}
                          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20" required />
                        <input type="text" placeholder="Brand" value={lensForm.brand}
                          onChange={(e) => setLensForm({ ...lensForm, brand: e.target.value })}
                          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                        <input type="text" placeholder="Focal length (e.g. 24-70mm)" value={lensForm.focal_length}
                          onChange={(e) => setLensForm({ ...lensForm, focal_length: e.target.value })}
                          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                        <input type="text" placeholder="Aperture (e.g. f/2.8)" value={lensForm.aperture}
                          onChange={(e) => setLensForm({ ...lensForm, aperture: e.target.value })}
                          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors">
                          Add Lens
                        </button>
                        <button type="button" onClick={() => setShowLensForm(false)}
                          className="px-4 py-2 text-gray-500 hover:text-gray-700 text-sm font-medium">
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {lenses.length > 0 ? (
                    <div className="space-y-2">
                      {lenses.map((lens) => (
                        <div key={lens.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-800/50 rounded-xl p-3">
                          <div className="flex items-center gap-3">
                            <Camera size={16} className="text-gray-400" />
                            <div>
                              <p className="text-sm font-semibold text-gray-900 dark:text-white">{lens.name}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {[lens.brand, lens.focal_length, lens.aperture].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                          </div>
                          <button onClick={() => handleDeleteLens(lens.id)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : !showLensForm && (
                    <p className="text-sm text-gray-400 text-center py-4">No lenses added yet</p>
                  )}
                </div>
              )}

              {/* Notes */}
              {device.notes && (
                <div>
                  <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Notes</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4">{device.notes}</p>
                </div>
              )}

              {/* Delete section */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-700/50">
                {confirmDelete ? (
                  <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
                    <p className="text-sm text-red-700 dark:text-red-400 flex-1">
                      Are you sure? This will permanently delete this device.
                    </p>
                    <button onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-800">
                      Cancel
                    </button>
                    <button onClick={handleDelete} disabled={deleting}
                      className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700
                                 disabled:opacity-50 flex items-center gap-1">
                      {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      Delete
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-2 text-sm text-gray-400 hover:text-red-500 font-medium transition-colors">
                    <Trash2 size={14} /> Delete this device
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
    </div>
  );
}
