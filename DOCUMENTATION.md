# CampusEase — Technical & Functional Documentation

**Tagline:** *Support made easy, even while you wait.*

CampusEase is a mobile-first student support portal designed for a mid-sized university where support is spread across 12 departments, mental-health referrals are rising, and initial appointments typically have a multi-week wait. It helps students find the right department without needing to know university structure, provides immediate 0-wait tools, enables consent-based booking without repeating their story, and supports them while they wait.

---

## 1. Tech Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend UI** | React 19 (`react`, `react-dom`) | Single-page application (SPA) with strictly in-memory state |
| **Build Tool** | Vite 6 (`vite`, `@vitejs/plugin-react`) | Fast dev server with `/api` proxy and production bundling to `dist/` |
| **Icons & Typography** | `lucide-react`, Atkinson Hyperlegible (with system sans-serif fallback) | High-legibility typography and accessible UI iconography |
| **Styling** | Custom CSS (`src/index.css`) with CSS variables | Light/dark theme tokens, curved active sidebar tab, pill controls, 44px+ tap targets, `prefers-reduced-motion` support |
| **Backend Server** | Node.js + Express 4 (`express`) | REST API (`/api/*`), rate limiting, validation, and static serving of `dist/` |
| **AI SDK** | Official `@google/genai` SDK | Server-side calls to Google Gemini with structured JSON schemas |
| **Environment Config** | `dotenv` | Loads `GEMINI_API_KEY`, `GEMINI_MODEL`, and `PORT` strictly on the server |
| **Data Store** | Local JSON (`data/departments.json`) | Placeholder catalog for 12 departments, policies, FAQs, advisors, and slots |
| **Testing** | Node.js built-in test runner (`node --test`, `node:assert/strict`) | Automated unit and live HTTP endpoint tests (`server/test.js`) |

---

## 2. Engineering & Safety Approach

### 2.1 Server-Side AI Isolation & Configurable Model
- `GEMINI_API_KEY` and `GEMINI_MODEL` are read exclusively in `server/gemini.js` via `process.env` and are never exposed to frontend code or bundled into `dist/`.
- Changing `GEMINI_MODEL` in `.env` switches the Gemini model without any code changes (defaulting to `gemini-2.5-flash` if unset).

### 2.2 Two-Layer Crisis Detection (Safety Gate First)
Before any matching, Q&A, summary, or check-in logic executes (`runCrisisCheck` in `server/index.js`), student text passes through two layers:
1. **Layer A — Deterministic Phrase List (`detectDeterministicCrisis` in `server/crisis.js`)**: Normalizes case, whitespace, and smart apostrophes and runs word-boundary-aware checks against self-harm/suicide phrases (e.g., `"can't go on"`, `"end it"`, `"hurt myself"`, `"suicide"`, `"no point living"`). Works even when offline or if Gemini is unavailable.
2. **Layer B — Gemini Safety Classifier (`classifyCrisisWithGemini` in `server/gemini.js`)**: Runs at `temperature: 0.0` with structured output `{ crisis: boolean }`.
- If **either** layer triggers, all normal workflows are bypassed, `{ crisis: true }` is returned immediately, and the frontend locks onto `SafetyScreen` with 24/7 helplines (**Tele-MANAS 14416**, **Emergency 112**, and a **Campus 24x7 On-Call Line placeholder**).

### 2.3 Structured Outputs & Grounded Retrieval
- All Gemini calls use `responseMimeType: "application/json"`, an explicit `responseSchema`, and role-specific `systemInstruction` prompts stating that the AI is a guide—not a counsellor, doctor, or lawyer—and must never diagnose, give medical/legal advice, or promise outcomes.
- **Temperatures**: `0.0` for crisis classification, `0.2` for department matching, policy Q&A, and advisor summaries, and `0.5` for warm check-in replies.
- **Grounded Q&A (`retrieveTopChunks` in `server/retrieval.js`)**: Instead of passing the entire dataset to Gemini, `/api/ask` tokenizes and scores all policy and FAQ chunks across the 12 departments (with synonym normalization) and passes **only the top 3 chunks** as context.

