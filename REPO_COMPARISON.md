# Hireo: Repo Maturity Comparison

**Akkkkkkki/Hireo** vs **WWA403/intel-prep-ace** (Hireo)

> WWA403 does not have a repo named "Hireo" — the corresponding project lives at
> [WWA403/intel-prep-ace](https://github.com/WWA403/intel-prep-ace), whose `package.json` name
> is `"hireo"` and whose README title is "Hireo - Interview Prep Tool". This document compares
> those two codebases.

---

## Executive Summary

| Dimension | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Overall Maturity** | Prototype / MVP | Late MVP / Early Production |
| **Production Readiness** | Not production-ready | Approaching production-ready |

**WWA403/intel-prep-ace is significantly more mature and closer to production-ready.** It has a
proper backend, authentication, database persistence, a component library, testing, linting,
documentation, and a microservices architecture. Akkkkkkki/Hireo is a client-only prototype
with no persistence, no auth, and no backend — reloading the page loses all data.

---

## Detailed Comparison

### 1. Architecture

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Architecture** | Client-only SPA | Full-stack (SPA + Supabase backend) |
| **Frontend** | React 19 + Vite 6 | React 18 + Vite 5 |
| **Backend** | None | Supabase (PostgreSQL + Edge Functions + Auth) |
| **API Layer** | Direct browser → Gemini calls | 5 Supabase Edge Functions (microservices) |
| **AI Provider** | Google Gemini (client-side) | OpenAI GPT-4o + Tavily API (server-side) |
| **Routing** | In-memory state (no router) | React Router (file-based pages) |
| **State Management** | `useState` only, props drilling | TanStack Query + React hooks |

**Verdict:** WWA403 has a properly layered architecture. Akkkkkkki calls the AI API directly from the browser, exposing the API key in the client bundle — a critical security flaw for production.

---

### 2. Data Persistence

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Database** | None | PostgreSQL (Supabase) |
| **Migrations** | None | 14 versioned SQL migrations |
| **Row Level Security** | N/A | Implemented with RLS policies |
| **Data on refresh** | All data lost | Fully persisted |
| **Schema management** | N/A | `schema.sql` snapshot + migration workflow |

**Verdict:** WWA403 has a mature, evolving database with 14 migrations showing iterative development. Akkkkkkki has zero persistence — it's entirely ephemeral.

---

### 3. Authentication & Security

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Authentication** | None | Supabase Auth (with AuthProvider) |
| **API key security** | Exposed in client bundle | Server-side via Edge Functions |
| **RLS** | N/A | Yes, multiple policies |
| **Protected routes** | None | Auth-gated pages |

**Verdict:** WWA403 has proper auth and security. Akkkkkkki's Gemini key is embedded in the client build — anyone inspecting the bundle can extract it.

---

### 4. UI & Component System

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Component library** | None (raw Tailwind) | shadcn/ui (~49 Radix-based components) |
| **Tailwind setup** | CDN link in HTML | Proper npm install + config |
| **Design system** | Ad-hoc utility classes | Consistent component tokens (via shadcn) |
| **Icons** | lucide-react | lucide-react |
| **Forms** | Manual state | react-hook-form + zod validation |
| **Toasts / Feedback** | `alert()` calls | Sonner toast library |
| **Charts** | None | Recharts |
| **Responsive** | Basic | Dedicated mobile hook (`use-mobile.tsx`) |

**Verdict:** WWA403 has an industrial-grade UI toolkit. Akkkkkkki uses raw Tailwind utilities and `alert()` for user feedback — functional but not production quality.

---

### 5. Features

| Feature | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Company Research** | Gemini-powered, client-side | Multi-source (Tavily + DuckDuckGo fallback), server-side |
| **Question Generation** | Basic Gemini generation | 120-150 questions, research-driven, seniority-adapted |
| **Practice Mode** | Flash-card + audio recording | Flash-card + insights panel + session persistence |
| **Live Interview** | Gemini Live bidirectional audio | Not present (planned) |
| **CV Analysis** | Not present | Dedicated Edge Function for CV parsing & gap analysis |
| **Job Analysis** | Not present | Dedicated Edge Function |
| **Text-to-Speech** | Gemini TTS | Not present |
| **Session History** | In-memory only | Persisted with notes |
| **Multi-user** | No | Yes (auth-based) |

**Verdict:** Akkkkkkki has a unique real-time audio/live interview feature via Gemini. WWA403 has broader and deeper feature coverage across research, question generation, CV analysis, and persistence. Different strengths, but WWA403's features are more production-hardened.

---

### 6. Code Quality & Tooling

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Linting** | None | ESLint with TypeScript + React plugins |
| **Formatting** | None | Configured via ESLint |
| **Type safety** | TypeScript (basic) | TypeScript + auto-generated Supabase types |
| **Error handling** | Mixed (`console.error`, `alert()`, some UI state) | Structured with toast notifications |
| **Code organization** | Flat `components/` + `services/` | `pages/`, `components/`, `hooks/`, `services/`, `types/`, `lib/` |

**Verdict:** WWA403 has proper tooling and project structure. Akkkkkkki has minimal tooling and flat organization.

---

### 7. Testing

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Test framework** | None | Vitest + Testing Library + jsdom |
| **Unit tests** | None | Edge Function tests (Deno) + component tests |
| **Integration tests** | None | Test workflow structure present |
| **Test runner** | N/A | `npm run test`, `make test` |
| **Test documentation** | N/A | `docs/TESTING.md` |

**Verdict:** WWA403 has a testing foundation (framework, some tests, documented plan). Akkkkkkki has none.

---

### 8. Documentation

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **README** | Minimal (3-step run instructions) | Comprehensive (features, quick start, architecture, doc hub) |
| **Developer guide** | None | `CLAUDE.md` (full architecture, commands, workflows) |
| **Additional docs** | None | `docs/` folder (testing, UI/UX plan, pipeline improvements) |
| **Environment docs** | None | `.env.example` with all required variables |
| **API documentation** | None | Documented in CLAUDE.md |

**Verdict:** WWA403 has thorough documentation suitable for team onboarding. Akkkkkkki has bare-minimum instructions.

---

### 9. DevOps & Deployment

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **CI/CD** | None | None (but has `.dockerignore`) |
| **Deployment config** | None | Supabase functions deploy scripts, `.dockerignore` |
| **Environment management** | Undocumented `.env.local` | `.env.example` + documented variables |
| **Build scripts** | `dev`, `build`, `preview` | `dev`, `build`, `build:dev`, `lint`, `test`, `preview`, Supabase scripts |
| **Makefile** | None | Yes (test automation) |
| **Branch strategy** | Single branch (`main`) | Multiple branches (`main`, `dev-n`, `dev-q`, feature branches) |
| **PR workflow** | None | Active PRs with code review |

**Verdict:** WWA403 has deployment tooling, build scripts, and a branching/PR workflow. Neither has full CI/CD pipelines, but WWA403 is closer.

---

### 10. Development Activity

| | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| **Created** | Dec 2025 | Jul 2025 |
| **Last pushed** | Mar 2026 | Feb 2026 |
| **Commits** | ~5 | 30+ |
| **Branches** | 2 (main + assessment) | 4+ (main, dev-n, dev-q, feature branches) |
| **PRs** | 1 (assessment backlog) | 5+ merged |
| **Disk size** | 73 KB | 1,001 KB |

**Verdict:** WWA403 has significantly more development activity, iterative improvements, and collaborative workflow.

---

## Maturity Scorecard (1-5 scale)

| Dimension | Akkkkkkki/Hireo | WWA403/intel-prep-ace |
|---|---|---|
| Architecture | 1 | 4 |
| Data Persistence | 0 | 4 |
| Authentication | 0 | 4 |
| UI/Component System | 2 | 4 |
| Feature Completeness | 2 | 4 |
| Code Quality/Tooling | 1 | 3 |
| Testing | 0 | 2 |
| Documentation | 1 | 4 |
| DevOps/Deployment | 0 | 2 |
| Security | 0 | 3 |
| **Total** | **7 / 50** | **34 / 50** |

---

## Conclusion

**WWA403/intel-prep-ace is substantially more production-ready** across nearly every dimension:

- It has a full backend with PostgreSQL, auth, and Row Level Security
- API keys are kept server-side (not exposed in client bundles)
- 14 database migrations show iterative, production-grade schema evolution
- ~49 shadcn/ui components provide a consistent design system
- Testing infrastructure exists (Vitest, Testing Library, Deno tests)
- Comprehensive documentation enables team collaboration
- Active branching and PR workflow shows software engineering discipline

**Akkkkkkki/Hireo's strengths** are its unique Gemini Live bidirectional audio feature and newer React 19 + Vite 6 stack. However, it remains a prototype: no persistence, no auth, no backend, no tests, and an exposed API key make it unsuitable for production use without significant hardening.

### Recommendation

If starting from one codebase to reach production, **WWA403/intel-prep-ace is the clear choice** — it already has the foundational infrastructure (database, auth, backend, component library). The Gemini Live interview feature from Akkkkkkki/Hireo could be ported over as an enhancement.
