# ElimuTrack Teacher

A mobile-first teacher portal for ElimuTrack. Teachers sign in with the account their school administrator created, see only the tasks allocated to them, and work through their classes from a phone.

## What teachers can do

- **Sign in** with the school username and password created by the admin.
- **Set their own login** on first sign-in (the temporary password is replaced before the workspace unlocks).
- **See only their classes and tasks** — navigation and every service screen are gated by the admin's grants.
- **Attendance** — mark present/absent, mark the whole class present, choose the register day.
- **Marksbook** — switch learning area, enter scores 0–100, see EE/ME/AE/BE rubrics, save in one action.
- **Schemes of work** — choose class, learning area and term, tick the KICD strands, and build the term scheme; edit rows, print the whole scheme, or jump from a lesson to its plan and record.
- **Lesson plans** — create, edit, view and print plans in the school's own template (fetched from the Worker), with the lesson's scheme content filled in.
- **Record of work** — log what was actually taught, with class size, absences and homework.
- **Learner progress** — stage-based progress notes with history.
- **Timetable** — the teacher's own weekly lessons and rooms.
- **Observations** — quick qualitative notes, with a random learner picker.
- **Broadsheet** — ranked class performance, subject means and KNEC CSV export.
- **Report cards** — competency report cards from live marks, print ready.
- **Pathway guidance** — senior-school recommendations from assessment data.
- **KICD designs and approved resources** — browse official curriculum designs and KICD-approved materials.
- **Fee payments** — balances, M-PESA receipt posting and recent receipts.
- **Guardian WhatsApp** — compose and audit messages through the school's Evolution API sender.
- **My account** — assigned classes, enabled tasks, login change, sign out.

## Run locally

The app talks to the existing school Worker. During development Vite proxies `/api` to the live site so the login cookie is first-party. Point it at a local Worker instead (for example `npm run serve` in the repository root, which listens on port 8787) with `VITE_API_PROXY`:

```bash
npm install
npm run dev

# against a local Worker on http://localhost:8787
VITE_API_PROXY=http://localhost:8787 npm run dev
```

Open `http://localhost:5174` on the computer, or use the QR/network URL on a phone on the same Wi-Fi.

Build and typecheck:

```bash
npm run build
```

## Connecting a separately hosted build

By default the app calls `/api` on its own origin. To host the frontend on a different domain, set `VITE_API_BASE` to the Worker origin at build time:

```bash
VITE_API_BASE=https://your-school-worker.example.com npm run build
```

For that deployment model the Worker must allow the frontend origin with credentials, and its session cookie is third-party. The recommended production setup is to serve this app from the **same origin** as the Worker (for example under `/teacher`). Capacitor builds are configured with an HTTPS WebView origin and should also be pointed at the same Worker origin.

## Install on a phone (PWA)

1. Deploy the `dist` output over HTTPS.
2. On Android Chrome: menu → **Add to Home screen**.
3. On iPhone Safari: Share → **Add to Home Screen**.

The app uses the manifest in `public/manifest.webmanifest`, a standalone display mode and safe-area spacing for notched phones.

## Package as a native app (optional)

Capacitor config is included (`capacitor.config.ts`). After building:

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run build
npx cap sync android
npx cap open android
```

The Android build needs Android Studio / the Android SDK. Nothing here is uploaded automatically.

## Access model

The app never hard-codes feature access. On boot it reads `GET /api/session` and uses:

- `services` — which task screens appear (admin keeps full access).
- `streams` — the teacher's assigned classes.
- `staff.mustChangeLogin` — locks the app to the password-change screen until cleared.
- `role` and `tenant` — school context.

Admin-only routes (staff management, settings, billing, KICD maintenance) are deliberately not present in the teacher app.

## Notes

- Marks, attendance, payments and messages are stored by the existing Worker/D1 API.
- No credentials or API keys live in this project.
- This repo is intentionally standalone from the desktop SPA.
