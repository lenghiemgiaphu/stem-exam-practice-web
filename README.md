<div align="center">

# LabLuyen — AI-Powered EdTech Web

**An exam-prep platform for Vietnamese high-school (THPT) Mathematics, Physics, Chemistry, Biology, and English — featuring a topic-based question bank, timed mock exams, AI quiz generation from any document, an AI tutor, live multiplayer quiz battles, and gamified progress.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-labluyen.vercel.app-000000?style=flat-square&logo=vercel&logoColor=white)](https://labluyen.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com/docs/auth)
[![Upstash](https://img.shields.io/badge/Upstash-Redis-00E9A3?style=flat-square&logo=upstash&logoColor=black)](https://upstash.com/)
[![Status](https://img.shields.io/badge/Status-Beta-F59E0B?style=flat-square)](#documentation)
[![License](https://img.shields.io/badge/License-MIT-16A34A?style=flat-square)](#license)

[🌐 Live Demo](https://labluyen.vercel.app/) • [✨ Features](#features) • [🛠️ Tech Stack](#tech-stack) • [🚀 Quick Start](#quick-start) • [📖 Full Docs (`DESCRIPTION.md`)](./DESCRIPTION.md)

</div>

---

## Overview

**LabLuyen** (*Lab* + *Luyện* — "practice") is a Vietnamese-language exam-prep web application built for students, teachers, and self-study groups. Core practice, mock exams, and progress tracking run offline-first in the browser with **zero required setup**, while optional cloud integrations enable AI generation, real-time classroom battles, and learning analytics.

> **Language note:** The UI and AI prompts are in Vietnamese; developer documentation is in English.

---

## Features

| Module | Highlights |
| :--- | :--- |
| **Question Bank & Mock Exams** | **433 questions across 50 topics** and **8 timed mock exams** (Grades 10–12: Math, Physics, Chemistry, Biology, English). Supports Multiple Choice, True/False (official THPT partial-credit scoring), Short Answer, and Drag & Drop matching, plus shared Reading/Cloze passages and KaTeX math rendering. |
| **AI Quiz Generator** | Generate 3–20 structured questions, summaries, and key points from `.pdf`, `.docx`, `.pptx` (≤ 4 MB), web articles, YouTube links, or pasted text. |
| **AI Tutor & Study Tools** | Step-by-step Vietnamese AI explanations per question (Gemini), SM-2 spaced repetition (`#/review`), mistake notebook, flashcards, study planner, and printable PDF/Word exam export. |
| **Live Quiz Battles** | Kahoot-style classroom rooms (6-digit code, up to **200 players**) with speed & streak scoring, team mode, power-ups, reactions, and live leaderboards. |
| **Stats & Gamification** | Personal and teacher class-level weakness analytics, optional Supabase telemetry + HMAC-protected `/admin/analytics` dashboard, XP, levels, daily streaks, and 18 badges. |

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript 5.7, Tailwind CSS 4, shadcn/ui, KaTeX
- **AI & Parsing:** Vercel AI SDK (`ai`), Google Gemini, JSZip (DOCX/PPTX), SSRF-hardened HTML extractor
- **Backend & State:** Next.js Route Handlers, Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`), Zod 4
- **Auth & Storage:** Firebase Auth (Google & Email/Password), Browser `localStorage`, Supabase (optional analytics)
- **Deployment & Testing:** Vercel, `pnpm`, Node Test Runner, Playwright

---

## Quick Start

### 1. Install & Run

Requires **Node.js ≥ 20** and **pnpm**.

```bash
git clone [https://github.com/lenghiemgiaphu/AI-Powered_EdTech_Web.git](https://github.com/lenghiemgiaphu/AI-Powered_EdTech_Web.git)
cd AI-Powered_EdTech_Web
pnpm install
pnpm dev
```

Open <http://localhost:3000>. Practice, mock exams, statistics, and gamification work immediately without environment variables.

### 2. Optional Environment Configuration

All external services degrade gracefully when unconfigured. Copy `.env.example` to `.env.local` to enable server features:

```bash
# AI Tutor & AI Quiz Generator
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash
QUIZ_MODEL=google/gemini-3.8-flash

# Live Quiz Battles (Upstash Redis)
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...

# Learning Analytics & Admin Dashboard (Supabase)
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
ADMIN_ANALYTICS_SECRET=...           # ≥ 12 chars for /admin/analytics
```

For Firebase sign-in, add your public Firebase keys to `public/config.js` (never commit real secrets).

### 3. Useful Scripts

```bash
pnpm build               # Production build
pnpm test                # Run unit & integration tests (node --test)
pnpm typecheck           # Run TypeScript type checking
pnpm validate:questions  # Validate question bank data
pnpm audit:security      # Verify no server secrets leak to client files
pnpm e2e                 # Run Playwright end-to-end tests
```

---

## Project Structure

```text
├── app/
│   ├── api/                 # Route handlers (generate-quiz, live, ai-explain, ai-plan, analytics, admin)
│   └── admin/analytics/     # Protected analytics dashboard
├── lib/                     # Server logic: AI prompts, Live Redis engine, quiz parsers, SSRF-safe fetch, SM-2
├── public/                  # Static SPA (index.html, question bank data, KaTeX, lazy-loaded game/live/study/privacy modules)
├── content-drafts/          # Unreviewed AI-drafted questions awaiting teacher verification
├── supabase/migrations/     # SQL migrations (001–004) for optional learning analytics
├── docs/                    # Setup, deployment, CSP, coverage, and content guides (Vietnamese)
├── scripts/                 # Security audit, question validator, coverage report, and JS budget checks
├── e2e/                     # Playwright end-to-end browser tests
└── tests/                   # Unit & integration test suite
```

---

## Documentation

For detailed technical specifications, see **[`DESCRIPTION.md`](./DESCRIPTION.md)**:

- [System Architecture & AI Pipeline](./DESCRIPTION.md#3-system-architecture)
- [Full API Reference (`/api/generate-quiz`, `/api/live`, `/api/analytics/*`)](./DESCRIPTION.md#7-api-reference)
- [Security & Reliability Design](./DESCRIPTION.md#8-security--reliability-design)
- [Scope, Limitations & Roadmap](./DESCRIPTION.md#9-scope-limitations--caveats)
- [Contributing & Question Bank Schema](./DESCRIPTION.md#10-contributing)

---

## License

Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for details.
