import { useState } from 'react';
import { X, Search, Loader2, ChevronDown, Globe, Database } from 'lucide-react';
import { CATEGORIES, STATUSES, CONDITIONS } from '../data/categories';
import { api } from '../api';
import { getBrandLogoUrl } from '../utils/brandLogos';

const categoriesForForm = CATEGORIES.filter((c) => c.id !== 'all');

/** Common RAM options for laptops */
const RAM_OPTIONS = {
  Laptops: ['8 GB', '16 GB', '18 GB', '24 GB', '32 GB', '36 GB', '48 GB', '64 GB', '96 GB', '128 GB'],
};

/** Common storage options per category */
const STORAGE_OPTIONS = {
  Laptops: ['256 GB SSD', '512 GB SSD', '1 TB SSD', '2 TB SSD', '4 TB SSD', '8 TB SSD'],
  Mobiles: ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB'],
};

export default function AddDeviceModal({ onClose, onSubmit, defaultCategory }) {
  const [step, setStep] = useState(1); // 1 = search, 2 = form
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState(defaultCategory || '');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    brand: '',
    model: '',
    category: defaultCategory || 'Laptops',
    purchase_date: '',
    purchase_price: '',
    current_value: '',
    condition: 'Good',
    software_support_end: '',
    security_support_end: '',
    specs: {},
    notes: '',
    owner: '',
    status: 'Active',
    selectedRam: '',
    selectedStorage: '',
  });

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const data = await api.lookupDevice(searchQuery, searchCategory);
      setSearchResults(data.results || []);
    } catch (err) {
      console.error('Lookup failed:', err);
    } finally {
      setSearching(false);
    }
  };

  /**
   * Try to match a spec value like "24 GB Unified Memory" or "512 GB SSD" to a dropdown option.
   * Returns the matching option, or the raw value if no match.
   */
  const matchToOption = (value, options) => {
    if (!value || !options) return value || '';
    // Exact match
    if (options.includes(value)) return value;
    // Try matching just the number + unit (e.g. "24 GB" from "24 GB Unified Memory")
    const numMatch = value.match(/^(\d+\s*(?:GB|TB))/i);
    if (numMatch) {
      const prefix = numMatch[1].replace(/\s+/g, ' ').trim();
      const match = options.find((opt) => opt.startsWith(prefix));
      if (match) return match;
      // Try just the number+unit as-is
      if (options.includes(prefix)) return prefix;
    }
    return value;
  };

  const handleSelectResult = (result) => {
    const specs = { ...(result.specs || {}) };
    const cat = result.category || form.category;
    const selectedRam = cat === 'Laptops' ? matchToOption(specs.ram || '', RAM_OPTIONS.Laptops) : '';
    const selectedStorage = STORAGE_OPTIONS[cat] ? matchToOption(specs.storage || '', STORAGE_OPTIONS[cat]) : '';
    setForm({
      ...form,
      name: result.name,
      brand: result.brand || '',
      model: result.model || '',
      category: result.category || form.category,
      software_support_end: result.software_support_end || '',
      security_support_end: result.security_support_end || '',
      current_value: '',
      specs,
      selectedRam,
      selectedStorage,
    });
    setStep(2);
  };

  const handleSkipToForm = () => {
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.category) return;
    setSubmitting(true);
    try {
      const finalSpecs = { ...form.specs };
      if (form.selectedRam) finalSpecs.ram = form.selectedRam;
      if (form.selectedStorage) finalSpecs.storage = form.selectedStorage;
      const { selectedRam, selectedStorage, ...rest } = form;
      await onSubmit({
        ...rest,
        specs: finalSpecs,
        purchase_price: rest.purchase_price ? Number(rest.purchase_price) : null,
        current_value: null,
      });
    } catch (err) {
      console.error('Failed to add device:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 modal-backdrop animate-fade-in">
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700/50">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            {step === 1 ? 'Find Your Device' : 'Add Device'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X size={18} className="text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-130px)]">
          {step === 1 ? (
            /* ── Step 1: Search ── */
            <div className="p-6">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Search online for your device — we'll pull specs, images, support dates, and estimated values from the web.
              </p>

              {/* Category selector */}
              <div className="mb-3">
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Category</label>
                <div className="relative">
                  <select
                    value={searchCategory}
                    onChange={(e) => setSearchCategory(e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  >
                    <option value="">Any category</option>
                    {categoriesForForm.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                </div>
              </div>

              {/* Search input */}
              <div className="flex gap-2 mb-4">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3 top-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="e.g. MacBook Pro 14 inch, iPhone 16 Pro..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    autoFocus
                  />
                </div>
                <button
                  onClick={handleSearch}
                  disabled={searching || !searchQuery.trim()}
                  className="px-4 py-2.5 bg-primary-600 text-white rounded-xl text-sm font-semibold
                             hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed
                             transition-colors flex items-center gap-2"
                >
                  {searching ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
                  Search
                </button>
              </div>

              {/* Results */}
              {searchResults.length > 0 && (
                <div className="space-y-2 mb-4">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    {searchResults.length} Match{searchResults.length !== 1 ? 'es' : ''} Found
                  </p>
                  {searchResults.map((result, i) => (
                    <button
                      key={i}
                      onClick={() => handleSelectResult(result)}
                      className="w-full text-left p-3 bg-gray-50 dark:bg-gray-700/50 hover:bg-primary-50 dark:hover:bg-primary-900/30 border border-gray-200 dark:border-gray-600
                                 hover:border-primary-300 dark:hover:border-primary-500 rounded-xl transition-colors flex items-center gap-3"
                    >
                      {(() => {
                        const logoUrl = getBrandLogoUrl(result.brand);
                        if (logoUrl) {
                          return (
                            <div className="w-12 h-12 rounded-lg bg-white dark:bg-gray-200 flex items-center justify-center shrink-0 p-2">
                              <img src={logoUrl} alt={result.brand} className="w-full h-full object-contain" />
                            </div>
                          );
                        }
                        return (
                          <div className="w-12 h-12 rounded-lg bg-gray-200 dark:bg-gray-600 flex items-center justify-center shrink-0">
                            <Search size={16} className="text-gray-400" />
                          </div>
                        );
                      })()}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{result.name}</p>
                          {result.source === 'wikipedia' && (
                            <span className="flex items-center gap-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-1.5 py-0.5 rounded-full shrink-0">
                              <Globe size={10} /> Web
                            </span>
                          )}
                          {(result.source === 'curated' || result.source === 'enriched') && (
                            <span className="flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-full shrink-0">
                              <Database size={10} /> Verified
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {result.brand} · {result.category}
                          {result.software_support_end && ` · Support until ${result.software_support_end}`}
                        </p>
                        {result.estimatedValue && (
                          <p className="text-xs text-emerald-600 font-medium mt-1">
                            Est. value: ${result.estimatedValue.min} – ${result.estimatedValue.max}
                          </p>
                        )}
                        {result.description && !result.estimatedValue && (
                          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 line-clamp-1">{result.description}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.length === 0 && searchQuery && !searching && (
                <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">
                  No matches found. You can still add the device manually.
                </p>
              )}

              <button
                onClick={handleSkipToForm}
                className="w-full py-2.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 font-medium transition-colors"
              >
                Skip — Enter details manually →
              </button>
            </div>
          ) : (
            /* ── Step 2: Form ── */
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Device Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                             focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  placeholder="e.g. MacBook Pro 14-inch"
                />
              </div>

              {/* Brand + Model row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Brand</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => updateForm('brand', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    placeholder="e.g. Apple"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Model</label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => updateForm('model', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    placeholder="e.g. M4 Pro"
                  />
                </div>
              </div>

              {/* Category + Condition */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Category *</label>
                  <div className="relative">
                    <select
                      required
                      value={form.category}
                      onChange={(e) => updateForm('category', e.target.value)}
                      className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                                 appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    >
                      {categoriesForForm.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Condition</label>
                  <div className="relative">
                    <select
                      value={form.condition}
                      onChange={(e) => updateForm('condition', e.target.value)}
                      className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                                 appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    >
                      {CONDITIONS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* RAM + Storage configuration */}
              {form.category === 'Laptops' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">RAM</label>
                    <div className="relative">
                      <select
                        value={form.selectedRam}
                        onChange={(e) => updateForm('selectedRam', e.target.value)}
                        className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                                   appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      >
                        <option value="">Select RAM</option>
                        {RAM_OPTIONS.Laptops.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Storage</label>
                    <div className="relative">
                      <select
                        value={form.selectedStorage}
                        onChange={(e) => updateForm('selectedStorage', e.target.value)}
                        className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                                   appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      >
                        <option value="">Select Storage</option>
                        {STORAGE_OPTIONS.Laptops.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                    </div>
                  </div>
                </div>
              )}

              {form.category === 'Mobiles' && (
                <div className="grid grid-cols-2 gap-3">
                  {form.specs?.ram && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">RAM</label>
                      <div className="px-3 py-2.5 bg-gray-100 dark:bg-gray-700/70 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-700 dark:text-gray-300">
                        {form.specs.ram}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Storage</label>
                    <div className="relative">
                      <select
                        value={form.selectedStorage}
                        onChange={(e) => updateForm('selectedStorage', e.target.value)}
                        className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                                   appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      >
                        <option value="">Select Storage</option>
                        {STORAGE_OPTIONS.Mobiles.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                      <ChevronDown size={16} className="absolute right-3 top-3 text-gray-400 pointer-events-none" />
                    </div>
                  </div>
                </div>
              )}

              {/* Status */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Status</label>
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => updateForm('status', s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors
                        ${form.status === s
                          ? 'bg-primary-50 dark:bg-primary-900/30 border-primary-300 dark:border-primary-600 text-primary-700 dark:text-primary-300'
                          : 'bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-600'
                        }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Purchase date + price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Purchase Date</label>
                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) => updateForm('purchase_date', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Purchase Price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.purchase_price}
                    onChange={(e) => updateForm('purchase_price', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Support end dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">OS Support Until</label>
                  <input
                    type="month"
                    value={form.software_support_end}
                    onChange={(e) => updateForm('software_support_end', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Security Updates Until</label>
                  <input
                    type="month"
                    value={form.security_support_end}
                    onChange={(e) => updateForm('security_support_end', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
              </div>

              {/* Specs (read-only if auto-filled) */}
              {Object.keys(form.specs).length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">
                    Auto-filled Specs
                  </label>
                  <div className="bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl p-3 space-y-1">
                    {Object.entries(form.specs).map(([key, val]) => (
                      <div key={key} className="flex gap-2 text-xs">
                        <span className="font-medium text-gray-500 dark:text-gray-400 capitalize w-24 shrink-0">{key}</span>
                        <span className="text-gray-700 dark:text-gray-200">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Owner & Notes */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Owner</label>
                  <input
                    type="text"
                    value={form.owner}
                    onChange={(e) => updateForm('owner', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    placeholder="Who owns this device?"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1.5">Notes</label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => updateForm('notes', e.target.value)}
                    className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl text-sm text-gray-900 dark:text-gray-100
                               focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    placeholder="Any notes..."
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={step === 2 ? () => setStep(1) : onClose}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-600
                             text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {step === 2 ? '← Back' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.name || !form.category}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-primary-600 to-primary-700
                             text-white hover:from-primary-700 hover:to-primary-800 disabled:opacity-50
                             transition-all shadow-md shadow-primary-200 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 size={16} className="animate-spin" />}
                  Add Device
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
