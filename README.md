# CampusEase

**Tagline:** *Support made easy, even while you wait.*

CampusEase is a mobile-first student support portal for a mid-sized university where support is spread across 12 departments. It guides students to the right department without needing to know university jargon, provides 0-wait immediate tools, handles consent-based "Tell your story once" bookings, and supports students while they wait.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Google AI Studio key:
   ```env
   GEMINI_API_KEY=<your-google-ai-studio-key>
   GEMINI_MODEL=gemini-2.5-flash
   PORT=3001
   ```
   > **Note:** All Gemini calls happen server-side only. If `GEMINI_API_KEY` is omitted, times out (>5s), or hits a rate limit, CampusEase silently falls back to deterministic keyword logic so the portal stays responsive.

## Running

- **Development (API + Vite SPA):** `npm run dev`
- **Production build & serve:** `npm run build` then `npm start`
- **Automated tests:** `npm test`

## Disclaimer

CampusEase prototype: all data is placeholder. AI suggestions are not professional advice.