### 2.4 Prompt Injection Defense, Privacy & Resilience
- **Prompt injection guard**: All user text is capped at **1,000 characters** on both client and server (`MAX_INPUT_CHARS = 1000`), stripped of control characters and delimiter tags via `sanitizeForPrompt`, and wrapped in `<student_input>...</student_input>` tags treated strictly as untrusted data.
- **Privacy by design**: Student text is never written to disk, `localStorage`, or logs (the server logger prints only HTTP method, path, status code, and latency). Advisor handover summaries are shared only when the student explicitly checks the consent box.
- **Rate limiting & 5-second fallback**: `apiRateLimiter` limits each IP to 60 API requests/minute (`HTTP 429`). Every Gemini call is wrapped in an `AbortController` + `Promise.race` **5,000 ms timeout**. If Gemini fails, times out, hits rate limits, or returns `< 0.5` confidence on matching, the server falls back silently to deterministic keyword/template logic so the portal never breaks.

---

## 3. Functionalities

### 3.1 Responsive Shell & Accessibility (`src/App.jsx`, `src/index.css`)
- **4 Primary Navigation Tabs**: **Home**, **Find my department**, **Departments**, and **Ask**.
- **Adaptive Layout**: Full-screen dashboard featuring a sticky deep forest-slate left sidebar with a signature curved cutout active tab on desktop (`>= 768px`), and a sticky header + fixed bottom tab bar on mobile (`< 768px`).
- **Accessibility & Extras**: Light/dark mode toggle, **Restart demo** button (resets all in-memory state), keyboard-visible focus rings, `44px+` tap targets, `prefers-reduced-motion` compliance, zero gamification, and a persistent disclaimer footer on every screen.

### 3.2 Home (`src/components/HomeTab.jsx`)
- Centered entry card (**"What's going on today?"**) with direct actions:
  - **Get help now (0-wait tools)**
  - **Find the right department**
  - **Browse all 12 departments**
- Displays an active booking shortcut card to jump back into **"While you wait"** once an appointment is booked.

### 3.3 Find My Department (`src/components/FindDepartmentTab.jsx` + `POST /api/match`)
- Multi-select plain-language cards: *Exam stress*, *Money worries*, *Feeling lonely*, *Can't sleep*, *Can't focus on studies*, *Homesick/adjusting*, *Accommodation problems*, *Health issue*, *Visa/admin problem*, and *Career worries*, plus an optional 1,000-character free-text box.
- Server validates Gemini's `{ primary, also_relevant, reason, urgency, confidence }` response against valid department IDs; if confidence `< 0.5` or fallback is used, it flags `needsConfirmation` so the student is prompted to confirm.
- Student can click **"Yes, that's right"** (opens the matched department page) or **"Not sure, show other departments"** (opens the directory with secondary matches highlighted).

### 3.4 Departments Directory & Detail Pages (`src/components/DepartmentsTab.jsx`)
- Real-time searchable directory of all **12 departments**: *Academic Advising*, *Financial Aid*, *Counselling & Wellbeing*, *Accommodation*, *Student Health*, *Disability & Inclusion*, *International Student Services*, *Careers*, *Library & Study Support*, *IT Support*, *Student Union / Peer Support*, and *Registry & Admin*.
- Desktop split view shows ticket-style department cards alongside a sticky dark forest-slate **Quick Overview** panel.
- Each department detail view displays: wait time badge, **What we help with**, expandable **Key policies** accordions (at least 2 full-text policies per department, including *Extension & Mitigating Circumstances*, *Fee Instalment & Hardship*, *Deferral*, *Confidentiality*, and *Reasonable Adjustments*), **What to expect at the first session**, **Opening hours & contacts**, and **Immediate help (0 wait)** / **Book an advisor** buttons.

### 3.5 Ask About Policies (`src/components/AskTab.jsx` + `POST /api/ask`)
- Policy Q&A interface with 4 tappable example questions.
- Gemini answers under 120 words solely from the top 3 retrieved policy/FAQ chunks, or replies *"I'm not sure, here's who to ask"* when the answer is absent.
- Every answer displays a clickable **`Source: [Policy], [Department]`** pill that navigates directly to that department.

