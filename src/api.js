const API_BASE = '/api/devices';

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  getDevices(category, status) {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (status) params.set('status', status);
    const qs = params.toString();
    return request(`${API_BASE}${qs ? '?' + qs : ''}`);
  },

  getOwners() {
    return request(`${API_BASE}/meta/owners`);
  },

  getStats(category) {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    const qs = params.toString();
    return request(`${API_BASE}/stats${qs ? '?' + qs : ''}`);
  },

  createDevice(data) {
    return request(API_BASE, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateDevice(id, data) {
    return request(`${API_BASE}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteDevice(id) {
    return request(`${API_BASE}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  lookupDevice(query, category) {
    return request(`${API_BASE}/lookup`, {
      method: 'POST',
      body: JSON.stringify({ query, category }),
    });
  },

  getAllLenses() {
    return request(`${API_BASE}/lenses/all`);
  },

  addLens(deviceId, data) {
    return request(`${API_BASE}/${encodeURIComponent(deviceId)}/lenses`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteLens(deviceId, lensId) {
    return request(`${API_BASE}/${encodeURIComponent(deviceId)}/lenses/${encodeURIComponent(lensId)}`, {
      method: 'DELETE',
    });
  },

  // AI endpoints
  getAIStatus() {
    return request('/api/ai/status');
  },

  analyzeWithAI(deviceId) {
    return request('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    });
  },

  analyzeFleetWithAI() {
    return request('/api/ai/fleet', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  chatWithAI(message, category, history, model) {
    return request('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, category, history, model }),
    });
  },
};
