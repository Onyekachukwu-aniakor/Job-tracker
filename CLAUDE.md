# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

[project-scope.md](project-scope.md) is the source of truth for features and stack. The schema has since grown fields taken from the UI designs (see **Data model additions**).

- **Backend (`server/`)**: REST API complete and verified end-to-end against Neon.
- **Frontend (`client/`)**: React app complete for every designed screen plus login/sign-up/forgot/reset, verified in headless Edge at desktop, tablet and phone widths.
- **Cover letter files** (PDF/DOCX in the private Neon Object Storage bucket `cover-letters` on branch `main`) work end-to-end: upload from a computer or phone, download, replace, remove, and deleting a job deletes its file. These were tested against the real bucket. With no `AWS_*` storage variables the UI says uploads aren't set up, and letter text still works.
- **Not built**: change-password and delete-account screens (not in scope).
- Git repository at the project root (one repo for `client/` and `server/`). `server/.env` and `.neon` are ignored and must never be committed.

## Commands

```bash
# repo root: runs both apps together (concurrently)
npm run setup      # install root + server + client, then apply migrations
npm run dev        # API on :3000 and web app on :5173. Open http://localhost:5173
npm run build      # production build of the client
npm run migrate    # = server migrate

# server/  (API on http://localhost:3000/api)
npm run dev        # nodemon src/index.js
npm start          # node src/index.js
npm run migrate    # apply pending SQL in src/db/migrations/ (tracked in schema_migrations)
npm run storage:cors [-- https://extra-origin]  # allow CLIENT_URL (+ extras) to upload to the bucket

# client/  (app on http://localhost:5173, proxies /api → :3000)
npm run dev        # vite
npm run build      # tsc -b && vite build  (the type check is the only automated check)
npm run typecheck  # tsc -b
```

Dev proxy: `API_PROXY=http://localhost:3001 npm run dev` (in `client/`) points the app at another local API.

Local password reset: `server/.env` now has a `RESEND_API_KEY`, so reset links are emailed (from `onboarding@resend.dev`, which only reaches the Resend account owner). With `RESEND_API_KEY` empty, the link is printed in the API terminal instead; open it in the browser. There is no test suite or linter. API checks: import [server/postman/ai-job-tracker.postman_collection.json](server/postman/ai-job-tracker.postman_collection.json), run **Auth > Register**, then requests top to bottom (create requests save ids into collection variables).

Neon CLI is signed in; `server/` is linked to project `ai-job-tracker` (`round-brook-68555761`) via `server/.neon`. `neon env pull` refreshes the Neon variables in `server/.env`.

## Stack

- **Backend:** Node.js + Express 5 (ESM), zod 4, bcrypt, jsonwebtoken, cookie-parser; Neon Postgres 17 (`aws-us-east-1`) via the `@neondatabase/serverless` HTTP driver; Resend for email; Neon Object Storage (S3 API via `@aws-sdk/client-s3` + `s3-request-presigner`) for cover letter files
- **Frontend:** React 19 + Vite 8 + TypeScript 7, Tailwind CSS v4, shadcn/ui (Radix, `new-york` style), React Router 7, TanStack Query 5, Axios, react-hook-form + zod (auth forms), lucide-react, sonner, cmdk
- **Hosting:** two Vercel projects (`client/`, `server/`). Express runs as a serverless function: no in-memory state, no local disk writes. Files live in Neon Object Storage, uploaded and downloaded by the browser through presigned URLs.

## Backend architecture (`server/src/`)

Request flow: `index.js` → `routes/index.js` (mounts everything under `/api`) → per-resource router → `middleware/validate.js` → `controller/*` → `config/db.js` (`sql`) → errors anywhere land in `middleware/errorHandler.js`.