### 3.6 Immediate Help — 0 Wait (`src/components/ImmediateHelpView.jsx`)
- Tools ordered by relevance to the matched department:
  1. **5-Minute Calm Breathing Audio** (simulated 5:00 player with inhale/hold/exhale guidance and progress bar).
  2. **Extension Request Checklist** (interactive checkable steps).
  3. **Money-Help Options** (selectable instalment plan, emergency hardship grant, and 48h bridge loan options).
  4. **Anonymous Peer Chat** (prototype peer-listener chat with safety check on sent messages).
  5. **Emergency Contacts** (Tele-MANAS `14416`, `112`, Campus 24x7 line).
- **Post-Activity Check-In**: Hidden until the student completes or accepts an immediate help activity. Then asks **"How are you feeling now?"** (*Better* / *Same* / *Heavier* — nudging toward earlier booking if *Heavier*) and **"How soon do you want to talk to someone?"** (*Now* / *In 1-2 days* / *Just looking*).

### 3.7 Booking & "Tell Your Story Once" (`src/components/BookingView.jsx` + `POST /api/summary`)
- Shows **one recommended advisor** and **2–3 slots** (*today* slots if *Now* was selected, otherwise *24–48 hour* slots).
- Calls `POST /api/summary` to generate a neutral, 3–5 sentence third-person handover summary with no diagnosis and nothing beyond what the student shared.
- **Consent gate**: The **Confirm booking** button stays disabled until a slot is selected **and** the explicit consent checkbox is ticked.

### 3.8 While You Wait (`src/components/WhileYouWaitView.jsx` + `POST /api/checkin`)
- **Day 2 Check-In**: Student selects *Better*, *Same*, or *Heavier* (with an optional note) and receives a warm, non-medical Gemini reply. Selecting **Heavier** triggers an **Escalated** card moving the appointment to an earlier slot and alerting the advisor.
- **A Slot Just Opened**: Offers a newly cancelled earlier slot first to students with the greatest need (*high* urgency / *Heavier* check-in), with one-tap accept or keep-current choice.
- **Day 7 Soft Reminder**: Gentle reminder with 0-wait tool access and zero guilt.

---

## 4. Project Structure & Scripts

```text
CampusEase/
├── data/
│   └── departments.json          # 12 placeholder departments, policies, FAQs, advisors, slots
├── server/
│   ├── index.js                  # Express app, rate limiter, validation, 4 AI routes, static dist/
│   ├── gemini.js                 # @google/genai client, schemas, system instructions, 5s timeout
│   ├── crisis.js                 # Deterministic crisis phrase matcher & safety classifier prompt
│   ├── retrieval.js              # Policy/FAQ chunk indexer, top-3 retriever, keyword matcher
│   └── test.js                   # Unit & live HTTP endpoint tests
├── src/
│   ├── App.jsx                   # Responsive shell, navigation state, theme & reset controls
│   ├── api.js                    # Client fetch wrappers for /api/*
│   ├── index.css                 # Design system tokens, curved sidebar, pill UI, accessibility
│   ├── main.jsx                  # React entrypoint
│   └── components/
│       ├── HomeTab.jsx
│       ├── FindDepartmentTab.jsx
│       ├── DepartmentsTab.jsx
│       ├── AskTab.jsx
│       ├── ImmediateHelpView.jsx
│       ├── BookingView.jsx
│       ├── WhileYouWaitView.jsx
│       └── SafetyScreen.jsx
├── .env.example                  # Server-side GEMINI_API_KEY, GEMINI_MODEL, PORT template
├── package.json
└── vite.config.js
```

### Commands
- `npm run dev` — Runs Express (`:3001`) and Vite dev server (`:5173`) concurrently.
- `npm run build` — Bundles the React SPA into `dist/`.
- `npm start` — Starts Express on `PORT` (default `3001`) serving API + built `dist/`.
- `npm test` — Runs `node --test server/test.js`.
