<div align="center">

# LabLuyen — AI-Powered EdTech Web

**An exam-prep platform for Vietnamese high-school Mathematics, Physics, Chemistry, Biology and English: topic-based question bank, timed mock exams, AI quiz generation from any document, an AI tutor, live multiplayer quiz battles, and gamified study progress.**

Next.js 16 • React 19 • TypeScript • Gemini • Firebase Auth • Upstash Redis

[![Live Demo](https://img.shields.io/badge/Live%20Demo-labluyen.vercel.app-000000?style=flat-square&logo=vercel&logoColor=white)](https://labluyen.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vercel AI SDK](https://img.shields.io/badge/Vercel%20AI%20SDK-7-000000?style=flat-square&logo=vercel&logoColor=white)](https://ai-sdk.dev/)
[![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/docs/auth)
[![Upstash](https://img.shields.io/badge/Upstash-Redis-00E9A3?style=flat-square&logo=upstash&logoColor=black)](https://upstash.com/)
[![Status](https://img.shields.io/badge/Status-Beta-F59E0B?style=flat-square)](#9-scope-limitations--caveats)
[![License](https://img.shields.io/badge/License-MIT-16A34A?style=flat-square)](#12-license)

[🌐 Live Demo](https://labluyen.vercel.app/) • [✨ Features](#2-features) • [🏗️ Architecture](#3-system-architecture) • [🚀 Quick Start](#6-quick-start) • [🔐 Security](#8-security--reliability-design) • [⚠️ Limitations](#9-scope-limitations--caveats)

</div>

---

## 1. Overview

LabLuyen (*Lab* + *Luyện* — "practice") is a Vietnamese-language web app built for the THPT national exam. It serves three audiences with one product:

| Audience | What they get |
| :--- | :--- |
| **Students** | Topic-based practice with explanations, timed mock exams scored on a 10-point scale, an AI tutor for any question, streaks / XP / badges, and live battles with classmates. |
| **Teachers** | Quizzes generated in minutes from a PDF, Word or PowerPoint file, an article link, a YouTube video or pasted text; live in-class quiz rooms with a real-time leaderboard; class-level statistics showing which topics students get wrong; printable exam papers. |
| **Self-study groups & parents** | Attempt history, study streaks and shared battle rooms — free, with no login required to start. |

**Design goals**

1. **Low friction** — guests can practise, take mock exams and join live rooms immediately; sign-in separates progress per account and syncs it through Firestore.
2. **Graceful degradation** — every external dependency (Gemini, Firebase, Redis, AI Gateway) is optional; features that lack configuration fail with a clear, localized message instead of breaking the app (see §6.3).
3. **Safe handling of untrusted input** — uploaded files, URLs and document text are treated as data, never as instructions (see §8).

> **Product language.** The user interface and AI prompts are in Vietnamese. This README is written in English for the wider developer audience.

---

## 2. Features

### 2.1 Learning

| Feature | Details |
| :--- | :--- |
| **Question bank** | Mathematics, Physics, Chemistry, Biology and English for grades 10–12, organized by grade → topic → difficulty. **433 questions across 50 topics** and **8 mock exams** ship with the repository. |
| **Four question types** | Multiple choice (A–D), True/False with four statements a–d, Short answer (numeric answers accept integers, negatives and decimals with `,` or `.`), and **Drag & drop** matching (5 slots plus distractor chips). Exam sections (Part I, II, …) appear only for the types an exam actually contains. |
| **Shared passages** | Reading and Cloze-test questions share one passage (`passageId`). In exams the passage is pinned in a left column on wide screens (own scrollbar) and shown as a collapsible box plus a floating “Đoạn văn” button on small screens. Review, practice and printed exports show the passage too. |
| **Math rendering** | Formulas written as `$...$` (inline) or `$$...$$` (block) render with KaTeX in questions, options, statements, explanations, the AI tutor chat, live quizzes and AI quizzes. |
| **Three difficulty levels** | Easy (*Nhận biết*), Medium (*Thông hiểu*), Hard (*Vận dụng*). Practice sessions can filter by type and level. |
| **Timed mock exams** | Countdown timer, per-exam duration (45 / 50 / 90 min in the bundled exams), result page with 10-point score and per-topic breakdown. |
| **Exam-style grading** | True/False questions use the official partial-credit scheme: 1 / 2 / 3 / 4 correct statements → **0.10 / 0.25 / 0.50 / 1.00** of the question's marks. |
| **AI tutor** | A chat panel attached to each question. The prompt carries subject, grade, topic, question, options, the correct answer, the student's answer and the stored explanation, and asks for step-by-step Vietnamese explanations. |
| **Attempt history** | Every attempt is stored and can be reviewed at `#/history` and `#/result/<id>`. |

### 2.2 AI Quiz Generator

Turn teaching material into a ready-to-use quiz, summary and key-point list.

| Source | Supported input | Handling |
| :--- | :--- | :--- |
| **File** | `.pdf`, `.docx`, `.pptx` (≤ 4 MB) | PDF is passed to the model natively. DOCX/PPTX text is extracted server-side from the OOXML (PowerPoint speaker notes included). Legacy `.doc` / `.ppt` are rejected with guidance. |
| **Article link** | Public `http(s)` page | Fetched through an SSRF-hardened client, main content extracted from `<article>` / `<main>`. |
| **YouTube** | `youtube.com`, `youtu.be`, Shorts, embeds | URL is normalized and passed to the model as a video input. |
| **Pasted text** | Free text (200 – 60,000 chars) | Cleaned and passed as a delimited document block. |

**Options:** subject (Math / Physics / Chemistry / Biology / English / General), grade 10–12, **3–20 questions**, difficulty (mixed ≈ 40 % easy / 40 % medium / 20 % hard, or a fixed level) and question types.

**Output:** title, a 4–6 sentence summary, 5–8 key points, and questions tagged with a consistent *topic* (3–8 topics per quiz) so results can be aggregated by chapter. Quizzes (up to 20 per account) are kept in the browser, can be practised like bank questions, and exported as an exam paper.

### 2.3 Live Quiz Battles

A Kahoot-style experience designed for classrooms.

- The host creates a room (title, 8–90 s per question, up to 40 multiple-choice questions) and receives a **6-digit join code**; students join from their phones — up to **200 players** per room.
- **Speed-based scoring:** `points = round(1000 × (1 − 0.5 × elapsed / timeLimit))` for a correct answer, plus a **streak bonus of +50 per consecutive correct answer (capped at 5)**.
- The question ends when time expires or when every player has answered; the reveal shows the correct answer, the explanation, the distribution of choices (A/B/C/D) and a leaderboard.
- Ties are broken by total answer time, then by join time. Rooms expire automatically after **6 hours**.
- **Advanced options (all opt-in when creating a room; old clients keep working unchanged):** *True/False* (`judge`) questions built from each statement of a bank True/False question; **power-ups** (double points if correct, 50:50, shield that keeps the streak — one of each per player per match, decided by the server); **teams** (2–4, team score = *average* of members); **floating reactions** (4 fixed emoji, rate-limited); and lighter polling (`?v=` → `{unchanged:true}`).

### 2.4 Statistics

- **Personal mode:** accuracy by topic and difficulty, plus "review these topics first" recommendations.
- **Class mode (teacher):** students export a `labluyen-results` JSON file; the teacher imports several files to see class-wide weak topics, hardest questions and students who need support. A built-in sample of 14 simulated students lets teachers explore the view before importing real data.

### 2.5 Gamification

| Mechanic | Rule |
| :--- | :--- |
| **XP** | +10 finishing a practice session · +40 finishing a mock exam · +5 per fully correct question · +20 / +40 for ≥ 80 % / 100 % accuracy · +15 to +45 for the first study of a streak day · +30 for joining a live match (plus rank bonuses). |
| **Level** | `level = ⌊√(XP / 60)⌋ + 1` (the XP threshold for level *n* is `60·(n−1)²`), with ten themed rank titles from *Tân binh phòng thí nghiệm* to *Huyền thoại khoa học*. |
| **Streaks** | One completed activity per calendar day keeps the streak; missing a day resets it. |
| **Badges** | 18 badges, including *Bước đầu tiên*, 3/7/30-day streaks, 50 / 300 correct answers, *Điểm tuyệt đối* (10/10), *Tam giác khoa học* (all three subjects), live-battle badges, and *Cú đêm* / *Chim sớm* for night and early sessions. |

### 2.6 Exam Export

Build a printable paper from any question set: choose the number of questions and whether to shuffle; questions are grouped by type into Roman-numeral parts. Output as **PDF (via the browser print dialog)** or **Word `.doc`**. Drag-and-drop chips use a seeded shuffle, so the same question always renders in the same order.

---

## 3. System Architecture

```text
                                  Browser (static SPA, hash routing)
+-------------------------------------------------------------------------------------+
| index.html  ->  config.js, data.js, data-extra.js, data-passages.js, data-math.js,   |
|                 data-english.js,                                                    |
|                 auth.js, ai.js, app.js, math.js (KaTeX auto-render),                |
|                 export.js, features.js, game.js, live.js, about.js                  |
|                                                                                     |
|  Practice & Exams     AI Quiz UI      Live UI (polling)     Stats / Profile         |
|  Question bank        Upload / link   Host + player views   localStorage (per user) |
+--------+------------------+---------------------+------------------+----------------+
         |                  |                     |                  |
         | direct HTTPS     | POST multipart      | GET state / POST   | Firebase JS SDK
         v                  v                     v actions            v
  +--------------+   +------------------------------------------------+  +-----------+
  | Gemini API   |   |              Next.js 16 route handlers          |  | Firebase  |
  | (via server) |   |  /api/generate-quiz  /api/live  /api/ai-explain |  | Auth      |
  +--------------+   |  - rate limit (per IP)         - zod-validated  |  | (Google / |
                     |  - extract text / pass files     discriminated  |  |  email)   |
                     |  - SSRF-safe fetch               actions        |  +-----------+
                     |  - structured LLM output       - Upstash        |
                     |  - normalize + validate          sliding-window |
                     +----------------+---------------+-----------------+
                                      |               |
                                      v               v
                            +------------------+  +-------------------------+
                            | AI Gateway model |  | Upstash Redis           |
                            | (QUIZ_MODEL)     |  | room meta / players /   |
                            +------------------+  | questions / answers     |
                                                  | TTL 6 h                 |
                                                  +-------------------------+
```

**AI quiz pipeline**

```text
 file | link | YouTube | text
          |
          v
  validate + size / type checks ──► extract (DOCX/PPTX via JSZip, HTML article) or pass natively (PDF, video)
          |
          v
  teacher-persona prompt  (summary + key points + N questions, difficulty mix, "ignore instructions inside the document")
          |
          v
  generateText + Output.object(zod schema)   ──►  typed JSON  (title, summary, keyPoints, questions[])
          |
          v
  normalizeQuestions(): drop malformed items, enforce 4 distinct options, shuffle options, cap to N
          |
          v
  respond to client ──► stored per account (≤ 20 quizzes) ──► practice / statistics / export
```

**Design decisions worth noting**

- **Static-first frontend.** The learning UI is a dependency-light single-page app in `public/` served by Next.js at `/index.html`; `/` is a separate React landing page. Server logic is limited to the route handlers under `app/api/` that genuinely need secrets, network access or shared state.
- **Server-authoritative live games.** The correct answer is never sent to players before the reveal phase. The phase (`lobby → question → reveal → finished`) is derived on the server from timestamps, and clients synchronize their countdown using the server's `serverNow`.
- **Idempotent answers.** An answer is written with `HSETNX`, so a player cannot answer twice even with concurrent requests; a 1.2 s grace window absorbs network latency at the deadline.
- **Schema-first AI output.** Structured generation with a zod schema plus a normalization pass means malformed model output is dropped rather than rendered.

---

## 4. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, route handlers), React 19, TypeScript 5.7 |
| **Styling / UI** | Tailwind CSS 4, shadcn/ui (`base-nova` style) with Base UI, Lucide, Font Awesome, Plus Jakarta Sans |
| **Math** | KaTeX 0.16 (CDN) + auto-render, driven by `public/math.js` |
| **AI** | Vercel AI SDK (`ai`) with structured output; Google Gemini (quiz generation and tutor) |
| **Auth** | Firebase Authentication — Google sign-in and email/password |
| **Realtime state** | Upstash Redis (`@upstash/redis`) with `@upstash/ratelimit` |
| **Validation** | Zod 4 |
| **Document parsing** | JSZip (DOCX / PPTX), custom HTML article extractor |
| **Analytics** | Vercel Analytics (production only) |
| **Package manager** | pnpm |

---

## 5. Repository Structure

```text
.
├── app/
│   ├── api/
│   │   ├── generate-quiz/route.ts   # AI quiz generation (multipart upload / link / YouTube / text)
│   │   ├── live/route.ts            # Live battle API (create, join, start, next, end, answer, state)
│   │   ├── ai-explain/route.ts      # AI tutor proxy (Gemini; optional level / suggestions / SSE streaming)
│   │   ├── ai-plan/route.ts         # Optional AI rewrite of the study plan (validated, falls back to rules)
│   │   ├── admin/analytics/         # Admin API (login/logout, summary, facets, export) — cookie-protected
│   │   └── analytics/               # Learning analytics API (writes to Supabase via the service role key)
│   │       ├── identify/route.ts    #   upsert learner profile / referral source
│   │       ├── session/route.ts     #   start | complete | abandon a study session (sendBeacon-friendly)
│   │       ├── attempts/route.ts    #   save question attempts + SM-2 spaced-repetition schedule
│   │       ├── due-review/route.ts  #   POST: question ids that are due for spaced review
│   │       └── ai-feedback/route.ts #   👍 / 👎 rating of an AI answer
│   ├── globals.css                  # Tailwind + design tokens
│   ├── admin/analytics/             # /admin/analytics dashboard (server page + client login form & dashboard)
│   ├── layout.tsx                   # Root layout, metadata, analytics
│   ├── landing.css                  # Landing page styles
│   └── page.tsx                     # React landing page (`/`); links into the SPA at /index.html#/…
├── components/landing/              # Landing page sections
├── components/ui/button.tsx         # shadcn/ui primitives
├── lib/
│   ├── supabase/server.ts           # Server-only Supabase client (service role); returns null when unconfigured
│   ├── analytics/                   # Shared helpers: zod schemas, SM-2, rate limit, HTTP helpers, constants
│   ├── ai/                          # gemini.ts (prompt, REST/SSE/JSON calls, cost), tutor-core.ts + plan-core.ts (pure, tested), plan.ts (zod), topics.generated.ts
│   ├── analytics/                   # (also) rate-limit(-core).ts (Redis + memory fallback), firebase-token.ts + identity.ts (optional ID-token check)
│   ├── admin/                       # Admin auth (HMAC cookie), filters, loaders, aggregation, CSV/JSON export (server-only; types.ts is client-safe)
│   ├── live/engine.ts               # Room state machine, Redis storage, power-ups, teams, reactions, versioned polling
│   ├── live/scoring.ts              # Pure scoring/teams/reaction/version helpers (unit-tested)
│   ├── quiz/
│   │   ├── schema.ts                # Zod schemas + question normalization
│   │   ├── extract.ts               # DOCX / PPTX / HTML extraction, YouTube URL parsing
│   │   ├── safe-fetch.ts            # SSRF-hardened page fetcher
│   │   └── errors.ts                # HttpError
│   └── utils.ts
├── public/                          # Static single-page app
│   ├── index.html                   # App shell and navigation
│   ├── config.js                    # Client-side config (Firebase web app identifiers only)
│   ├── data.js / data-extra.js      # Subject config, exam schema, Physics/Chemistry/Biology questions, mock exams
│   ├── math.js                      # KaTeX auto-render (scans the page and observes new content)
│   ├── data-passages.js             # Shared passage schema (Reading / Cloze) + passageBank
│   ├── data-math.js                 # Mathematics questions (grades 10–12, LaTeX) + 2 exams
│   ├── data-english.js              # English questions (grades 10–12), shared passages, structured explanations + 2 exams
│   ├── app.js                       # Router, practice, exams, grading, history
│   ├── ai.js                        # AI tutor client (calls POST /api/ai-explain; 👍/👎 rating); SSE streaming lives in ai-stream.js (lazy, with tutor.js)
│   ├── analytics.js                 # Analytics client: anon/Firebase user id, referral source, non-blocking API calls, sendBeacon on exit
│   ├── auth.js                      # Firebase Auth wrapper
│   ├── sync.js                      # Firestore sync of progress for signed-in users (local-first, offline queue; rules in firestore.rules)
│   ├── boot.js                      # P8: tiny synchronous bootstrap — registers saved AI-quiz/class questions in bankById, LabExport stub that lazy-loads export.js
│   ├── features.js                  # AI quiz UI + review + statistics (personal / class) — LAZY (route-loaded, P8)
│   ├── game.js                      # XP, levels, streaks, badges (core, synchronous); game-ui.js = quests / weekly / profile UI — LAZY (P8)
│   ├── live.js                      # Live battle UI (host + player) — LAZY (P8)
│   ├── export.js                    # Printable exam builder (PDF / Word) — LAZY behind the LabExport stub in boot.js (P8)
│   ├── about.js                     # Product introduction page — LAZY (P8)
│   ├── privacy.js                   # P8: #/privacy — what is stored on the device / sent to servers (technical DRAFT, needs legal review) — LAZY
│   ├── p7.js / p7.css               # P7 core (profile, marks, mistakes, cards, tools helpers) + styles — lazy
│   ├── today.js · mistakes.js · study.js · backup.js · builder.js · tools.js · data-elements.js · cards.js · plan.js · tutor.js   # P7 modules, all lazy-loaded by route
│   └── style.css
├── supabase/migrations/             # SQL to run in the Supabase SQL Editor, in order: 001, 002, 003, 004 (004 renames legacy tables/columns to the handover names)
├── docs/SUPABASE_SETUP.md           # Step-by-step Supabase + deployment guide (Vietnamese)
├── docs/DEPLOY.md · CSP.md · PERF-BASELINE.md · COVERAGE.md · CONTENT-GUIDE.md · QA-THIET-BI-THAT.md · CHANGELOG-P8.md   # P8 docs (Vietnamese)
├── scripts/audit-security.mjs       # `pnpm audit:security` — no server secret may reach the client
├── scripts/measure-js.mjs           # P8: synchronous-JS gzip budget (`pnpm perf:js`)
├── scripts/validate-questions.mjs   # P8: question-bank validator (`pnpm validate:questions`; CI fails on errors) — rules in scripts/lib/question-validator.mjs
├── scripts/coverage-report.mjs      # P8: generates docs/COVERAGE.md (`pnpm coverage`, `pnpm coverage:check`)
├── scripts/merge-drafts.mjs         # P8: turns REVIEWED drafts into public/data-reviewed.js (drafts are never merged)
├── content-drafts/                  # P8: AI-written DRAFT questions (46) — not loaded by the app; every one needs a teacher's review (docs/CONTENT-GUIDE.md)
├── e2e/ · playwright.config.mjs     # P8: Playwright tests (routes, lazy loading/offline, flows, touch drag, focus, privacy, axe a11y, CSP) — `pnpm e2e`
├── tests/                           # `node --test` (grading golden, SM-2, game, plan, Live engine on a fake Redis, SSRF, JWT, rate limit…)
├── .github/workflows/ci.yml         # install → css → topics → question validator → coverage → JS budget → audit → tsc → test → build; plus an e2e job
├── .env.example                     # Server environment variables (each one documented)
├── next.config.mjs                  # Security headers, CSP (Report-Only by default; `CSP_ENFORCE=1` enforces — see docs/CSP.md)
├── package.json
└── pnpm-lock.yaml
```

**Client routes** (hash-based): `#/` · `#/bank` · `#/practice/<subject>/<grade>/<topic>` · `#/exams` · `#/take` · `#/result/<id>` · `#/history` · `#/ai-quiz` · `#/review` · `#/stats` · `#/profile` · `#/live` · `#/about` · `#/mistakes` · `#/flashcards` · `#/plan` · `#/builder` · `#/exam-share/<token>` · `#/privacy` (P8, lazy)

**localStorage keys** (per account `<uid>` or `guest`): `labluyen_history_<uid>` (≤200 attempts) · `labluyen_game_<uid>` · `labluyen_profile_<uid>` · `labluyen_mistakes_<uid>` · `labluyen_marks_<uid>` · `labluyen_cards_<uid>` · `labluyen_plan_<uid>` · `labluyen_custom_exams_<uid>` · `labluyen_tools_<uid>` · `labluyen_aiquiz_<uid>` · `labluyen_class_<uid>`; global: `labluyen_theme`, `labluyen_focus`, `labluyen_fontscale`, `labluyen_tutor`, `labluyen_live_*`, `labluyen_install_prompt`, `labluyen_sw`. All new P7 keys carry `v` and are included in *Profile → Backup*.

---

## 6. Quick Start

### 6.1 Prerequisites

- **Node.js** 22 or newer
- **pnpm** (`npm i -g pnpm`)

### 6.2 Install and run

```bash
git clone https://github.com/lenghiemgiaphu/AI-Powered_EdTech_Web.git
cd AI-Powered_EdTech_Web
pnpm install
pnpm dev
```

Open <http://localhost:3000>. The practice, mock-exam, statistics and gamification features work **without any configuration**.

```bash
pnpm build && pnpm start   # production build (also rebuilds tw.css, topics list and stamps sw.js)
pnpm test                  # node --test "tests/**/*.test.mjs" (Node >= 22; no extra packages needed)
pnpm typecheck             # tsc --noEmit
pnpm build:spa-css:check   # tw.css is up to date?
pnpm topics:check          # lib/ai/topics.generated.ts matches the question bank? (pnpm topics:build to refresh)
pnpm audit:security        # no server secret may reach the client
pnpm count:questions       # real numbers of questions / exams / routes / localStorage keys
pnpm validate:questions    # question-bank validator (also in CI)
pnpm coverage              # regenerate docs/COVERAGE.md  (pnpm coverage:check in CI)
pnpm perf:js               # synchronous JS (gzip) budget of 200 KB (190.5 KB on 2026-12-24)
pnpm e2e:install && pnpm build && pnpm e2e   # Playwright (browser tests; starts `pnpm start` itself)
node content-drafts/_verify.mjs              # recompute the numeric answers of the draft questions
```

### 6.3 Configuration

Each integration is optional and independent:

| Feature | Requires | Behaviour when missing |
| :--- | :--- | :--- |
| **Sign-in** | `firebase` block in `public/config.js` (+ Google and Email/Password providers enabled, your domain in *Authorized domains*) | App runs in guest mode. |
| **AI quiz generator** | AI Gateway access for the model in `QUIZ_MODEL` (default `google/gemini-3.8-flash`) | API returns a clear "AI service not enabled" error. |
| **Live battles** | Upstash Redis REST credentials | API returns a clear "Redis not connected" error. |
| **Learning analytics** | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` and the SQL in `supabase/migrations/` (see [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md)) | `/api/analytics/*` answers `{ ok: false, disabled: true }` and `public/analytics.js` stops calling; learning is unaffected. |
| **AI tutor** | `GEMINI_API_KEY` (+ optional `GEMINI_MODEL`) in **server** env — the browser calls `/api/ai-explain`; no key lives in `public/` | Tutor panel explains that the server has no key (`503 ai/missing-key`). |
| **Admin dashboard** | `ADMIN_ANALYTICS_SECRET` (≥ 12 chars) in server env | `/admin/analytics` shows “not enabled”; admin APIs return 503/401. |

**Server environment variables** (`.env.local`):

```bash
# AI quiz generator (optional override of the default model)
QUIZ_MODEL=google/gemini-3.8-flash

# Learning analytics (Supabase) and server-side AI tutor — see .env.example
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...        # server only, never NEXT_PUBLIC_
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.5-flash-lite
ADMIN_ANALYTICS_SECRET=...           # ≥ 12 chars; protects /admin/analytics and /api/admin/*

# Live battles — either naming scheme is accepted
KV_REST_API_URL=...
KV_REST_API_TOKEN=...
# or
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

**Client configuration** (`public/config.js`):

```js
const config = {
  firebase: {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    appId: "YOUR_FIREBASE_APP_ID",
  },
};
```

> ⚠️ **Never commit secrets.** Everything in `public/` is downloaded by every visitor. The Firebase *web* `apiKey` is a public project identifier, not a secret, so it may live in `config.js`; access is controlled by `firestore.rules`, the *Authorized domains* list and the key's HTTP-referrer restriction in Google Cloud Console. Gemini and Supabase keys are **server environment variables only**. `pnpm audit:security` allows exactly that one Firebase key and fails on any other key in `public/` or a client component.

### 6.4 Deployment

The project is a standard Next.js app and deploys to **Vercel** with no extra build configuration. Add the environment variables above in the project settings, connect an Upstash Redis integration for live battles, and add your production domain to Firebase *Authorized domains*.

---

## 7. API Reference

### `POST /api/generate-quiz`

`multipart/form-data`

| Field | Type | Notes |
| :--- | :--- | :--- |
| `mode` | `file` \| `link` \| `youtube` \| `text` | Source type. |
| `file` / `url` / `text` | — | Payload for the chosen mode. |
| `subject` | `Math` \| `Physics` \| `Chemistry` \| `Biology` \| `English` \| `General` | |
| `grade` | `10`–`12` | |
| `count` | `3`–`20` | |
| `difficulty` | `mixed` \| `easy` \| `medium` \| `hard` | |
| `types` | `multiple_choice` \| `true_false` \| `short_answer` (repeatable) | At least one. |

**Response `200`:** `{ title, summary, keyPoints[], sourceLabel, questions[] }`
**Errors:** `400` invalid input · `413` file too large · `422` unreadable / too-short content or too few valid questions · `429` rate limit · `502` page could not be fetched · `503` AI service unavailable.

### `/api/live`

| Method | Action | Auth | Rate limit |
| :--- | :--- | :--- | :--- |
| `POST` | `create` — title, subject, `timeSec`, `questions[]` (each `kind: "choice"` (default) or `"judge"`), optional `options: { teams: 0\|2..4, powerups, reactions }` → `{ code, hostToken }` | — | 8 / min / IP |
| `POST` | `join` — `code`, `name`, optional `pid` (rejoin) → `{ pid, name }` | — | 200 / min / IP and 300 / min / room (a whole class often shares one Wi-Fi IP) |
| `POST` | `start` · `next` · `end` | `hostToken` | 30 / 10 s / room |
| `POST` | `answer` — `code`, `pid`, `choice` (`A`–`D`; only `A`/`B` for a judge question) | `pid` | 20 / 10 s / player |
| `POST` | `powerup` — `code`, `pid`, `kind` (`double` \| `fifty` \| `shield`); idempotent per question, once per match | `pid` | 10 / 10 s / player |
| `POST` | `react` — `code`, `pid`, `emoji` (👏🔥😮😂); 1 per 1.5 s, max 10 per question | `pid` | 12 / 10 s / player |
| `POST` | `team` — `code`, `pid`, `team` (lobby only) | `pid` | 10 / 10 s / player |
| `GET` | `?code=&pid=&host=[&v=][&since=]` — full room state for the caller's role. `v` = last `version`: if nothing changed the reply is `{ unchanged: true, serverNow }`; `since` (host) = ms timestamp for `reactions` | — | — |

Every `POST` response carries `Cache-Control: no-store`; malformed JSON is `400`, bodies over ~300 KB are `413`. Limits per question: text 600, option 300, explanation 900 characters (the host UI filters out longer questions automatically). The host's `hostToken` is kept in `sessionStorage` of the tab that created the room (closing the tab drops control of the room); a player's `pid` is kept in `localStorage` so a reload rejoins the same seat.

### Analytics API (`/api/analytics/*`, `/api/ai-explain`)

All endpoints are same-origin JSON APIs that write through the Supabase **service role key** (RLS is enabled on every table with no client policies). `user_id` is the Firebase `uid` or an anonymous `anon_<uuid>` generated by `public/analytics.js`.

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/analytics/identify` | Upsert the learner profile for every user; keeps `first_seen_at`, updates `last_seen_at`, records the first-touch `referral_source` (`?ref=` / `?utm_source=`, referrer domain, or `direct`). `cohort_tag` stays `general` (free-form, no CHECK constraint). |
| `POST` | `/api/analytics/session` | `action: start` → `{ sessionId }`; `complete` / `abandon` (accepts `navigator.sendBeacon`). |
| `POST` | `/api/analytics/attempts` | Store attempts; server derives `attempt_context` (`initial` / `retest` after 7–14 days / `spaced_review`), `is_first_try_in_session`, `was_scheduled_on_time`, and updates the SM-2 schedule. |
| `POST` | `/api/analytics/due-review` | `{ userId, limit?, subject? }` → question ids with `next_review_at <= now` (POST keeps the id out of URLs and access logs). |
| `POST` | `/api/analytics/erase` | `{ userId, confirm: true }` → deletes the learner's rows from all five analytics tables and returns per-table counts. |
| `POST` | `/api/ai-explain` | Server-side Gemini proxy → `{ answer, interactionId }`; when the learner has opted in (`stats: true`), logs tokens, estimated cost, latency and `is_requery` (same question asked within 10 min). Optional body fields: `level` (`basic`\|`normal`\|`deep`), `suggest: true` (adds `suggestions[]`, ≤3 × ≤60 chars) and `stream: true` (SSE: `{t:"delta"}` … `{t:"done"}` / `{t:"error"}`). Without them the response is exactly as before. |
| `POST` | `/api/ai-plan` | Optional AI rewrite of the study plan. Body is *aggregated data only* (`horizonDays`, `examInDays`, `minutesPerDay`, `subjects[{key,weakTopics,strongTopics,accuracy}]`, `dueReview`); topic names must belong to the server-side list in `lib/ai/topics.generated.ts` (regenerate with `pnpm topics:build`). Always `200`: `{ source:"ai", tips, days }` or `{ source:"rules", reason }` — the client then keeps its local rule-based plan. |
| `POST` | `/api/analytics/ai-feedback` | Set `feedback_rating` (`1` / `-1`) for an `interactionId` owned by `userId`. |

**Identity verification (required since P9).** A Firebase `uid` is accepted only with a matching `Authorization: Bearer <Firebase ID token>`; the server verifies the RS256 signature against Google's public keys (`crypto.subtle`, no extra package). Missing or invalid token → `401`; another user's token → `403`. This needs `FIREBASE_PROJECT_ID`: without it, analytics requests that claim a `uid` are refused, while guests and the AI tutor keep working (the tutor then stores no statistics for that user). Guests are identified by the random `anon_<uuid>` generated in their browser, which acts as a bearer secret.

**Learner controls.** Learning analytics is **off by default** and opt-in per account (switch on `#/privacy`, or the prompt on `#/review`, which needs it to schedule reviews). Until then the browser calls no `/api/analytics/*` endpoint and the AI tutor stores no usage row (the server records one only when the request carries `stats: true`). A two-step button calls `/api/analytics/erase`. Vercel Web Analytics on the landing page is separate and not covered by this switch.

When Supabase is not configured the analytics endpoints respond `200 { ok: false, disabled: true }`; `/api/ai-explain` still answers (with `interactionId: null`).

**Tracking coverage** (only after opt-in; all fire-and-forget from `public/app.js` via `Analytics`, errors swallowed): practice, exam and spaced-review sessions → `study_sessions` (`active` / `completed` / `abandoned` + `ended_at` + `drop_off_question_index`; leaving the page uses `navigator.sendBeacon`, or a keep-alive `fetch` carrying the ID token when signed in); each checked question → `question_attempts`; SM-2 schedule → `spaced_repetition` (the **Ôn tập** page `#/review` starts a `spaced_review` session from `POST /api/analytics/due-review`); AI tutor → `ai_interactions` with 👍/👎.

### Admin dashboard (`/admin/analytics`)

Protected by `ADMIN_ANALYTICS_SECRET`: the code is typed into a form, compared in constant time, and exchanged for an **HTTP-only, SameSite=Strict** cookie holding an HMAC-signed expiry token (8 h). The secret itself never reaches the browser; changing it invalidates all sessions; login is rate-limited.

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/admin/analytics/login` · `logout` | Start / end an admin session. |
| `GET` | `/api/admin/analytics/summary` | Four metric groups (overview, learning, SM-2, AI & cost) for the filters `range` (`7d`/`30d`/`90d`/`custom` + `from`,`to`), `subject`, `topicId`, `sessionType`, `authType`. |
| `GET` | `/api/admin/analytics/facets` | Subjects / topics for the filter dropdowns. |
| `GET` | `/api/admin/analytics/export` | `format=csv\|json`, `level=summary\|sessions\|attempts\|srs\|ai`; detail levels replace `user_id` with a keyed one-way hash (`ANALYTICS_PSEUDONYM_SECRET`, falling back to the admin secret). |

Aggregation runs in TypeScript on the server (parallel pagination, 50 000-row cap per dataset; the dashboard warns when a dataset is truncated). Days are bucketed in Vietnam time (UTC+7).

---

## 8. Security & Reliability Design

| Concern | Mitigation |
| :--- | :--- |
| **SSRF through "article link"** | Only `http(s)` on ports 80/443; DNS is resolved and **every** address is rejected if private, loopback, link-local, CGNAT, multicast or IPv6-unique-local (including IPv4-mapped IPv6); redirects are followed manually (max 4) and re-validated at each hop; 10 s timeout; 2.5 MB response cap; content-type allow-list. |
| **Prompt injection via documents** | Document text is wrapped in a delimited block and the prompt instructs the model to ignore any instructions found inside it; output is constrained by a zod schema rather than free text. |
| **Malformed or hallucinated AI output** | Questions with missing fields, duplicate options or out-of-range answer indices are discarded; fewer than 3 valid questions returns a `422` instead of a broken quiz. |
| **Upload abuse** | 4 MB limit, strict extension allow-list, 60,000-character text cap, safe ZIP-based parsing wrapped in error handling. |
| **Abuse / cost control** | Sliding-window limits (`lib/analytics/rate-limit.ts`) on quiz generation, AI tutor, AI plan, analytics and admin routes: **Upstash Redis when configured** (durable across serverless instances), in-memory fallback otherwise or if Redis errors/is slow (>1.5 s) — infrastructure failures never block users. Live actions use their own Redis limits. |
| **Live-room integrity** | Host actions require a UUID host token; answers are write-once per player per question; correct answers are withheld until reveal; display names are stripped of control characters and angle brackets and truncated to 20 characters; every request body is validated with zod; rooms auto-expire. |
| **XSS** | Dynamic UI strings are HTML-escaped before insertion. |
| **Privacy** | Study progress, quizzes and class data live in the user's browser (`localStorage`), namespaced per account; for signed-in users progress is also synced to their own Firestore documents (owner-only rules). Live rooms are stored server-side only until they expire. |

---

## 9. Scope, Limitations & Caveats

1. **Analytics are indicative, not tamper-proof.** Signed-in users are verified (see §7), but guests are only random browser ids, answers are graded in the browser, and rows recorded before P9 may contain unverified user ids; no column marks them.
2. **Progress is local-first.** XP, streaks, badges, history, mistake notebook, flashcards and plans are stored in `localStorage`. Guests' data stays on the device and is lost if the browser clears it. Signed-in users' data is also synced through Firestore (`public/sync.js`). Known weakness (found by code review, no regression test yet): a device with unsent offline changes can overwrite newer cloud data, and XP earned concurrently on two devices is merged by maximum, not summed. All of it can be edited by the user, so do not use it for high-stakes assessment. Use *Profile → Backup* regularly.
3. **AI output is unverified.** Generated questions, tutor explanations and AI-written plans can be wrong. The app says so in the UI; teachers should review a quiz before using it for assessment.
4. **Small bundled content.** The shipped bank (**433 questions** — Physics 315, Math 39, English 41, Chemistry 19, Biology 19; 221 multiple-choice, 81 true/false, 75 short-answer, 56 drag-drop; **8 mock exams**) is a demonstration set, not a complete curriculum; the exams labelled *Đề mẫu* are shortened sample papers, not official or past papers. (Run `pnpm count:questions` for current numbers.)
5. **Live battles use polling.** Clients poll the room state (adaptive interval; `?v=` makes unchanged polls tiny) rather than holding a WebSocket / SSE connection. Power-ups are claimed atomically on the server, but they are only for *multiple-choice and judge* questions; Live is still choice-based only (no short answer / drag-drop).
6. **Type checking is enforced.** `typescript.ignoreBuildErrors` was removed in P8: `pnpm typecheck` is green and `next build` type-checks (one real error was fixed). The build still needs network access to Google Fonts (`next/font/google`).
7. **Exam export formulas.** KaTeX renders formulas in *print / PDF* when KaTeX has loaded; offline it falls back to raw `$...$` with a warning, and Word export uses MathML, which Word imports imperfectly (use *Print → Save as PDF*).
8. **Server rate limits without Redis are per instance.** Configure Upstash Redis (same variables as Live) for strict enforcement.
9. **Privacy gaps (P8, see `#/privacy`).** There is **no server-side data deletion** (Supabase analytics), **no opt-out switch** for the anonymous analytics, **no age verification or parental consent** (users may be under 18), and no automatic retention limit. The privacy page is a *technical draft* that needs the owner's / a lawyer's review and makes no compliance claim. The in-app "delete data on this device" button only removes `labluyen_*` keys.
10. **Question bank balance.** Physics is 73 % of the bank; Chemistry/Biology/English cannot fill the "THPT structure" exam template (see `docs/COVERAGE.md`); the correct answer is "B" in 41 % of multiple-choice questions and the app does not shuffle options. The 46 AI-written drafts in `content-drafts/` are unreviewed.
11. **Question data is still loaded synchronously** (≈ 73 KB gzip). Every new question adds to the startup JS (`docs/CONTENT-GUIDE.md`).
12. **Not verified end-to-end:** real Upstash/Gemini/Supabase/JWKS, Google sign-in (and its CSP sources), real iOS/Android devices, printing (`docs/QA-THIET-BI-THAT.md`); the e2e CI job has not yet run on GitHub Actions.

**Roadmap (proposed)**

| Priority | Item |
| :--- | :--- |
| High | Decide the privacy policy for under-18 users (consent, retention, server-side deletion, analytics opt-out) and have `#/privacy` reviewed. Require a verified ID token (reject `anon_` writes) once clients are updated. |
| High | Teachers review the 46 drafts and write more (Chemistry, Biology, grade 12); rebalance answer positions. A real-Redis integration test for Live. |
| Medium | Lazy-load question data by subject/topic (needs care: `bankById` is used at startup); enforce the CSP (`CSP_ENFORCE=1`) after the manual checks in `docs/CSP.md`. |
| High | Make the Firestore sync conflict-safe (transactional merge, per-device XP counters) with property-based tests. |
| Medium | Teacher accounts with persistent class rosters. |
| Medium | Expand the question bank and add real past-paper imports; support `.doc` / `.ppt` via conversion. |
| Low | WebSocket / SSE for live battles; English UI localization. |

---

## 10. Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch: `git checkout -b feature/your-feature`
2. Make your changes and run `pnpm build` to confirm the project compiles.
3. Commit with a clear message and open a pull request describing the change.

When adding questions, follow the helper constructors in `public/data.js` (`mc`, `tf`, `sa`) and `public/data-extra.js` (`dd`), and keep each question's `topic` name consistent so statistics aggregate correctly.

### Data model: subjects and exams

* **Subjects** are declared once in `SUBJECTS` (`public/data.js`): `Math`, `Physics`, `Chemistry`, `Biology`, `English`. Declaration order is the display order everywhere (subject cards, question-bank chips, exam filter, statistics).
* **Questions** always carry their own `subject` and `topic` (`grade` is optional for future standardized-test questions), so the *per-topic analysis* works even for an exam that mixes several subjects.
* **Exams** carry an `examCategory`: `"subject"` (per-subject THPT exams, the only category shown today) or `"standardized"` (reserved for ĐGNL / TSA / HSA, hidden for now). Visibility is controlled by `EXAM_CATEGORIES[...].visible` in `public/data.js`. Standardized exams may set `subject: "Mixed"` and `standardizedType: "DGNL" | "TSA" | "HSA"`.
* A per-subject exam must contain only questions of its own subject.
* **Exam sections are dynamic.** Part numbers (PHẦN I, II, III, …) are generated from the question types present in the exam, in the order multiple choice → true/false → short answer → drag & drop. A type with no questions produces no section, and the remaining parts are numbered consecutively.

### Shared passages (Reading / Cloze)

* Store each passage once in `passageBank` (see `public/data-passages.js`): `{ passageId, kind: "reading" | "cloze", title?, instruction?, passageContent }`. Give every related question `passageId`; cloze questions also get `blank: k` for the `{{k}}` blank they fill, and `questionText` can use `{{n}}` (replaced by the question number shown in the exam: "Choose the best answer for blank {{n}}").
* Questions that share a passage are always kept adjacent inside their section. Live battles skip them (a passage cannot be shown there).
* `explain` (English data): `{ translation, grammar, vocab[] }` renders as three blocks in review and practice: **Đáp án đúng → Dịch nghĩa → Giải thích ngữ pháp / từ vựng**. `explanation` is generated as a flat string for the AI tutor and exports. Questions without `explain` keep the single "Giải thích" paragraph.
* Light inline markup is allowed in question text, options, passages and explanations: `<u>…</u>`, `<b>…</b>`, `<i>…</i>` (closing tag required), e.g. `b<u>oo</u>k` for pronunciation items.

### Writing math content

* Wrap formulas in `$...$` (inline) or `$$...$$` (own line); `\( ... \)` and `\[ ... \]` also work. `public/math.js` renders them everywhere, so no per-screen code is needed. If KaTeX cannot load (offline), the raw LaTeX stays readable.
* In JavaScript data files use `String.raw` to avoid doubling backslashes (see `public/data-math.js`: ``L`Tính $\int_0^1 x\,dx$` ``).
* A literal dollar sign in content is read as a formula delimiter; avoid `$` for currency in math questions.
* **Short answer numbers:** store `correctAnswer` as a plain number (`"-4"`, `"0.4"`). Students may type `-4`, `−4`, `0,4`, `0.4`, `.4`, `+7`; values are compared numerically. Non-numeric answers (words) are compared after trimming spaces, lower-casing and removing accents.

---

## 11. Credits

- UI components: [shadcn/ui](https://ui.shadcn.com/) · icons: [Lucide](https://lucide.dev/), [Font Awesome](https://fontawesome.com/) · typeface: [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
- AI: [Vercel AI SDK](https://ai-sdk.dev/) and [Google Gemini](https://ai.google.dev/)
- Infrastructure: [Vercel](https://vercel.com/), [Upstash](https://upstash.com/), [Firebase](https://firebase.google.com/)

---

## 12. License

Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for details.

---

<div align="center">

**Built to make exam revision consistent, measurable and a little more fun.**

If this project helps you, please consider giving it a ⭐

</div>