- `index.js`: builds the app and `export default app`; calls `listen()` only when `process.env.VERCEL` is unset.
- `config/env.js`: validates all env vars with zod at startup. Import `env` from here, never `process.env`. New vars go in this schema **and** `server/.env.example`.
- `config/db.js`: `sql` client. Tagged templates for fixed queries; `sql.query(text, params)` only for dynamic SQL built by `utils/sqlHelpers.js` (which only interpolates zod-validated keys). DATE columns come back as `'YYYY-MM-DD'` strings. In `INSERT ... SELECT`, cast parameters (`${id}::uuid`), since Postgres types them as text there.
- `config/storage.js`: Neon Object Storage through the S3 client (`forcePathStyle`, checksum headers off so browser uploads work). Exports:
  - `requireStorage`: 503 when the `AWS_*` variables are unset.
  - `signedUploadUrl`: a 10-minute presigned PUT with Content-Type and Content-Length signed.
  - `headFile`, `signedDownloadUrl`: a 5-minute presigned GET that saves the file under its original name.
  - `deleteFiles`: never throws.
  - `setBucketCors`, used by `db/storageCors.js`.

  `storageConfigured` is reported by `GET /health` as `features.cover_letter_files`.
- `config/resend.js`: `sendPasswordResetEmail()`. With no `RESEND_API_KEY` outside production, the reset link is **logged to the server console** (how to test reset locally).
- `config/constants.js`: fixed lists. Must match the CHECK constraints in migrations **and** `client/src/lib/constants.ts`.
- `validators/schemas.js`: every request schema. `""` in a body field → `null`; `""` in a query filter → ignored; PATCH bodies are `.partial()` and reject `{}`.
- `middleware/validate.js` puts parsed values on `req.valid.{params,query,body}`; controllers read only `req.valid` (Express 5 `req.query` is read-only).
- `middleware/auth.js`: `requireAuth` verifies the JWT in the httpOnly `token` cookie, then checks its `tv` claim against `users.token_version` (one primary-key query per request; a missing `tv` counts as 0). On a mismatch or deleted user it clears the cookie and returns 401. Sets `req.user.id`. Applied in `routes/index.js` after `/health` and `/auth`.
- `middleware/rateLimit.js`: `express-rate-limit` on the public auth routes. Limits per IP: login 20 per 15 min, register 10 per hour, forgot and reset share 8 per 15 min. Over the limit returns 429 with the usual error body. The store is in memory, so it resets when the server restarts and counts per Vercel instance. Use Upstash Redis for an exact shared limit. Skipped when `NODE_ENV=test`.
- Controllers throw `HttpError`/`notFound()`; Express 5 forwards async errors. Responses: `{ job }`/`{ company }`… for single records, `{ data }` for lists (jobs add `pagination`), `{ error: { message, details? } }` for errors, 204 for deletes.

### Routes (all under `/api`)

`GET /health` (also returns `features`) · `/auth`: `POST register|login|logout|forgot-password|reset-password`, `GET me` · `GET /dashboard?date=` · `GET /search?q=` (command palette: jobs, companies, notes, contacts, 5 each) · `/jobs`: `GET` (list), `GET /stats?date=`, `POST`, `GET|PATCH|DELETE /:id`, `GET|POST /:jobId/notes`, `GET|POST /:jobId/interviews`, `POST /:id/cover-letter/upload` (presigned upload link), `GET|PUT|DELETE /:id/cover-letter/file` · `/notes/:id`, `/interviews/:id`: `PATCH|DELETE` · `/companies`: `GET ?search=`, `POST`, `GET|PATCH /:id` (no delete, per scope) · `/contacts`: `GET ?company_id&job_id&role&search`, `POST`, `PATCH|DELETE /:id`

- `GET /jobs` filters: `status`, `job_source`, `job_type`, `work_arrangement`, `cover_letter=with|missing`, `search`; sort: `job_title|company_name|applied_status|deadline|planned_apply_date|applied_date|offer_respond_by|next_interview|created_at|updated_at`. Rows include the next upcoming interview (`next_interview_*`), `primary_contact`, `cover_letter_excerpt`, `has_cover_letter_text/file`.
- `GET /jobs/stats` returns per-status counts (All Jobs tabs) and the hero numbers for each status page. `GET /dashboard` returns summary counts, the two 7-day lists, the next 5 interviews and the 5 most recently updated jobs.

