# PulseClass+ — Live Campus Comprehension & Silent Doubt Radar

**Chosen Vertical:** `Campus Environment`  
**Live Application Link:** https://pulseclass-plus.onrender.com

---

## 1. Problem Identified
In large offline college classrooms, students frequently get lost mid-lecture—especially during fast derivations, nested logic, or dense code walkthroughs—yet stay silent when the professor asks *"Any doubts?"*. Raising a hand in a crowded lecture hall feels intimidating, and when only 1 or 2 students admit confusion publicly, strict instructors may single them out or dismiss the pace, discouraging honest feedback. Meanwhile, professors teach in different ways—some write on a physical blackboard/whiteboard, while others project slides or live code from a laptop—so classroom tools must adapt cleanly to both teaching environments.

---

## 2. Target Audience & Persona
* **Primary Users (Instructors / Professors):** College faculty teaching 15–150+ student lectures using either a **Whiteboard/Blackboard** or a **Laptop/Projector** who want honest, real-time comprehension signals without turning the class into a noisy distraction.
* **Primary Users (Students):** Offline college students carrying smartphones who want a fast, 100% anonymous way to signal *"I'm Lost"*, *"Too Fast"*, or *"Need Example"* without risking public embarrassment—plus immediate private help to catch up.

---

## 3. Proposed Solution
**PulseClass+** is an adaptive, real-time two-view classroom web application built with **Next.js (App Router, strict TypeScript), Tailwind CSS, Server-Sent Events (SSE), and Google Gemini (`@google/genai`)**:
1. **Teacher Live Command Center (`/class/[code]`):**
   * **Board Mode (Whiteboard / Blackboard):** Full bento analytics dashboard with a scannable QR code, animated **Live Class Joining Strength** presence dots, interactive **Topic Stepper Timeline**, **Live Animated SVG Class Pulse Seismograph Wave**, and **No-Shaming Privacy Shield**.
   * **Laptop / Projector Mode:** Compact **On-Screen Presenter HUD / Live Response Bar** plus a **Pop-Out Mini Floating Window** (using Document Picture-in-Picture / popup fallback) so slides and code IDEs stay completely uncluttered.
2. **Mobile-First Anonymous Student Room (`/join/[code]`):**
   * Zero login required. Assigns a refresh-safe **Unique Device ID** stored in `localStorage` and deduplicated server-side in `O(1)`.
   * Three tactile action cards (**`I'm Lost`**, **`Too Fast`**, **`Need Example`**) guarded by an animated **7-second SVG countdown Cancel/Undo ring** (`Sending in 7s... [Cancel]`).
   * **One submission per phone per topic**, unlocking automatically when the professor clicks **Check In & Next Topic**.
   * **Private AI Topic Mastery Card:** Submitting feedback privately reveals an expandable study card for `[Subject] — [Topic]` powered by Google Gemini (`@google/genai`) with a plain-English summary, worked intuition, and real standard reference textbooks (with a deterministic subject-aware curated fallback).

---

## 4. Approach & Underlying Logic
* **Silence = Understanding (Exact Math):**
  $$\text{Understanding} = \max(0,\; \text{Total Joined Unique Devices} - \text{Struggling Devices on Active Topic})$$
* **No-Shaming Privacy Shield (`src/lib/privacy-shield.ts`):**
  * While struggling votes on the active topic are **`< 5 students OR < 15%`** of active students, the live Teacher view conceals small counts (and concealed subtraction values) and stays calm (**`Class Status: On Track`**).
  * Between `>= 5 students AND >= 15%` up to `< 20%`, status shifts to **`Watch`**.
  * Only when struggling reaches **`>= 20% AND >= 5 students`** (with an optional Small-Room Scaling toggle for rooms `< 10` students) does the Teacher screen trigger a **`Group Alert`** (`Group Alert: Many students need a quick example on [Current Topic]`).
* **Smart "Check In & Next Topic" Gate & Silent Flagging (`src/lib/session-engine.ts`):**
  * If **On Track**, snapshots topic metrics, advances to the next topic, and unlocks all student phones once.
  * If **Group Alert is active**, opens an accessible confirmation dialog offering **"Pause & Give Quick Example First"** or **"Move to Next Topic & Flag for Review"**.
  * Any prior topic with quiet confusion votes (even below the live alert threshold) is **silently flagged** so it still surfaces in the post-class **Flagged Topics to Re-Explain** side panel.
* **End-of-Class Difficulty Graph & Recap (`src/lib/difficulty-analytics.ts`):**
  * Combines live lecture struggle signals, check-in flags, and **60-Second Exit Check** votes into a normalized `0–100` Difficulty Score (`Easy` / `Medium` / `Hardest`), paired beside the **Flagged Topics** side panel, a **4-Minute Next-Class Recap Plan** with **1-Click Google Calendar export**, and **Multi-Class Trend** tracking.

---

