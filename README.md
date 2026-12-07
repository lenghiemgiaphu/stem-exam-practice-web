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

[Live Demo](https://labluyen.vercel.app/) · [Features](#key-features) · [Quick Start](#quick-start) · [Configuration](#configuration) · [Full Documentation](./DESCRIPTION.md)

</div>

---

## Overview

**LabLuyen** is a Vietnamese-language THPT exam-prep web app designed for **students** (practice, mock exams, AI tutor, gamification), **teachers** (AI quiz generation, live classroom battles, class statistics, printable exams), and **self-study groups** — with guest access out of the box and graceful degradation when external services are unconfigured.

> For system architecture, full API reference, security design, data models, and limitations, see [`DESCRIPTION.md`](./DESCRIPTION.md).

## Key Features

- **Question Bank & Mock Exams:** 433+ questions across 50 topics (Math, Physics, Chemistry, Biology, English — Grades 10–12) and 8 timed mock exams. Supports 4 question types (Multiple Choice, True/False with official partial-credit grading, Short Answer, Drag & Drop), shared Reading/Cloze passages, and KaTeX math rendering (`$...$`).
- **AI Quiz Generator:** Create structured quizzes (3–20 questions), summaries, and key points from **PDF / DOCX / PPTX** (≤ 4 MB), **article URLs** (SSRF-hardened), **YouTube videos**, or **pasted text**.
- **AI Tutor:** Per-question Vietnamese step-by-step explanations powered by server-side Gemini (`/api/ai-explain`) with thumbs-up/down feedback.
- **Live Quiz Battles:** Kahoot-style classroom rooms (6-digit code, up to 200 players, speed + streak scoring, real-time leaderboard) backed by Upstash Redis.
- **Analytics, Gamification & Export:** Personal & class-level weak-topic statistics, SM-2 spaced repetition, XP/levels/streaks/18 badges, and printable exam export (**PDF** / **Word `.doc`**).

## Tech Stack

- **Frontend / Framework:** Next.js 16 (App Router), React 19, TypeScript 5.7, Tailwind CSS 4, shadcn/ui, KaTeX, static-first SPA in `public/`.
- **AI & Data:** Vercel AI SDK, Google Gemini, Zod 4, JSZip, Firebase Auth, Upstash Redis (live rooms & rate limiting), Supabase (optional learning analytics & admin dashboard).

## Quick Start

**Prerequisites:** Node.js ≥ 20 and `pnpm`.

```bash
git clone https://github.com/lenghiemgiaphu/AI-Powered_EdTech_Web.git
cd AI-Powered_EdTech_Web
pnpm install
pnpm dev
```

Open <http://localhost:3000>. Practice, mock exams, statistics, and gamification work **immediately with zero configuration**.

```bash
pnpm build && pnpm start   # production build
pnpm audit:security        # verify no server secrets leak to client
```

## Configuration

All external integrations are **optional** and fail gracefully if omitted:

| Feature | Required Config |
| :--- | :--- |
| **Sign-in** | `firebase` config in `public/config.js` |
| **AI Quiz Generator** | `QUIZ_MODEL` (AI Gateway) in `.env.local` |
| **AI Tutor** | `GEMINI_API_KEY` (+ optional `GEMINI_MODEL`) in `.env.local` |
| **Live Battles** | `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_*`) |
| **Learning Analytics & Admin** | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_ANALYTICS_SECRET` (see [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md)) |

> **Security note:** Never commit real keys. Keep `public/config.js` as a template; Gemini and Supabase keys are server-only environment variables.

## License

MIT — see [`LICENSE`](./LICENSE).
