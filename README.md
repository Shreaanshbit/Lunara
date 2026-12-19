# Lunara 🌙

**An empathetic, private menstrual cycle, mood, and wellbeing sanctuary powered by conversational AI.**

![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61DAFB?style=flat-square&logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express%205-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB%20%2B%20Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Gemini API](https://img.shields.io/badge/AI-Google%20Gemini%20API-4285F4?style=flat-square&logo=google&logoColor=white)
![License](https://img.shields.io/badge/License-Apache%202.0-blue?style=flat-square)
![Status](https://img.shields.io/badge/Status-In%20Active%20Development-orange?style=flat-square)

<!-- TODO: Confirm license (currently inferred from SPDX-License-Identifier: Apache-2.0 in frontend/src/App.tsx) and add a LICENSE file to the repository root. -->

---

## 1. Overview

**Lunara is more than a period tracker — it's a personal menstrual wellness companion.** It helps you understand how your menstrual cycle connects with your mood, emotions, and physical symptoms.

Unlike traditional trackers that mainly focus on period predictions, Lunara brings everything together to help you understand your body's patterns over time.

- **Track your cycle:** Monitor periods, cycle phases, and upcoming predictions.
- **Understand your patterns:** Journal moods and symptoms to identify recurring trends.
- **Get personalized insights:** Discover connections between your cycle and overall wellbeing.
- **AI-powered support:** Chat with a context-aware AI companion for personalized wellness guidance.
- **Privacy first:** Stay in control of your personal health data and what is shared with AI.

**Lunara doesn't just track your cycle; it helps you understand yourself better.**

---

## 2. Key Features

- **Account & Privacy Controls:** JWT-based signup/login, profile settings (cycle length, typical period days, luteal span, sleep hours), and a biological data purge endpoint (`DELETE /auth/me/data`).
- **Cycle Tracking & Predictions:** Log period start/end dates and flow intensity; automatically calculates average cycle length, predicted next period, ovulation window, and current cycle phase (`menstrual`, `follicular`, `ovulation`, `luteal`).
- **Mood & Symptom Journaling:** Log moods alongside energy, stress, and anxiety levels (1–10), plus categorized symptoms (`physical`, `digestive`, `cervical`, `cognitive`) with severity/intensity ratings.
- **Cycle Pattern Insights:** Aggregates recurring moods and symptoms per cycle phase (`GET /insights/cycle` and `GET /insights/current`).
- **Lunara AI Companion:** Chat interface (`POST /chat`) backed by Google Gemini that:
  - Optionally includes your last 90 days of cycle, mood, and symptom logs (`includeHealthContext`).
  - Automatically extracts moods and up to 3 symptoms mentioned in your chat messages and logs them for you.
  - Surfaces phase-specific pattern callouts when relevant.
- **Installable PWA:** Configured with `vite-plugin-pwa` for mobile/desktop installation and offline asset caching.

---

## 3. How It Works

1. You interact with the **React + Vite** frontend (e.g., logging a cycle, mood, symptom, or sending a message in **Lunara AI**).
2. The frontend sends an authenticated HTTP request (with your JWT token) to the **Express** backend hosted on **Render (free tier)**.
3. For chat requests, the backend checks input validity, optionally loads your 90-day cycle/mood/symptom summary from **MongoDB**, and sends the prompt + recent conversation history to the **Google Gemini API**.
4. Gemini generates an empathetic, non-diagnostic reply. In a second lightweight call, Gemini extracts any newly mentioned mood or symptoms as structured JSON so the backend can save them to MongoDB automatically.
5. If Gemini is unavailable or hits a free-tier quota limit, `geminiClient.js` catches the error and returns a safe fallback message instead of crashing.

```mermaid
flowchart TD
    A[User enters message or logs data in Lunara UI] --> B[Frontend React App]
    B -->|HTTPS + JWT| C{Backend on Render awake?}

    C -->|Asleep / Cold Start| D[Render spins up server 30-60s]
    D --> E{Request times out?}
    E -->|Yes| F[Frontend shows network/timeout error -> User retries]
    E -->|No| G[Express Backend receives request]

    C -->|Awake| G
    G --> H{Valid JWT & input?}
    H -->|No| I[Return 400 / 401 JSON error]
    I --> B

    H -->|Yes| J{Chat endpoint /chat?}
    J -->|No: Cycle/Mood/Symptom| K[(MongoDB Atlas)]
    K --> L[Return saved logs / insights JSON]
    L --> B

    J -->|Yes| M[Load 90-day context if enabled]
    M --> N[Call Google Gemini API]
    N --> O{Gemini API succeeds?}

    O -->|Quota exceeded 429 / API error / Missing key| P[Log error & return safe fallback reply]
    P --> Q[Save chat message to MongoDB]
    Q --> B

    O -->|Yes| R[Extract mood & symptoms as JSON]
    R --> S[Save chat + auto-logged mood/symptoms to MongoDB]
    S --> T[Return reply, phase, callout & created logs]
    T --> B
```

---

## 4. Tech Stack

| Layer | Technology | Role in Project |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8 | Single-page application UI and fast production bundling |
| **Styling & Motion** | Tailwind CSS v4, Motion, Lucide React | Editorial design system, animations, and icons |
| **PWA** | `vite-plugin-pwa` (Workbox) | Web app manifest, service worker, and asset precaching |
| **Backend** | Node.js (≥20), Express 5 | REST API, JWT authentication, and business logic |
| **Database** | MongoDB + Mongoose 9 | Stores users, cycles, mood logs, symptom logs, and chat sessions |
| **AI / LLM** | `@google/genai` (Gemini API) | Conversational wellbeing replies and structured symptom/mood extraction |
| **Auth & Security** | `jsonwebtoken`, `bcryptjs`, `cors` | Password hashing, JWT tokens (7-day expiry), and CORS protection |
| **Hosting** | Render (Backend), Static Host (Frontend) | Backend API on Render free tier; frontend on Vercel/Netlify/Cloudflare Pages |

<!-- TODO: Replace "Static Host" above with your actual frontend hosting provider once deployed. -->

---

## 5. Project Structure

```text
Lunara 2.0/
├── README.md                          # Project documentation
├── backend/                           # Express + MongoDB + Gemini API server
│   ├── server.js                      # App entry point, env validation, CORS, DB connection
│   ├── package.json                   # Backend dependencies and start/dev scripts
│   ├── .env.example                   # Template for required backend environment variables
│   ├── controllers/                   # Route handlers (auth, chat, cycle, insights, mood, symptoms)
│   ├── middlewares/                   # JWT auth guard (authMiddleware.js) & error handler
│   ├── models/                        # Mongoose schemas (User, Cycle, MoodLog, SymptomLog, ChatSession)
│   ├── routes/                        # Express routers (/auth, /chat, /cycles, /insights, /mood, /symptoms)
│   ├── services/
│   │   └── geminiClient.js            # Google Gemini client for chat replies & symptom extraction
│   └── utils/                         # Cycle predictions, insight aggregation, and 90-day chat context
└── frontend/                          # React + Vite + Tailwind PWA client
    ├── index.html                     # HTML entry, fonts, and meta/icon tags
    ├── package.json                   # Frontend dependencies and build/lint scripts
    ├── tsconfig.json                  # TypeScript configuration
    ├── vite.config.ts                 # Vite + Tailwind + PWA configuration
    ├── .env.example                   # Template for VITE_API_URL
    ├── public/                        # Static brand assets (lunara-logo.png, lunara-text.png)
    └── src/
        ├── App.tsx                    # Main app state, routing, and sanctuary data sync
        ├── services/
        │   ├── authApi.ts             # Auth, profile, and data purge API calls
        │   └── lunaraApi.ts           # Cycle, mood, symptom, insight, and chat API calls
        ├── components/                # Navigation, AuthNavbar, MoonPhases, and logging modals
        ├── views/                     # Dashboard, MyCycle, Mood, Symptoms, Insights, LunaraAI, Profile, Auth
        ├── data/                      # Static UI assets/copy helpers
        └── types/                     # Shared TypeScript interfaces
```

---

## 6. Installation & Setup

### Prerequisites
- **Node.js** `>= 20` and **npm**
- A **MongoDB** database (local MongoDB or [MongoDB Atlas](https://www.mongodb.com/atlas))
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd "Lunara 2.0"
```
<!-- TODO: Replace <your-repo-url> with your GitHub repository URL. -->

### 2. Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file in `backend/` (you can copy `backend/.env.example`):

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/lunara?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
CORS_ORIGIN=http://localhost:3000
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3-flash-preview
```

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | Port the Express server listens on |
| `MONGO_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Secret key used to sign and verify JWTs |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated list of allowed frontend origins |
| `GEMINI_API_KEY` | **Yes** (for AI) | — | Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-3-flash-preview` | Gemini model ID used for chat and extraction |

> **Security note:** Never commit `.env` files to Git. Both `backend/.gitignore` and `frontend/.gitignore` already exclude `.env` files.

Run the backend locally:
```bash
npm run dev
```

### 3. Frontend Setup
Open a new terminal in `frontend/`:
```bash
cd frontend
npm install
```

Create a `.env` file in `frontend/` (you can copy `frontend/.env.example`):
```env
VITE_API_URL=http://localhost:5000
```

Run the frontend locally:
```bash
npm run dev
```
The app will be available at `http://localhost:3000`.

---

## 7. Usage

1. Open `http://localhost:3000` and click **Sign Up** to create an account.
2. Log your latest period start date in **My Cycle** so Lunara can calculate your estimated cycle day and phase.
3. Log daily entries from the **Dashboard**, **Mood**, or **Symptoms** views.
4. Open **Lunara AI** to chat with your companion. Toggle health context on if you want Lunara to reference your last 90 days of logs.

### Example API Request & Response (`POST /chat`)

**Request:**
```http
POST /chat HTTP/1.1
Authorization: Bearer <your-jwt-token>
Content-Type: application/json

{
  "message": "Feeling pretty tired today with mild cramps.",
  "includeHealthContext": true
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "reply": "It sounds like your body is asking for a slower pace today. Rest and warm hydration can be gentle ways to support yourself right now—how has your energy been holding up?",
  "phase": "menstrual",
  "cycleDay": 2,
  "insightCallout": null,
  "extracted": {
    "mood": null,
    "symptoms": [
      { "name": "Fatigue", "category": "physical" },
      { "name": "Cramps", "category": "physical" }
    ],
    "intensity": 3
  },
  "createdLogs": [
    { "name": "Fatigue", "category": "physical", "severity": 6, "intensity": 3, "source": "chat" },
    { "name": "Cramps", "category": "physical", "severity": 6, "intensity": 3, "source": "chat" }
  ],
  "createdMoods": []
}
```

---

## 8. Known Issues & Troubleshooting

### Gemini API Free Quota Limit Reached
- **Cause:** The Google Gemini API free tier enforces strict per-minute (RPM/TPM) and daily (RPD) rate limits. Note that each `/chat` message makes two Gemini calls (one for the reply, one for symptom extraction).
- **Symptom:** The server logs a `429` / quota exceeded error in `geminiClient.js`, and the user sees the fallback message: *"I couldn't put a reply together just now, and I'd rather not guess. Please try again in a moment."*
- **Fix / Workaround:** Wait a minute (for per-minute limits) or until the daily quota resets, try again later, switch `GEMINI_MODEL` to a higher-quota model, rotate in another `GEMINI_API_KEY`, or upgrade to a pay-as-you-go Gemini API plan.

### Render Server Stopped Due to Inactivity
- **Cause:** Render's free web service tier automatically spins down after ~15 minutes with no incoming traffic.
- **Symptom:** The first request after idle (login, dashboard sync, or chat) hangs for **30–60 seconds** (cold start) or fails with a network/timeout error in the browser.
- **Fix / Workaround:** Wait 30–60 seconds and refresh the page to let Render finish waking up. For smoother uptime, you can ping `GET /health` every 10–14 minutes using an external uptime monitor (e.g., UptimeRobot) or upgrade to an always-on Render instance.

### Other Potential Issues

| Problem | Cause | Solution |
| :--- | :--- | :--- |
| **CORS blocked in browser** | `CORS_ORIGIN` on the backend does not match the deployed frontend URL | Set `CORS_ORIGIN=https://your-frontend-domain.com` in Render environment variables and redeploy |
| **Backend exits on startup** | `MONGO_URI` or `JWT_SECRET` is missing from environment variables | Add both variables in `.env` (local) or Render's Environment tab |
| **MongoDB connection fails on Render** | MongoDB Atlas IP allowlist blocks Render's dynamic IPs | In Atlas → Network Access, add `0.0.0.0/0` (with a strong database password) |
| **Frontend calls `localhost:5000` in production** | `VITE_API_URL` was not set before running `vite build` | Set `VITE_API_URL` to your Render backend URL in your frontend host's build settings and trigger a rebuild |
| **Stale UI after deploying frontend** | PWA service worker (`vite-plugin-pwa`) cached an older bundle | Hard-refresh the browser (`Ctrl+Shift+R`) or close and reopen the installed PWA tab |

---

## 9. Project Status

> **Note:** Lunara is under **continuous active development**. Features may change, bugs may exist, and updates are made regularly.

### Roadmap / Upcoming Features
- [ ] Rate limiting and HTTP security headers (`helmet`) on the Express backend
- [ ] Automated unit and integration tests for cycle prediction and API routes
- [ ] Data export (CSV / JSON) in Profile Settings
- [ ] Dedicated 192×192 and 512×512 PNG icon sizes for PWA installability
- [ ] Smarter handling/user feedback when Gemini quota limits (`429`) are hit

---

## 10. Contributing

Contributions, bug reports, and suggestions are welcome!

1. **Reporting Issues:** Open a GitHub issue with steps to reproduce, expected vs. actual behavior, and any console/network error messages (never include `.env` secrets).
2. **Submitting Pull Requests:**
   - Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
   - Run `npm run lint` and `npm run build` in `frontend/` before pushing.
   - Open a pull request describing what changed and why.