### Data model additions (migration `008_design_fields.sql`)

- `jobs`: `salary_period` (Year/Month/Week/Day/Hour, default Year), `offer_respond_by`, `withdrawal_reason`, `rejection_stage` (Applied/Recruiter screen/First interview/Final round/Offer), `status_changed_at` (set by the `set_updated_at` trigger whenever `applied_status` changes; used for "Closed"/"Withdrew" dates).
- `contacts`: `job_title`, `phone`, `last_contacted`, `notes`; roles now Recruiter/Hiring manager/Referral/Interviewer/Other.
- `interviews`: `title` (e.g. "Portfolio panel"), `format` (Video/Phone/Onsite), `duration_minutes`.

`009_session_version.sql`: `users.token_version` (see **Auth**).

Schema changes always go in a new numbered migration; never edit an applied one.

## Frontend architecture (`client/src/`)

- `main.tsx`: QueryClient (no retry on 4xx), BrowserRouter, TooltipProvider, Toaster, and `components/error-boundary.tsx` around the app. The boundary shows a friendly error screen, and on a failed lazy-chunk load (the app was redeployed while a tab was open) it reloads once per 30 s. A global 401 handler sets the `['me']` query to `null`, which makes the route guard send the user to `/login`. The browser console shows one expected 401 from `GET /auth/me` when logged out.
- `App.tsx`: routes. `GuestOnly` wraps `/login`, `/register`, `/forgot-password`; `/reset-password` is public; `RequireAuth` + `AppShell` wrap everything else. Non-auth pages are `lazy()` chunks.
- `lib/api.ts`: the Axios instance (`baseURL` = `VITE_API_URL` or `/api`, `withCredentials: true`), plus `getErrorMessage()` and `getFieldErrors()` for API error bodies.
- `hooks/api.ts`: **every** API call is a TanStack Query hook here; components never call axios directly. Mutations invalidate all queries except `['me']` and `['features']` (simple and never stale at this size). `useFeatures()` reads `/health`. `useUploadCoverLetter()` asks the API for an upload link (through axios, so API errors keep their message), PUTs the file with XMLHttpRequest for progress, then attaches it. `lib/api.ts` `UserError` marks messages `getErrorMessage()` shows as-is. `useDashboard`/`useJobStats` send the user's local date (`todayISO()`) so "next 7 days" follows their time zone.
- `lib/constants.ts`: enums mirrored from the server, `STATUS_STYLES` (one colour set per status: dot, badge, tint, hero, bar, plus copy and URL slug), `label()` for display names that differ from stored values (`Onsite` → "On-site", `Company website` → "Company site"). Tailwind classes are written in full so the scanner finds them.
- `lib/types.ts`: response and input types matching the controllers. Update both sides together.
- `lib/format.ts`: date and money helpers. DATE strings are parsed as **local** dates (`parseDate`), never `new Date('YYYY-MM-DD')`.
- `components/layout/app-shell.tsx`: navigation is a dark sidebar with labels at ≥1280px (`xl`), a 76px icon rail with tooltips at 768–1279px (`md`), and a top bar plus floating bottom tab bar with a central Add button on phones. It also handles ⌘K/Ctrl+K for `command-palette.tsx`. Side-nav active state uses `useMatch`, because `TooltipTrigger asChild` breaks NavLink's className function.
- `components/cover-letter-file.tsx`: the one file control (drop/pick, progress, download, replace, remove). Used on the job detail tab, the Cover letters panel and the job form. On a new job it holds the file until the job is saved; if that upload fails, the job is kept and the user lands on its cover letter tab. After an upload, `announceText()` says whether the letter text was filled from the file, kept (with a **Replace text** toast button), or couldn't be read. The job form's edit mode passes `onTextRead` to fill its own textarea instead, so saving the form doesn't write the old, empty box back. Toast buttons use `mutateAsync`, because `mutate`'s per-call callbacks are dropped once the component that started the mutation has unmounted.
- `components/common.tsx`: shared building blocks (`Avatar`, `DateCircle`, `PageHeader`, `EmptyState`, `Field`, `ChipGroup` segmented pills, `PaginationBar`, `InfoTile`, skeletons). `components/forms/*`: interview, contact and company dialogs. `company-picker.tsx`: type-ahead that can create a company inline.
- `components/ui/*`: shadcn components restyled for Organic (pill buttons in the heading font, pill inputs, `rounded-4xl` dialogs). Add new ones with `npx shadcn@latest add <name> --yes` from `client/`, then check the imports: the CLI once imported `cn` from an npm package called `cn` instead of `@/lib/utils`.
- Pages: `pages/dashboard.tsx`, `pages/jobs/{all-jobs,job-status,job-form,job-detail}.tsx`, `pages/{companies,contacts,cover-letters,not-found}.tsx`, `pages/auth/*`. List state (search, filters, sort, page, rows) lives in the URL on All Jobs. On ≥1280px, All Jobs, Contacts and Cover letters show the selected item in a right-hand panel; on narrower screens they navigate or open a Sheet.