## 5. Technology Stack & Google Services
* **Framework & Language:** Next.js 15 (App Router), React 19, TypeScript (`"strict": true`, `noImplicitAny`, `noUncheckedIndexedAccess`, `noUnusedLocals`)
* **Styling & Accessibility:** Tailwind CSS v4, custom dark command-center + high-contrast light mode, WCAG AA contrast, `aria-live` regions, `role="dialog"`, `>= 44x44px` touch targets, `prefers-reduced-motion` support
* **Real-Time Sync:** Native **Server-Sent Events (SSE)** (`/api/sessions/[code]/stream`) backed by `Map` / `Set` `O(1)` lookup and subscriber fan-out + TTL session eviction
* **Validation & Security:** **Zod** strict request validation, prompt-injection delimiter & control-token sanitization (`sanitizePromptField`), security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), sliding-window IP rate limiting across room creation, pulse voting, and demo auth, constant-time `crypto.timingSafeEqual` password verification, `HttpOnly` + `SameSite=Strict` HMAC-SHA256 signed cookies
* **Adaptive Lecture Intelligence:**
  * **Course Memory & Trap-Topic Warnings (`src/lib/course-memory.ts`):** Saves completed class history per subject, seeds Topic 1 with a 4-minute recap of prior flagged topics, exports portable Markdown course summaries, and flags recurring trap topics (2+ classes).
  * **30-Second 1-Question Quick Check:** Broadcasts a single sanity-check MCQ over SSE and compares **Perceived Clarity** vs. **Verified Understanding** in the final report.
  * **Context-Aware Lecture Presets & Auto-Rules:** Supports `Normal Lecture`, `Live Coding / Demo`, and `Exam Revision` presets, plus optional Auto Pause Nudge, Auto-Push Study Card, and 1-Click Copy Class Summary.
  * **10-Second Split-Screen Interactive Demo:** Built directly into `/` via **Try Live Demo** for instant evaluation of the 7s Undo Ring and No-Shaming Shield.
* **Google Services Integrated:**
  1. **Google Gemini API (`@google/genai`):** Generates Private AI Topic Mastery Cards, Quick Check questions, and the 4-Minute Next-Class Recap Plan using `gemini-2.5-flash` with an 8s timeout and deterministic curated fallback if `GEMINI_API_KEY` is unset or slow.
  2. **Google Fonts (`next/font/google`):** Self-hosted `Plus Jakarta Sans` & `JetBrains Mono`.
  3. **Google Calendar Integration:** One-click deep link to schedule the 4-Minute Next-Class Recap Reminder directly in Google Calendar.
* **Testing:** Vitest (`tests/privacy-shield.test.ts`, `tests/session-engine.test.ts`, `tests/api-routes.test.ts`, `tests/ecc-features.test.ts`, `tests/auth-and-stream.test.ts`, `tests/resilience-and-routes.test.ts` — 22 tests passing).

---

## 6. Hidden Demo Admin Mode & Security Notes
* **No fake buttons on Teacher Dashboard:** The Teacher Command Center and Presenter HUD contain zero simulation controls.
* **Discreet Student Header Access:** On `/join/[code]`, a small top-left **`Demo`** wrench icon opens a password modal backed by `POST /api/demo/auth`.
* **Fail-Closed Auth:** The server reads `process.env.DEMO_ADMIN_PASSWORD` strictly on the backend (never hardcoded in source files or committed `.env` files), verifies using `crypto.timingSafeEqual`, enforces a sliding-window IP rate limiter (`429` after repeated failures), and issues an `HttpOnly`, `SameSite=Strict`, HMAC-signed cookie. Unauthorized requests return HTTP `401` with `"Unable to access — Only for authorized people."`.

---

## 7. Running Locally & Environment Setup

### Prerequisites
* Node.js 20+ (LTS) and npm

### Step-by-Step Local Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create `.env.local` (never commit this file):**
   ```env
   DEMO_ADMIN_PASSWORD=your_secure_demo_admin_password
   GEMINI_API_KEY=your_optional_google_gemini_api_key
   SESSION_SIGNING_SECRET=replace_with_a_long_random_secret_string
   ```
3. **Run verification checks:**
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```
4. **Start the development or production server:**
   ```bash
   npm run dev
   # or production:
   npm run build && npm run start
   ```
   Open `http://localhost:3000`.

---

## 8. Deploying Live on Render (Free Web Service)
Because PulseClass+ uses live **Server-Sent Events (SSE)** for real-time multi-device QR sync, deploying as a persistent Node web service on **Render** works out of the box via the included `render.yaml`:
1. Push your single `main` branch to GitHub (`Public`, `< 10 MB`).
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**) and connect `https://github.com/Harshacore/PromptWars-X-ABC-NMIET`.
3. Render automatically reads `render.yaml` (`buildCommand: npm ci --include=dev && npm run build`, `startCommand: npm run start`, `healthCheckPath: /api/health`).
4. In Render **Environment Variables**, set:
   * `DEMO_ADMIN_PASSWORD` = *(set your strong secret password for the hidden Demo Admin drawer)*
   * `GEMINI_API_KEY` = *(your Gemini API key, optional — curated fallback works seamlessly without it)*
5. Click **Deploy**, wait for the green `Live` badge, and test your public `https://` URL on both desktop and phone!

---

## 9. Assumptions & Limitations
* Active live classroom state is optimized for single-instance real-time speed (`Map`/`Set` in-memory + disk persistence for Multi-Class Trend history in `data/pulseclass-trends.json`). For multi-region horizontal scaling across multiple containers, backing `SessionStore` with Redis Pub/Sub would be the next step.
* Standard textbook recommendations list authentic textbook titles, authors, and chapter topics without fabricating specific page numbers across varying editions.
* Document Picture-in-Picture floating HUD uses native Chromium Document PiP when available and gracefully falls back to a compact popup window in other browsers.
