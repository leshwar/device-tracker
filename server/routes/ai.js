import { Router } from 'express';
import db from '../db.js';

const router = Router();
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const MODEL = process.env.OLLAMA_MODEL || 'llama3.1';

/**
 * POST /api/ai/analyze
 * Send device + fleet context to local Ollama for a detailed AI recommendation.
 */
router.post('/analyze', async (req, res) => {
  const { deviceId } = req.body;
  if (!deviceId) return res.status(400).json({ error: 'deviceId is required' });

  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(deviceId);
  if (!device) return res.status(404).json({ error: 'Device not found' });
  device.specs = JSON.parse(device.specs || '{}');

  // Get peers in the same category
  const peers = db.prepare('SELECT * FROM devices WHERE category = ? AND id != ?')
    .all(device.category, deviceId)
    .map((d) => ({ ...d, specs: JSON.parse(d.specs || '{}') }));

  // Get lenses if camera
  let lenses = [];
  if (device.category === 'Cameras') {
    lenses = db.prepare('SELECT * FROM lenses WHERE device_id = ?').all(deviceId);
  }

  const prompt = buildPrompt(device, peers, lenses);

  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        stream: false,
        options: {
          temperature: 0.3,
          num_predict: 500,
        },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Ollama error:', err);
      return res.status(502).json({ error: 'AI model unavailable' });
    }

    const data = await response.json();
    const analysis = parseResponse(data.response);
    res.json(analysis);
  } catch (err) {
    console.error('Ollama connection error:', err.message);
    res.status(502).json({ error: 'Cannot connect to local AI. Is Ollama running?' });
  }
});

/**
 * GET /api/ai/status
 * Check if Ollama is available.
 */
router.get('/status', async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (response.ok) {
      const data = await response.json();
      const models = (data.models || []).map((m) => m.name);
      const hasModel = models.some((m) => m.startsWith(MODEL));
      res.json({ available: true, models, hasModel, activeModel: MODEL });
    } else {
      res.json({ available: false });
    }
  } catch {
    res.json({ available: false });
  }
});