## UI designs (`client/design/`)

Static mockups, **reference only**. They use a design-tool runtime (`support.js`, `<x-dc>`, `{{ }}` bindings, sample data like "Maya Reyes"). Don't edit or import them. `index.css` has `@source not '../design'` so Tailwind doesn't scan them.

- **Design system "Organic"**: `design/_ds/organic-*/styles.css` + `readme.md`. Its tokens are ported into `client/src/index.css`:
  - Tailwind colours: `cream` (ground), `surface`, `ink`, and ramps `terracotta-*` (Organic "accent"), `sage-*` ("accent-2"), `sand-*` ("neutral"). They're renamed so they don't clash with shadcn's semantic `accent`, which means "hover surface".
  - shadcn semantic variables map onto those colours.
  - Fonts: Caprasimo (headings and buttons, `font-heading`) and Figtree (`font-sans`).
  - Shadows: `shadow-soft-sm/md/lg`. Radii: `rounded-3xl` (28px) and `rounded-4xl` (cards).
  - Never hard-code hex values in components. For body-size accent text use `terracotta-700`.
- Icons: lucide-react at `strokeWidth={2.75}`.
- Status colours (same in every mockup): Saved `sand-400`, Applied `terracotta-300`, Interviewing `terracotta`, Offer `sage`, Rejected `sand-600`, Withdrawn `sand-800`. Use `STATUS_STYLES`.

| Mockup | Route | API |
|---|---|---|
| `Dashboard.dc.html` | `/` | `GET /dashboard`, `GET /auth/me` |
| `All Jobs v2.dc.html` (v1 = older sidebar variant) | `/jobs` | `GET /jobs`, `GET /jobs/stats`, `GET /jobs/:id` (panel) |
| `Job Status.dc.html` (+ `Saved`/`Applied`/`Interviewing`/`Offer`/`Rejected`/`Withdrawn` wrappers) | `/jobs/status/:status` (slug = lowercase status) | `GET /jobs?status=&sort=`, `GET /jobs/stats` |
| `Add Job.dc.html` | `/jobs/new` (`?status=` preselects), `/jobs/:id/edit` | `GET/POST /companies`, `POST/PATCH /jobs`, `POST /jobs/:id/notes` |
| `Notes.dc.html` | `/jobs/:id?tab=overview\|interviews\|notes\|contacts\|cover-letter` | `GET/PATCH/DELETE /jobs/:id`, notes, interviews, contacts endpoints |
| `Companies.dc.html` | `/companies` (`?open=<id>` opens the drawer) | `GET /companies`, `GET/PATCH /companies/:id`, `POST /companies` |
| `Contacts.dc.html` | `/contacts` (`?open=<id>`) | `GET/POST/PATCH/DELETE /contacts` |
| `Cover Letters.dc.html` | `/cover-letters` | `GET /jobs?cover_letter=`, `GET/PATCH /jobs/:id` |
| `Search.dc.html` | ⌘K palette (any page) | `GET /search` |
| — (no mockup) | `/login`, `/register`, `/forgot-password`, `/reset-password?token=` | `/auth/*` |
| `Job Tracker.dc.html` | **Ignore**: early "Sprig" concept (kanban, AI resume match). Out of scope. | — |

