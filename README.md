# Sahayak Setu — AI Emergency Bridge

Sahayak Setu turns messy, unstructured emergency information—photos, 60-second voice notes, screenshots, and English, Hindi, or Hinglish text—into:
1. A clear, source-labelled understanding of the situation
2. A deterministic + AI-verified urgency level
3. Immediate bilingual (`en` / `hi`) safety steps
4. Verified Indian emergency contacts from an official database (never AI-generated)
5. A privacy-safe, shareable report (WhatsApp, Web Share, Copy, Print-to-PDF)

> **Important:** Sahayak Setu does **not** dispatch help or contact authorities on your behalf. In any life-threatening emergency, **call 112 directly**.

---

## Architecture

```mermaid
flowchart LR
  U["User (360px Mobile / 1440px Desktop)"] -->|Text + Compressed Images + Audio| API["POST /api/analyze (Rate-limited)"]
  API --> Rules["Deterministic Urgency Floor (EN/HI/Hinglish)"]
  API --> Gemini["Gemini AI (Primary -> Retry -> Fallback)"]
  Gemini --> Guard["Guardrails: Zod Schema, Phone/URL Stripper, Medical & Dispatch Filter"]
  Rules --> Guard
  Guard --> DB["MongoDB Atlas (Structured Report + 7-day TTL + 2dsphere)"]
  Guard --> Match["Verified Resource Matcher (data/resources.in.json + MongoDB)"]
  Match --> Result["/r/[id] Result Page + Share / PDF + OSM Nearby Map"]
  DB --> Dash["/dashboard Responder View (Auth + Urgency Queue + Duplicate Check)"]
```

---

## Key Features & Safety Design

- **Zero AI-Fabricated Contacts:** Gemini returns only abstract `resourceTags` (`police`, `ambulance`, `fire`, `disaster`, `child`, `women`, `cyber`, `hospital`, `shelter`, `food`). Server code matches contacts strictly from verified database records with official `.gov.in` source URLs and `lastVerifiedAt` dates.
- **Phone/URL & Dispatch Stripping:** Any phone number, URL, medicine dosage, or false dispatch claim in AI text is stripped before reaching the UI.
- **Deterministic Urgency Floor:** English, Hindi, and Hinglish life-safety keywords (`trapped`, `drowning`, `unconscious`, `fire`, `child`, `फंसे`, `डूब`, `बेहोश`, `आग`, `bachao`, etc.) set a minimum urgency that AI can raise but never lower.
- **Prompt Injection Defense:** User text, image text, and audio are wrapped as untrusted data; system instructions explicitly ignore embedded commands.
- **Critical-First UI:** When urgency is `critical`, `Call 112` and immediate safety steps render at the very top before any details.
- **Privacy by Default:** Raw photos and audio are never saved. Structured reports are saved only with user consent, expire automatically via MongoDB TTL, use unguessable random IDs, and redact personal names/phones in shared summaries.
- **Resilient Fallbacks:** If Gemini hits rate limits, timeouts, or safety blocks, the app retries once, tries `GEMINI_FALLBACK_MODEL`, and then falls back to deterministic rules so the user still receives `112` and basic safety guidance.
- **Offline & PWA Support:** Installable PWA with `/offline` fallback page listing verified helplines and local `localStorage` draft saving.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript strict, React 19, Tailwind CSS v4)
- **AI:** `@google/genai` (`gemini-4-hydrogen` primary, `gemini-3.5-flash-lite` fallback) with `responseJsonSchema` + Zod validation
- **Database:** MongoDB Atlas + Mongoose (`2dsphere` geospatial index + TTL expiry)
- **i18n:** `next-intl` (English & हिंदी) with `Inter` and `Noto Sans Devanagari`
- **Maps:** Leaflet + OpenStreetMap + Overpass API (`From OpenStreetMap, not verified`)
- **Testing:** Vitest (unit) + Playwright (end-to-end)

---

## Setup & Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your values:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-4-hydrogen
   GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/sahayak_setu?retryWrites=true&w=majority
   ADMIN_PASSWORD=your_strong_admin_password
   ADMIN_SESSION_SECRET=random_32_char_secret
   ```

3. **Seed verified emergency resources:**
   ```bash
   npm run seed
   ```

4. **Run development server:**
   ```bash
   npm run dev
   ```

---

## Scripts, Tests & Evaluation

- `npm run lint` — ESLint checks
- `npm run typecheck` — TypeScript strict check
- `npm test` — Vitest unit tests (urgency floor, contact matching, phone/URL stripping, schema validation, fallback path)
- `npm run test:e2e` — Playwright end-to-end flood scenario test (mobile `360px` & desktop `1440px`)
- `npm run eval:ai` — Runs 12 evaluation cases across all categories (EN/HI/Hinglish, vague, non-emergency, prompt injection) and writes unedited results to `docs/evaluation.md`
- `npm run build` — Production build

---

## Deploying to Vercel

1. Push the repository to GitHub (ensure `.env` is not committed; only `.env.example` is tracked).
2. Import the project in Vercel and set all environment variables from `.env.example`.
3. Run `npm run seed` once against your production MongoDB Atlas cluster.
4. Deploy.

---

## Known Limitations & Future Work

- **Limitations:** AI can misinterpret blurry images or noisy audio; OpenStreetMap Overpass places are unverified; NGO/food support requires admin-verified database entries.
- **Future Work:** District-level verified control room directory expansion, offline-capable lightweight client speech-to-text, and multi-responder role-based access control.