function buildPrompt(device, peers, lenses) {
  const age = device.purchase_date
    ? `${((Date.now() - new Date(device.purchase_date).getTime()) / (365.25 * 24 * 3600 * 1000)).toFixed(1)} years old`
    : 'unknown age';

  const depreciation = device.purchase_date
    ? `estimated ~${Math.round((1 - Math.pow(0.8, ((Date.now() - new Date(device.purchase_date).getTime()) / (365.25 * 24 * 3600 * 1000)))) * 100)}% depreciated based on age`
    : 'unknown depreciation';

  let peerSection = '';
  if (peers.length > 0) {
    peerSection = `\nOTHER DEVICES IN SAME CATEGORY (${device.category}):\n`;
    for (const p of peers) {
      const pAge = p.purchase_date
        ? `${((Date.now() - new Date(p.purchase_date).getTime()) / (365.25 * 24 * 3600 * 1000)).toFixed(1)}y old`
        : '';
      peerSection += `- ${p.name} (${p.brand}, ${p.condition}, paid $${p.purchase_price || '?'}, ${pAge})\n`;
      if (p.specs && Object.keys(p.specs).length > 0) {
        const topSpecs = Object.entries(p.specs).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join(', ');
        peerSection += `  Specs: ${topSpecs}\n`;
      }
    }
  }

  let lensSection = '';
  if (lenses.length > 0) {
    lensSection = `\nATTACHED LENSES:\n`;
    for (const l of lenses) {
      lensSection += `- ${l.name} (${l.brand || ''}, ${l.focal_length || ''}, ${l.aperture || ''})\n`;
    }
  }

  const specsStr = Object.entries(device.specs || {})
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');

  return `You are a device management advisor. Analyze this device and give a recommendation.

DEVICE: ${device.name}
Brand: ${device.brand}
Category: ${device.category}
Condition: ${device.condition}
Age: ${age}
Purchase Price: $${device.purchase_price || '?'}
Depreciation: ${depreciation}
Software/OS Support Until: ${device.software_support_end || 'unknown'}
Security Updates Until: ${device.security_support_end || device.software_support_end || 'unknown'}
Specs: ${specsStr || 'none'}
${lensSection}${peerSection}
CRITICAL RULES FOR RECOMMENDATIONS:
- Recommend SELL SOON or SELL NOW only if at least ONE of these is true:
  1. NEARING END OF LIFE: Security updates are ending within ~6 months or have already expired — the device is approaching its shelf life
  2. REDUNDANT: The user owns a clearly superior device in the same category (newer, better specs, better condition) that makes this one unnecessary
- If NEITHER condition is true — the device still has plenty of security support left AND the user does not have a better alternative in the fleet — the verdict MUST be KEEP
- The device has TWO support timelines: OS/feature updates end first, then security-only patches continue longer. Base shelf life on the SECURITY support end date
- PLAN UPGRADE: security support ending within 12 months, no immediate urgency yet
- SELL SOON: security ending within 6 months, OR clearly outclassed by another device the user already owns
- SELL NOW: security already expired AND user has a replacement, OR device is in Poor condition and unsupported
- REPLACE: device is broken/unusable AND unsupported
- When in doubt, default to KEEP

Based on the device's condition, support status, specs, and comparison with peers in the fleet, provide:

1. VERDICT: One of: KEEP, SELL NOW, SELL SOON, PLAN UPGRADE, REPLACE (just the word)
2. REASONING: 2-3 sentences explaining why, referencing specific specs and comparisons with their other devices
3. BEST_SELL_TIME: When to sell for maximum value (month/year or "N/A")
4. REFRESH_DATE: When to plan buying a replacement (month/year or "N/A")
5. ESTIMATED_VALUE_6MO: Projected value in 6 months (number only)
6. TIP: One actionable money-saving tip

Format your response EXACTLY like this:
VERDICT: <verdict>
REASONING: <reasoning>
BEST_SELL_TIME: <time>
REFRESH_DATE: <date>
ESTIMATED_VALUE_6MO: <number>
TIP: <tip>`;
}

function parseResponse(text) {
  const lines = text.trim().split('\n');
  const result = {
    verdict: '',
    reasoning: '',
    bestSellTime: '',
    refreshDate: '',
    estimatedValue6mo: null,
    tip: '',
    raw: text,
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('VERDICT:')) {
      result.verdict = trimmed.replace('VERDICT:', '').trim();
    } else if (trimmed.startsWith('REASONING:')) {
      result.reasoning = trimmed.replace('REASONING:', '').trim();
    } else if (trimmed.startsWith('BEST_SELL_TIME:')) {
      result.bestSellTime = trimmed.replace('BEST_SELL_TIME:', '').trim();
    } else if (trimmed.startsWith('REFRESH_DATE:')) {
      result.refreshDate = trimmed.replace('REFRESH_DATE:', '').trim();
    } else if (trimmed.startsWith('ESTIMATED_VALUE_6MO:')) {
      const val = trimmed.replace('ESTIMATED_VALUE_6MO:', '').trim().replace(/[$,]/g, '');
      const num = parseFloat(val);
      result.estimatedValue6mo = isNaN(num) ? null : Math.round(num);
    } else if (trimmed.startsWith('TIP:')) {
      result.tip = trimmed.replace('TIP:', '').trim();
    }
  }

  return result;
}

/**
 * POST /api/ai/fleet
 * Analyse the full device fleet and return categorised recommendations.
 */
router.post('/fleet', async (req, res) => {
  const devices = db.prepare('SELECT * FROM devices WHERE status IN (?, ?)').all('Active', 'Idle')
    .map(d => ({ ...d, specs: JSON.parse(d.specs || '{}') }));

  if (devices.length === 0) return res.json({ devices: [] });

  const lenses = db.prepare('SELECT * FROM lenses').all();
  const prompt = buildFleetPrompt(devices, lenses);

  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        stream: false,
        options: { temperature: 0.3, num_predict: 1500 },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Ollama fleet error:', err);
      return res.status(502).json({ error: 'AI model unavailable' });
    }

    const data = await response.json();
    const analysis = parseFleetResponse(data.response, devices);
    res.json(analysis);
  } catch (err) {
    console.error('Ollama fleet error:', err.message);
    res.status(502).json({ error: 'Cannot connect to local AI. Is Ollama running?' });
  }
});

