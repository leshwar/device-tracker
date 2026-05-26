# 📱 Device Tracker

A self-hosted, AI-powered personal device inventory app. Track your laptops, phones, cameras, TVs, gaming consoles, wearables and more — with purchase history, depreciation, software/security support lifecycle, and an integrated local AI assistant that gives upgrade & replacement recommendations based on your fleet.

> Built for me, by me. Runs 100% locally — no cloud, no telemetry, no subscriptions.

---

## ✨ Features

- 📊 **Dashboard** — at-a-glance fleet stats: total devices, total purchase value, current estimated value, by-category breakdown
- 🗂️ **Categories** — Laptops, Mobiles, Tablets, Cameras (+ lenses), Televisions, Gaming Consoles, Wearables
- 💰 **Financial tracking** — purchase price, current value, depreciation over time
- 📅 **Lifecycle awareness** — software support end date & security support end date per device
- 📷 **Camera + lens linking** — many-to-one lens-to-camera relationship for photographers
- 🤖 **AI advisor** — local LLM (via [Ollama](https://ollama.com)) analyzes each device in the context of your fleet and gives advice: keep / upgrade / sell, with reasoning
- 🌓 **Dark mode** — system-aware, manual toggle
- 🎨 **Brand logos** — auto-resolved icons for known brands
- 🔍 **Online device info lookup** — optional helper to enrich a new device by model name
- 🔐 **100% local data** — SQLite database, no third-party services

---

## 🧱 Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 4, Lucide icons |
| Backend | Node.js (ESM), Express 4 |
| Database | SQLite via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) |
| AI | [Ollama](https://ollama.com) (local), default model `llama3.1` |
| Dev | concurrently (runs FE + BE), Vite proxy for `/api` |

---

## 🚀 Quick start

```bash
git clone https://github.com/leshwar/device-tracker.git
cd device-tracker
npm install
npm run dev
```

Then open <http://localhost:5173>.

What `npm run dev` does:
- Starts the backend on **`http://localhost:3001`** (`node --watch`)
- Starts the Vite dev server on **`http://localhost:5173`** with `/api` proxied to the backend
- Also prints your LAN IP so you can access from your phone on the same Wi-Fi

### Production-style local run

```bash
npm run build       # bundles frontend into ./dist
npm start           # serves API + bundled frontend on http://localhost:3001
```

---

## ⚙️ Configuration

All optional — sensible defaults are baked in. Override via environment variables:

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Backend HTTP port |
| `OLLAMA_URL` | `http://localhost:11434` | Local Ollama API endpoint |
| `OLLAMA_MODEL` | `llama3.1` | Which model to use for AI analysis |

### Enabling the AI advisor

```bash
# Install Ollama (macOS):
brew install --cask ollama

# Pull a model (4.9 GB):
ollama pull llama3.1

# Start the daemon (Ollama.app does this automatically):
ollama serve
```

Restart the backend and the **AI Chat** panel will start working.

---

## 📁 Project structure

```
device-tracker/
├── server/
│   ├── index.js                # Express bootstrap, serves API + (in prod) bundled frontend
│   ├── db.js                   # better-sqlite3 connection + migrations
│   ├── routes/
│   │   ├── devices.js          # CRUD + /stats endpoint
│   │   └── ai.js               # POST /api/ai/analyze → Ollama
│   └── services/
│       ├── deviceInfo.js       # Enrich device data
│       └── onlineSearch.js     # Look up unknown devices online
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── api.js                  # Fetch wrapper for /api/*
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── Sidebar.jsx
│   │   ├── Dashboard.jsx
│   │   ├── DeviceGrid.jsx / DeviceCard.jsx
│   │   ├── AddDeviceModal.jsx / DeviceDetailModal.jsx
│   │   └── AIChatPanel.jsx
│   ├── hooks/
│   │   ├── useDevices.js       # Data layer hook
│   │   └── useDarkMode.js
│   ├── data/categories.js      # Category, status, condition enums
│   └── utils/brandLogos.js     # Brand → logo URL resolver
├── data/                       # SQLite database (git-ignored)
├── vite.config.js              # Dev proxy /api → :3001
└── package.json
```

---

## 🌐 REST API (summary)

Base path: `/api`

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/devices?category=&status=` | List devices, optional filters |
| `GET` | `/api/devices/stats?category=` | Fleet stats: counts, totals, by category/status |
| `GET` | `/api/devices/:id` | One device |
| `POST` | `/api/devices` | Create |
| `PUT` | `/api/devices/:id` | Update |
| `DELETE` | `/api/devices/:id` | Delete |
| `POST` | `/api/ai/analyze` | Body `{ deviceId }` → AI recommendation |
| `GET/POST` | `/api/devices/:id/lenses` | Camera lens sub-resource |

---

## 🗺️ Roadmap

- [ ] **Tailscale-hosted access** — make the app reachable from anywhere via my Tailnet, without exposing it to the public internet. Plan:
  - [ ] Add HTTPS via Tailscale Serve / Funnel (`tailscale serve --bg https://0.0.0.0:443 / proxy 3001`)
  - [ ] Optional basic auth in front of the API
  - [ ] Run the backend as a `launchd` agent so it survives reboots
  - [ ] Document the setup in this README
- [ ] Photo uploads per device (currently URL only)
- [ ] Receipts / warranty PDF attachments
- [ ] Maintenance log entries
- [ ] Custom fields per category
- [ ] CSV import / export
- [ ] Multi-user / family accounts
- [ ] Mobile-friendly PWA install
- [ ] Barcode / QR label printing

---

## 🔒 Privacy

- All data stays on your machine (`./data/devices.db`).
- The AI advisor calls a **local** Ollama instance — your device info never leaves the box.
- The "online search" service is the only optional outbound call (used only when you click *Look up*).

---

## 📜 License

MIT — do whatever you want, no warranty.
