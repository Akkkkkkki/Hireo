# Hireo — Production Readiness Assessment & Task Backlog

> **Date:** 2026-03-29
> **Scope:** Small-group production use (friends preparing for job interviews)
> **Current state:** Functional prototype (Vite + React SPA, Gemini-only, no persistence, no auth)

---

## Table of Contents

1. [Current State Summary](#1-current-state-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Feature-by-Feature Assessment](#3-feature-by-feature-assessment)
4. [Critical Gaps for Production](#4-critical-gaps-for-production)
5. [Task Backlog](#5-task-backlog)
6. [Recommended Execution Order](#6-recommended-execution-order)

---

## 1. Current State Summary

### What exists today

Hireo is an **interview preparation SPA** built with Vite 6 + React 19 + TypeScript. It uses the **Google Gemini API** exclusively for all AI features (research, question generation, answer evaluation, TTS, and live voice interviews). The UI is polished with Tailwind CSS (CDN) and Lucide icons.

### What works

| Feature | Status | Notes |
|---------|--------|-------|
| Onboarding (company/role/resume input) | Working | Clean form, validates required fields |
| Deep Research (company analysis + gap analysis) | Working | Gemini w/ Google Search grounding |
| Question Bank (generate, filter, delete) | Working | Stage/type/count filters |
| Q&A Drills (Deep Dive + Mock Interview) | Working | Mic recording, TTS, per-answer feedback |
| Live Interview (Gemini Live voice) | Working* | Uses preview model, some audio lifecycle issues |
| Multi-application support | Working | Switch between targets in sidebar |

### What is completely missing

- **No persistence** — all data lost on page refresh
- **No authentication** — no user accounts
- **No backend/server** — API key exposed in client bundle
- **No database** — despite Supabase being available
- **No mobile navigation** for Question Bank & Q&A Drills tabs
- **No error boundaries** — unhandled errors crash the entire app
- **No tests, linting, or CI/CD**

### Build status

- `tsc --noEmit`: **Passes** (0 errors)
- `vite build`: **Passes** (557 KB bundle, single chunk)
- `npm install`: **Clean** (0 vulnerabilities)

---

## 2. Architecture Overview

### Current architecture (prototype)

```
Browser (SPA)
├── index.html (Tailwind CDN, Google Fonts)
├── index.tsx → App.tsx (all state in useState)
├── components/
│   ├── Onboarding.tsx      — form collection
│   ├── Research.tsx         — deep research display
│   ├── Preparation.tsx      — question bank UI
│   ├── PracticeSession.tsx  — Q&A drills (mic + eval)
│   └── LiveInterview.tsx    — Gemini Live voice
├── services/gemini.ts       — all Gemini API calls
└── types.ts                 — shared TypeScript interfaces
```

**Key limitation:** The Gemini API key is injected into the client bundle at build time via `vite.config.ts` `define`. Anyone inspecting the built JS can extract it.

### Target architecture (production)

```
Browser (Next.js or Vite SPA)
│
├── Supabase Auth (login/signup)
├── Supabase Database (persist applications, research, questions, answers)
├── API Layer / Server Actions (proxy Gemini calls, protect API key)
│   ├── /api/research
│   ├── /api/questions
│   ├── /api/evaluate
│   └── /api/live-session (WebSocket proxy or token exchange)
└── Gemini API (server-side only)
```

---

## 3. Feature-by-Feature Assessment

### 3.1 Onboarding (`components/Onboarding.tsx`)

**Status: 90% complete**

- Clean, well-structured form
- Supports creating multiple applications
- Cancel button when not first app

**Issues:**
- Label says "Job Description / Posting Link" implying URL support, but **URLs are not fetched** — only raw text is used
- No form validation feedback (e.g., resume too short)
- Experience level options use display text as value (e.g., "Mid-Level (3-5 years)") instead of clean enum values

### 3.2 Deep Research (`components/Research.tsx` + `services/gemini.ts`)

**Status: 85% complete**

- Auto-triggers on first mount (nice UX)
- Gap analysis with SVG gauge, missing keywords, strategic pivots
- Core values, industry context, interview process timeline
- Recent headlines from grounding metadata
- Retry on error

**Issues:**
- Loading text says "scanning Glassdoor" — **misleading**, it uses Gemini's web search, not direct scraping
- `useEffect` depends on `[app.id]` but reads `loading` and `error` — potential stale closure (low risk, but lint-unfriendly)
- No loading skeleton or progress indication beyond spinner
- Research results not cached — re-running overwrites previous data with no comparison

### 3.3 Question Bank (`components/Preparation.tsx`)

**Status: 80% complete**

- Generator with stage/type/count filters
- Auto-batch mode (10 questions)
- Compact list view with expand/collapse
- Delete individual questions
- Shows practice history inline

**Issues:**
- **No user-facing error state** on generation failure (`console.error` only)
- Generator state (`genStage`) is initialized from the first interview stage on mount but **not re-initialized when switching apps** (component not keyed by `app.id` for this state)
- No bulk operations (select all, delete selected)
- No way to manually add/edit questions
- No search within questions

### 3.4 Q&A Drills (`components/PracticeSession.tsx`)

**Status: 75% complete**

- Two modes: Deep Dive (per-question feedback) and Mock Interview (holistic report)
- Recording with MediaRecorder, evaluation via Gemini
- TTS question playback
- Session/question timers
- Notes per question
- Detailed metrics display (clarity, relevance, structure, completeness)

**Issues:**
- **Audio format mismatch**: Records as `audio/webm` but sends to Gemini as `audio/wav` — may cause decode failures
- Mock interview allows skipping questions without recording, yielding **empty holistic summary**
- `NodeJS.Timeout` type used in browser (works with `@types/node` but semantically incorrect)
- No way to re-record an answer (must move forward)
- No way to select specific questions for a session (always uses entire bank)
- `finishSession` sets `analyzing=true` then immediately `setSessionMode('SUMMARY')` and `setAnalyzing(false)` — the holistic feedback `await` is inside a conditional, so `analyzing` can flicker or show incomplete state
- Audio player not cleaned up properly on unmount

### 3.5 Live Interview (`components/LiveInterview.tsx`)

**Status: 70% complete — most experimental**

- Gemini Live connection with mic capture and audio playback
- System instruction contextualizes the interviewer persona
- Mute/unmute and disconnect controls
- Canvas-based visualizer (simple pulsing orb)
- Handles interruptions (stops scheduled audio sources)

**Issues:**
- **Stale closure on `isMuted`**: `processor.onaudioprocess` captures initial `isMuted` value — toggling mute has no effect until reconnect
- **Resource leak**: `inputCtx` (16kHz AudioContext) is never closed in `disconnectSession`
- Uses **`ScriptProcessorNode`** (deprecated Web Audio API) — should migrate to `AudioWorklet`
- Model ID `gemini-2.5-flash-native-audio-preview-09-2025` is a **preview model** — may be removed or rate-limited without notice
- No session transcript or feedback after disconnect
- No reconnection logic on drop
- No visual feedback for who is speaking (user vs AI)

### 3.6 App Shell & Navigation (`App.tsx`)

**Status: 85% complete**

- Desktop sidebar with app switcher
- Mobile header (simplified)

**Issues:**
- Mobile header **only shows Research and Live Interview** — Question Bank and Q&A Drills are inaccessible on mobile
- `if (!currentApp) return null` can produce a **blank screen**
- No routing — browser back/forward buttons do nothing
- No loading state between views

---

## 4. Critical Gaps for Production

### P0 — Must fix before any real use

| # | Gap | Impact | Effort |
|---|-----|--------|--------|
| P0-1 | **No data persistence** — refresh = total data loss | Users lose all research, questions, and practice history | Supabase tables + CRUD operations |
| P0-2 | **API key exposed in client bundle** | Anyone can steal the Gemini key and rack up charges | Move AI calls to server-side API routes |
| P0-3 | **No authentication** | No way to identify users or protect their data | Supabase Auth integration |
| P0-4 | **Audio format mismatch** (webm recorded, wav declared) | Answer evaluation may fail or produce poor results | Fix MIME type in evaluateAnswer |
| P0-5 | **Stale mute closure in Live Interview** | Mute button doesn't actually mute | Use ref for isMuted |

### P1 — Important for usable product

| # | Gap | Impact | Effort |
|---|-----|--------|--------|
| P1-1 | **No error boundaries** | Single component error crashes entire app | Add React error boundaries |
| P1-2 | **Mobile navigation incomplete** | 2 of 4 tabs inaccessible on mobile | Add all tabs to mobile header |
| P1-3 | **No loading/error states in Question Bank** | Users confused when generation fails silently | Add error state UI |
| P1-4 | **Live Interview resource leaks** | Memory leaks, zombie audio contexts | Fix disconnectSession cleanup |
| P1-5 | **Branding inconsistency** | `<title>` says "AcePrep AI" instead of "Hireo" | Fix index.html title |
| P1-6 | **No question selection for practice** | Must practice entire bank or nothing | Add question picker for sessions |
| P1-7 | **ScriptProcessorNode deprecated** | May break in future browser updates | Migrate to AudioWorklet |

### P2 — Nice to have for good UX

| # | Gap | Impact | Effort |
|---|-----|--------|--------|
| P2-1 | **No URL fetching for JD** | Users must manually paste JD text | Add URL scraping/parsing |
| P2-2 | **Tailwind via CDN** | Larger page load, no tree-shaking, no customization | Install Tailwind locally |
| P2-3 | **No code splitting** | 557KB single bundle | Add lazy imports |
| P2-4 | **No re-record in practice** | Must proceed even with bad take | Allow re-recording |
| P2-5 | **No session transcript for Live Interview** | Interview practice is ephemeral | Store transcript + provide summary |
| P2-6 | **Import map in index.html** | Potentially conflicts with Vite resolution | Remove import map |
| P2-7 | **No search/bulk ops in Question Bank** | Hard to manage large question sets | Add search and bulk delete |

---

## 5. Task Backlog

### Epic 1: Foundation — Migrate to Next.js + Supabase

> **Why:** The current Vite SPA cannot safely host API keys, has no server layer, and has no persistence. Next.js provides API routes, SSR, and a natural integration path with Supabase.

#### Task 1.1: Scaffold Next.js project with existing components
- Initialize Next.js 15 (App Router) with TypeScript
- Install Tailwind CSS locally (replace CDN)
- Migrate existing components into `src/components/`
- Set up path aliases (`@/`)
- Port `App.tsx` state management to page layouts
- Verify all existing UI renders correctly

#### Task 1.2: Set up Supabase Auth
- Install `@supabase/supabase-js` and `@supabase/ssr`
- Create Supabase client utilities (browser + server)
- Build login/signup pages (email + password, or magic link)
- Add auth middleware to protect dashboard routes
- Add user profile to sidebar (name, avatar, logout)

#### Task 1.3: Design and create database schema
- Create tables:
  - `profiles` (user metadata)
  - `applications` (company, role, experience_level, resume_text, job_description)
  - `research_data` (FK to applications, JSON blob or normalized columns)
  - `questions` (FK to applications, all question fields)
  - `answers` (FK to questions, feedback, score, metrics, audio_url)
  - `practice_sessions` (FK to applications, mode, duration, holistic_feedback)
- Set up Row Level Security (RLS) policies so users can only access their own data
- Create indexes for common queries

#### Task 1.4: Implement data persistence layer
- Replace in-memory state with Supabase queries
- Save applications on creation
- Save research data on completion
- Save questions on generation/deletion
- Save answers on evaluation
- Save practice sessions and holistic feedback
- Add loading states for all data fetching
- Handle optimistic updates where appropriate

#### Task 1.5: Move AI calls to server-side API routes
- Create API routes:
  - `POST /api/research` — deep research
  - `POST /api/questions/generate` — question generation
  - `POST /api/evaluate` — answer evaluation
  - `POST /api/tts` — text-to-speech
  - `POST /api/feedback` — holistic feedback
- Move Gemini API key to server environment only
- Add request validation and rate limiting
- Handle errors gracefully and return structured responses

### Epic 2: Fix Critical Bugs

#### Task 2.1: Fix audio format mismatch in Q&A Drills
- Change MIME type from `audio/wav` to `audio/webm` in `evaluateAnswer` call
- Or convert webm to wav before sending (less preferred)
- Test with actual recordings to verify Gemini accepts the format

#### Task 2.2: Fix stale mute closure in Live Interview
- Replace `isMuted` state with a `useRef` for the audio processor callback
- Ensure toggling mute immediately stops/resumes audio capture

#### Task 2.3: Fix Live Interview resource cleanup
- Close the 16kHz `inputCtx` in `disconnectSession`
- Ensure all AudioContext instances are properly closed
- Clean up animation frame on unmount

#### Task 2.4: Fix branding — title "AcePrep AI" → "Hireo"
- Update `<title>` in `index.html` (or `layout.tsx` after Next.js migration)
- Audit for any other "AcePrep" references

#### Task 2.5: Fix blank screen when no currentApp
- Show a proper empty state or redirect to onboarding
- Add error boundary around dashboard

### Epic 3: UX Improvements

#### Task 3.1: Complete mobile navigation
- Add Question Bank and Q&A Drills to mobile header
- Consider bottom navigation bar pattern for mobile
- Test all features at mobile breakpoints

#### Task 3.2: Add error states to Question Bank generation
- Add error state UI (not just console.error)
- Show toast/banner on failure with retry option
- Add loading skeleton during generation

#### Task 3.3: Add question selection for practice sessions
- Allow users to pick specific questions for a session
- Support "select all in stage" / "select by difficulty"
- Show selected count before starting

#### Task 3.4: Add re-record capability in practice
- Allow re-recording the current answer before moving to next
- Show comparison with previous attempt

#### Task 3.5: Improve practice session flow
- Prevent finishing mock interview with 0 recorded answers
- Add confirmation dialog before ending session early
- Fix `analyzing` state race condition in `finishSession`

#### Task 3.6: Add URL fetching for job descriptions
- Detect when user pastes a URL in the JD field
- Fetch and extract job description text from the URL
- Fall back gracefully if fetch fails

### Epic 4: Live Interview Polish

#### Task 4.1: Migrate from ScriptProcessorNode to AudioWorklet
- Create AudioWorklet processor for mic capture
- Handle 16kHz resampling properly
- Test cross-browser compatibility

#### Task 4.2: Add session transcript and post-interview summary
- Capture text from Gemini responses during live session
- Display transcript after disconnecting
- Generate AI summary/feedback of the live session

#### Task 4.3: Add speaking indicator
- Show visual distinction between user speaking and AI speaking
- Improve the canvas visualizer (more responsive to actual audio)

#### Task 4.4: Add reconnection logic
- Detect connection drops
- Auto-reconnect with backoff
- Preserve session context on reconnect

### Epic 5: Production Hardening

#### Task 5.1: Add React error boundaries
- Wrap each major section (Research, Questions, Practice, Live) in error boundaries
- Show friendly error UI with retry options
- Log errors to console or future monitoring service

#### Task 5.2: Install Tailwind locally
- Remove CDN script from index.html
- Install `tailwindcss`, `postcss`, `autoprefixer`
- Configure `tailwind.config.ts` with custom theme
- Verify all existing styles still work

#### Task 5.3: Add code splitting
- Lazy-load each dashboard tab component
- Add Suspense boundaries with loading fallbacks
- Reduce initial bundle below 200KB

#### Task 5.4: Remove import map from index.html
- Delete the `<script type="importmap">` block
- Verify Vite/Next.js resolves all imports correctly

#### Task 5.5: Add basic rate limiting
- Limit AI API calls per user (e.g., 50 research/day, 200 questions/day)
- Show usage info to users
- Prevent accidental infinite loops or rapid-fire requests

#### Task 5.6: Add ESLint + Prettier
- Install and configure ESLint with React/TypeScript rules
- Install Prettier for consistent formatting
- Fix all existing lint issues
- Add pre-commit hook or CI check

#### Task 5.7: Add environment variable validation
- Validate all required env vars on startup
- Show clear error messages if missing
- Document required variables in `.env.example`

### Epic 6: Deployment

#### Task 6.1: Set up Vercel deployment
- Connect GitHub repo to Vercel
- Configure environment variables
- Set up preview deployments for PRs
- Configure custom domain (optional)

#### Task 6.2: Set up basic monitoring
- Add Vercel Analytics or a lightweight alternative
- Monitor API route response times
- Track error rates

---

## 6. Recommended Execution Order

The backlog is structured for maximum incremental value. Each phase produces a usable improvement.

### Phase 1: Critical Fixes (can be done on current Vite stack)
1. Task 2.4 — Fix branding
2. Task 2.1 — Fix audio format mismatch
3. Task 2.2 — Fix stale mute closure
4. Task 2.3 — Fix Live Interview resource cleanup
5. Task 2.5 — Fix blank screen edge case
6. Task 3.1 — Complete mobile navigation
7. Task 3.2 — Add error states to Question Bank
8. Task 5.4 — Remove import map

### Phase 2: Next.js Migration + Auth + Persistence
1. Task 1.1 — Scaffold Next.js project
2. Task 5.2 — Install Tailwind locally (as part of migration)
3. Task 1.2 — Set up Supabase Auth
4. Task 1.3 — Design and create database schema
5. Task 1.4 — Implement data persistence
6. Task 1.5 — Move AI calls to server-side API routes
7. Task 5.1 — Add React error boundaries
8. Task 5.7 — Add environment variable validation

### Phase 3: UX Polish
1. Task 3.3 — Question selection for practice
2. Task 3.4 — Re-record capability
3. Task 3.5 — Improve practice session flow
4. Task 3.6 — URL fetching for JD
5. Task 5.3 — Code splitting

### Phase 4: Live Interview Upgrades
1. Task 4.1 — AudioWorklet migration
2. Task 4.2 — Session transcript
3. Task 4.3 — Speaking indicator
4. Task 4.4 — Reconnection logic

### Phase 5: Deploy & Monitor
1. Task 6.1 — Vercel deployment
2. Task 5.5 — Rate limiting
3. Task 5.6 — ESLint + Prettier
4. Task 6.2 — Basic monitoring

---

*This document serves as the living backlog for the Hireo project. Update task statuses as work progresses.*