function buildFleetPrompt(devices, lenses) {
  let inventory = '';
  for (const d of devices) {
    const age = d.purchase_date
      ? `${((Date.now() - new Date(d.purchase_date).getTime()) / (365.25 * 24 * 3600 * 1000)).toFixed(1)}y old`
      : 'unknown age';
    const specsStr = Object.entries(d.specs || {}).map(([k, v]) => `${k}:${v}`).join(', ');
    const deviceLenses = lenses.filter(l => l.device_id === d.id);
    inventory += `[${d.id}] ${d.name} | ${d.brand} | ${d.category} | ${d.condition} | Paid $${d.purchase_price || '?'} | ${age} | Status: ${d.status}`;
    if (d.software_support_end) inventory += ` | OS support until: ${d.software_support_end}`;
    if (d.security_support_end && d.security_support_end !== d.software_support_end) inventory += ` | Security until: ${d.security_support_end}`;
    if (specsStr) inventory += ` | ${specsStr}`;
    if (deviceLenses.length > 0) inventory += ` | Lenses: ${deviceLenses.map(l => l.name).join(', ')}`;
    inventory += '\n';
  }

  return `You are a device fleet advisor. Analyse ALL the devices below and categorise each one.
TODAY: ${new Date().toISOString().slice(0, 10)}

DEVICES:
${inventory}
CRITICAL RULES FOR RECOMMENDATIONS:
- Recommend SELL_NOW or SELL_SOON only if at least ONE of these is true:
  1. NEARING END OF LIFE: Security updates ending within ~6 months or already expired
  2. REDUNDANT: The user owns a clearly superior device in the same category (newer, better specs, better condition) making this one unnecessary
- If NEITHER applies — device still has security support AND user has no better alternative in the fleet — the verdict MUST be KEEP
- Base shelf life on the SECURITY support end date (not OS support)
- PLAN_UPGRADE: security ending within 12 months, no immediate urgency
- SELL_SOON: security ending within 6 months, OR clearly outclassed by another owned device
- SELL_NOW: security already expired AND user has a replacement, OR device is Poor condition and unsupported
- REPLACE: broken/unusable AND unsupported
- When in doubt, default to KEEP

For EACH device, output exactly one line in this format:
DEVICE:<id>|<VERDICT>|<short reason (one sentence)>

VERDICT must be one of: KEEP, SELL_NOW, SELL_SOON, PLAN_UPGRADE, REPLACE

Only output DEVICE lines, nothing else. One line per device.`;
}

function parseFleetResponse(text, devices) {
  const deviceMap = new Map(devices.map(d => [d.id, d]));
  const results = [];

  for (const line of text.split('\n')) {
    const match = line.trim().match(/^DEVICE:\s*(.+?)\s*\|\s*(\w+)\s*\|\s*(.+)$/);
    if (!match) continue;
    const [, id, verdict, reason] = match;
    const device = deviceMap.get(id.trim());
    if (!device) continue;
    results.push({ device, verdict: verdict.trim(), reason: reason.trim() });
  }

  const sellCandidates = results
    .filter(r => r.verdict === 'SELL_NOW' || r.verdict === 'SELL_SOON')
    .map(r => ({ device: r.device, verdict: r.verdict.replace('_', ' '), reason: r.reason }));

  const replaceCandidates = results
    .filter(r => r.verdict === 'REPLACE' || r.verdict === 'PLAN_UPGRADE')
    .map(r => ({ device: r.device, verdict: r.verdict.replace('_', ' '), reason: r.reason }));

  // Expiring support: security end within 6 months
  const now = Date.now();
  const expiringSupport = devices.filter(d => {
    const endStr = d.security_support_end || d.software_support_end;
    if (!endStr) return false;
    const end = new Date(endStr);
    const months = (end.getFullYear() - new Date().getFullYear()) * 12 + (end.getMonth() - new Date().getMonth());
    return months >= 0 && months <= 6;
  }).map(d => ({
    device: d,
    verdict: 'Expiring',
    reason: `Security support ends ${d.security_support_end || d.software_support_end}`,
  }));

  return { sellCandidates, replaceCandidates, expiringSupport, devices: results };
}