Not implemented from the mockups, because there's no data for them: offer equity/bonus, average-wait trends beyond the current snapshot, and the AI features in `Job Tracker.dc.html`.

## Rules that span the codebase

- **Per-user data isolation, two layers.** Every query filters by `req.user.id`, and someone else's row returns 404. Composite foreign keys (`jobs (company_id, user_id)`, `contacts (company_id, user_id)` and `(job_id, user_id)`) make cross-user references fail with 23503, which becomes a 400. `interviews` and `notes` have no `user_id`, so they check ownership by joining `jobs`.
- **Database errors map to HTTP in one place** (`errorHandler.js`): 23505 → 409; 23503, 23514 and 22P02 → 400. Rely on DB constraints (e.g. `salary_min <= salary_max`) rather than duplicating them, but the client also checks min ≤ max for instant feedback.
- **Status semantics.** Saved = planning to apply (`planned_apply_date`); `applied_date` = date actually applied (the form auto-fills today when leaving Saved). "Total applied" = every status except Saved. Offer uses `offer_respond_by`, Withdrawn uses `withdrawal_reason`, Rejected uses `rejection_stage`. The form only sends these for the matching status and clears them otherwise.
- **"Coming soon" window.** Saved jobs dated from `date` to `date + 6` (7 days, today included). The client always sends its local `date`.
- **Auth.** JWT (`sub` = user id, `tv` = `users.token_version`) in an httpOnly, `SameSite=Lax` cookie, `Secure` in production. The browser must call `/api` on the frontend's own origin (Vite proxy in dev, `client/vercel.json` rewrite in prod) so the cookie is first-party. Login compares against a dummy bcrypt hash for unknown emails, and forgot-password always returns the same message.
- **Password reset.** The raw token only ever appears in the email link; the DB stores its SHA-256. A new request invalidates older links, and the claim-and-update runs in one statement (single use). That statement also increments `token_version`, which signs out every session on every device, and the response clears the cookie. The link goes to `${CLIENT_URL}/reset-password?token=…`, which the React app handles.
- **Cover letter files.** PDF or DOCX, max 7 MB (`COVER_LETTER_*` in both constants files), in the **private** bucket `STORAGE_BUCKET` (default `cover-letters`) at `cover-letters/<jobId>/<uuid>-<name>.<ext>`. Flow (`coverLetterFileController.js`):
  1. `POST /jobs/:id/cover-letter/upload {file_name, content_type, size}` validates the type, size and extension, checks ownership, and returns `{upload_url, pathname, headers}`.
  2. The browser PUTs straight to storage (Vercel caps function bodies at ~4.5 MB). The signature covers type and size, so a different file is refused. This needs bucket CORS for the app's origin (`npm run storage:cors`).
  3. `PUT /jobs/:id/cover-letter/file {pathname, file_name}` checks the folder and the stored size and type (`HeadObject`), saves the key and deletes the replaced file. It also reads the file's text (`utils/extractText.js`: `unpdf` for PDF, `mammoth` for DOCX). That text fills `cover_letter` only when it is empty or blank; existing text is never overwritten. It returns `{file, extracted_text, cover_letter_filled}`.

     PDFs carry no paragraph structure, so lines are grouped by their position on the page. A vertical gap more than 1.35× the lower-quartile line gap starts a paragraph, and a line shorter than 70% of the widest keeps its line break. Scanned (image-only) or unreadable files give `extracted_text: null` and are still attached; there is no OCR.

  `GET .../file` checks ownership and 302s to a 5-minute signed link, because responses are capped at ~4.5 MB too. Deleting a job or the file deletes the object (best effort, logged on failure). Storage is per Neon branch: a new branch starts with a copy of the parent's files, so it needs its own `neon env pull` and `storage:cors`. `cover_letter_file_path` is never sent to the client; `toJobResponse()` strips it and exposes `has_cover_letter_file`.