/**
 * POST /api/ai/chat
 * Conversational AI — user asks free-form questions about their devices.
 * Sends full device fleet context so the model can answer anything.
 */
router.post('/chat', async (req, res) => {
  const { message, category, history = [], model } = req.body;
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message is required' });
  }

  // Validate model name: only allow alphanumeric, dots, colons, hyphens
  const selectedModel = (model && /^[\w.:-]+$/.test(model)) ? model : MODEL;

  // Gather all devices (optionally filtered by category)
  const where = category && category !== 'all' ? 'WHERE category = ?' : '';
  const params = category && category !== 'all' ? [category] : [];
  const devices = db.prepare(`SELECT * FROM devices ${where}`).all(...params)
    .map(d => ({ ...d, specs: JSON.parse(d.specs || '{}') }));

  // Gather lenses for cameras
  const lenses = db.prepare('SELECT * FROM lenses').all();

  const systemPrompt = buildChatContext(devices, lenses, category);

  // Build messages array with history
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-10).map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: message },
  ];

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        stream: false,
        options: {
          temperature: 0.4,
          num_predict: 800,
        },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Ollama chat error:', err);
      return res.status(502).json({ error: 'AI model unavailable' });
    }

    const data = await response.json();
    res.json({ reply: data.message?.content || data.response || '' });
  } catch (err) {
    console.error('Ollama chat error:', err.message);
    res.status(502).json({ error: 'Cannot connect to local AI. Is Ollama running?' });
  }
});

function buildChatContext(devices, lenses, category) {
  const catLabel = category && category !== 'all' ? category : 'all categories';

  let ctx = `You are a knowledgeable device advisor. The user owns the following electronics (${catLabel}, ${devices.length} devices). Answer their questions about selling, keeping, upgrading, specs, comparisons, value, or anything else about their devices. Be concise but thorough. Use specific data from their inventory.\n\n`;
  ctx += `TODAY: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}\n\n`;
  ctx += `DEVICE INVENTORY:\n`;

  for (const d of devices) {
    const age = d.purchase_date
      ? `${((Date.now() - new Date(d.purchase_date).getTime()) / (365.25 * 24 * 3600 * 1000)).toFixed(1)}y old`
      : '';
    const specsStr = Object.entries(d.specs || {}).map(([k, v]) => `${k}:${v}`).join(', ');
    ctx += `- ${d.name} | ${d.brand} | ${d.category} | ${d.condition} | Paid $${d.purchase_price || '?'} | ${age} | Status: ${d.status}`;
    if (d.software_support_end) ctx += ` | OS support until: ${d.software_support_end}`;
    if (d.security_support_end && d.security_support_end !== d.software_support_end) ctx += ` | Security updates until: ${d.security_support_end}`;
    if (specsStr) ctx += ` | ${specsStr}`;
    // Attach lenses
    const deviceLenses = lenses.filter(l => l.device_id === d.id);
    if (deviceLenses.length > 0) {
      ctx += ` | Lenses: ${deviceLenses.map(l => `${l.name} (${l.focal_length || ''} ${l.aperture || ''})`).join(', ')}`;
    }
    ctx += '\n';
  }

  ctx += `\nGuidelines:\n`;
  ctx += `- Reference specific devices by name when answering\n`;
  ctx += `- For sell/keep decisions, consider age, condition, support status, and how devices compare within the same category\n`;
  ctx += `- For spec questions, use the actual specs from the inventory\n`;
  ctx += `- Keep responses focused and actionable\n`;
  ctx += `- If asked about a device not in the inventory, say so\n`;

  return ctx;
}

export default router;