## Deploying (Vercel)

**Live:** web app https://ai-job-tracker-beige.vercel.app (Vercel project `ai-job-tracker`, root `client/`); API https://ai-job-tracker-api.vercel.app (project `ai-job-tracker-api`, root `server/`), both on the Hobby team `onyekachukwu-aniakors-projects`. Both folders are linked with the Vercel CLI (`.vercel/` is git-ignored) and deploy with `vercel deploy --prod` run inside each folder. Git pushes do **not** deploy (no `vercel git connect` yet).

1. **Database**: dev and production share the one Neon `main` branch, and its `cover-letters` bucket. Run `npm run migrate` (from the root or `server/`) before deploying any change that adds a migration. To test without touching real data, create a Neon branch (`neon checkout test --create` in `server/`) and point `DATABASE_URL` at it.
2. **API project** (`server/`):
   - `server/vercel.json` sets `"framework": "express"`. Without it a CLI-created project builds nothing and every route returns 404. Vercel finds the app at `src/index.js` (default export).
   - Production env vars (already set):
     - `NODE_ENV=production`
     - `DATABASE_URL` (pooled)
     - `JWT_SECRET` (its own random value, not the dev one)
     - `JWT_EXPIRES_IN`
     - `CLIENT_URL=https://ai-job-tracker-beige.vercel.app`
     - `RESEND_API_KEY`, `EMAIL_FROM`
     - `PASSWORD_RESET_TTL_MINUTES`
     - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `STORAGE_BUCKET`
   - Change one with `vercel env add NAME --environment production --force` in `server/` (pipe the value through stdin), then redeploy.
   - `EMAIL_FROM` is still `onboarding@resend.dev`, which only delivers to the Resend account owner. Testers get reset emails only after a domain is verified in Resend and `EMAIL_FROM` uses it. A Gmail address can't be a sender.
   - If the web app's URL changes: update `CLIENT_URL`, redeploy the API, and run `npm run storage:cors -- https://<new-url>` in `server/` so browsers there can upload.
3. **Web app project** (`client/`): `client/vercel.json` sets `"framework": "vite"` and rewrites `/api/*` to the API project's domain, so the login cookie stays first-party. Every API call depends on that rewrite. Leave `VITE_API_URL` unset. The second rewrite sends all other paths to `index.html` for client-side routing (deep links and reset links).
4. **Smoke test after deploying**:
   - `GET <client-url>/api/health` should return `{"status":"ok","database":"connected","features":{"cover_letter_files":true}}`.
   - Sign up, add a job, then reload a deep link such as `/jobs/<id>`.
   - Upload a PDF on a job, download it, remove it.
   - Log out and back in.
   - Request a password reset and open the emailed link (only reaches the Resend account owner until a domain is verified). Another browser that was logged in should be sent to the login page.

## Gotchas

- `server/.env` holds the Neon credentials and `JWT_SECRET`; it is git-ignored. Never print its values.
- Tailwind v4 scans the whole `client/` folder. A CSS comment containing `*/` (such as a glob path) ends the comment early and breaks the build with "Missing opening (".
- On Windows PowerShell 5.1, avoid inline `node -e` scripts with backticks or `$`: pipe a single-quoted here-string to `node --input-type=module -` from `server/` instead.
- The npm cache on this machine has been corrupted before; if `npm install` fails with ENOENT in `_cacache`, run `npm cache verify` and retry.
