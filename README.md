# ChatApp

A full-stack, real-time messaging web application built with **React**, **Vite**, and **Firebase** (Authentication, Cloud Firestore, Realtime Database, and Cloud Storage), featuring an editorial newspaper UI (Classic Newsprint light mode & Night Press dark mode).

**Live Demo:** https://chatapp-six-lyart.vercel.app/

---

## Problem Statement

Modern teams, study groups, and communities need instant messaging that works smoothly across desktop and mobile without complex backend server maintenance. Many beginner chat tutorials rely on insecure open database rules (`allow read, write: if true`), leak users' email addresses in public queries, allow duplicate 1-to-1 chats, or skip real presence, typing indicators, role permissions, and automated testing.

## Proposed Solution

ChatApp solves these issues with a clean, interview-ready serverless architecture:
- **Firebase Authentication** handles email/password accounts, Google Sign-In, email verification, password resets, and protected sessions.
- **Cloud Firestore** stores private account data (`users/{uid}`) separately from searchable public profiles (`publicProfiles/{uid}`), reserves unique usernames atomically via transactions (`usernames/{handle}`), prevents duplicate direct messages with deterministic IDs (`dm_<uidA>_<uidB>`), and enforces group RBAC (`owner`, `admin`, `member`) and mutual user blocking in deny-by-default security rules.
- **Firebase Realtime Database** powers low-latency online/away/DND/offline presence (with server-side `onDisconnect()` last-seen tracking) and ephemeral typing indicators.
- **Firebase Cloud Storage** handles validated image and document sharing (5 MB limit, MIME filtering, participant-only access via cross-service rules) with graceful degradation when Storage is disabled.

---

## Key Features

- **Authentication**: Email/password registration with atomic unique usernames, Google Sign-In, confirm-password validation, show/hide password toggles, email verification flow, forgot/reset password, and protected routes.
- **User Profiles & Presence**: Editable display name, bio, avatar upload with initials fallback, availability states (`Online`, `Away`, `Do Not Disturb`, `Appear Offline`), real-time last-seen tracking, and secure reauthenticated password changes.
- **Real-Time Messaging**: 1-to-1 private chats, private groups, and discoverable public chatrooms with instant delivery, emoji picker, replies, message editing (`(edited)`), soft deletion, copy to clipboard, 6 emoji reactions (`👍 ❤️ 😂 😮 😢 🔥`), live typing indicators, true read receipts (`Sent` / `Read`), accurate unread badges, date separators, pagination for older messages, and client-side search over loaded history.
- **Media & File Sharing**: Image previews, PDF/document attachments, download links, upload progress bar, pre-send attachment removal, and 5 MB + file-type validation.
- **Discovery, Groups & Safety**: Debounced user search (no email leakage), group creation, member management, owner/admin/member permissions, database-enforced user blocking, and message abuse reporting.
- **Modern Accessible UI**: Dark, Light, and System themes (`#2f6fed` accent), responsive desktop/tablet/mobile layouts, native `<dialog>` modals, keyboard focus rings, loading skeletons, empty states, and toast notifications.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Plain CSS (Design Tokens), Lucide React |
| Authentication | Firebase Authentication (Email/Password + Google OAuth) |
| Primary Database | Cloud Firestore (Modular v12 SDK, Transactions, Composite Indexes) |
| Ephemeral State | Firebase Realtime Database (Presence & Typing Indicators) |
| File Storage | Firebase Cloud Storage (5 MB & MIME Validation) |
| Testing | Vitest, React Testing Library, `@firebase/rules-unit-testing`, Playwright, Firebase Emulator Suite |
| CI / DevOps | GitHub Actions, ESLint, Firebase Hosting |

---

## Screenshots

> Captured directly from the running application against the local Firebase Emulator Suite during automated two-user E2E verification.

### Login Page (Newspaper Masthead)
![Login Page](docs/screenshots/01-login-newspaper.png)

### Real-Time Chat (Classic Newsprint Edition — Replies, Reactions, Edits, Read Receipts, Attachment)
![Desktop Chat Newsprint](docs/screenshots/02-chat-newsprint.png)

### Group Info & Role Management (Owner / Admin / Member)
![Group Management Modal](docs/screenshots/03-group-management.png)

### Real-Time Chat (Night Press Dark Mode)
![Desktop Chat Night Edition](docs/screenshots/04-chat-dark.png)

### Responsive Mobile View
![Mobile Chat View](docs/screenshots/05-mobile-chat.png)

---

## System Architecture

```mermaid
flowchart TB
  Browser["React + Vite SPA"]
  Services["Service Layer (auth, user, chat, presence, storage)"]
  Auth["Firebase Auth"]
  FS["Cloud Firestore + Security Rules"]
  RTDB["Realtime Database + Presence/Typing"]
  Storage["Cloud Storage + Cross-Service Rules"]
  Hosting["Firebase Hosting (dist SPA)"]

  Hosting --> Browser --> Services
  Services --> Auth
  Services --> FS
  Services --> RTDB
  Services --> Storage
```

See detailed documentation:
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema & Indexes](docs/DATABASE.md)
- [Security Rules & Limitations](docs/SECURITY.md)
- [Testing & Verification](docs/TESTING.md)
- [Interview Preparation Guide (28 Q&As)](docs/INTERVIEW_GUIDE.md)

---

## Database Architecture Summary

- `users/{userId}` — Private account data & email (owner-only)
- `users/{userId}/conversationStates/{conversationId}` — Per-user read cursor & mute settings
- `users/{userId}/blockedUsers/{blockedUserId}` — Mutual block list enforced by security rules
- `publicProfiles/{userId}` — Public searchable profile (no email field allowed)
- `usernames/{normalizedUsername}` — Atomic unique username reservation
- `conversations/{conversationId}` — Direct (`dm_<uidA>_<uidB>`), private `group`, and `public` rooms
- `conversations/{conversationId}/members/{userId}` — Role metadata (`owner`, `admin`, `member`)
- `conversations/{conversationId}/messages/{messageId}` — Messages, replies, attachments, and per-user reactions
- `reports/{reportId}` — Append-only message abuse reports
- Realtime Database `/status/{uid}` and `/typing/{conversationId}/{uid}` — Live presence and typing indicators

---

## Installation & Environment Configuration

### Prerequisites
- Node.js 20+ (tested on Node.js 22 / 24)
- Java 21+ (required only if running the local Firebase Emulator Suite)

### 1. Clone and install dependencies
```bash
git clone <your-private-repo-url>
cd chatapp
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Fill in your Firebase web app config values:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_DATABASE_URL=https://your_project_id-default-rtdb.firebaseio.com

VITE_USE_FIREBASE_EMULATORS=false
VITE_ENABLE_STORAGE=true
```

> Never commit `.env` or service account files to Git. `.gitignore` excludes `.env`, `.env.*` (except `.env.example`), `node_modules`, `dist`, and `.firebase`.

---

## Firebase Console Setup (for Live Cloud Deployment)

1. Open [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Add a **Web App** and copy the config values into `.env`.
3. Enable **Authentication** -> Sign-in methods: **Email/Password** and **Google**.
4. Create **Cloud Firestore** in production mode (we deploy our own `firestore.rules`).
5. Create **Realtime Database** and copy its database URL into `VITE_FIREBASE_DATABASE_URL`.
6. Optionally enable **Firebase Storage** (if your Firebase plan does not enable Storage, set `VITE_ENABLE_STORAGE=false` in `.env` — text chat works fully with upload buttons disabled gracefully).
7. Update `.firebaserc` with your real Firebase project ID.

---

## Running Locally

### Option A: Against Local Firebase Emulators (Zero Cloud Account Needed)
Terminal 1 — start Auth, Firestore, Realtime Database, and Storage emulators:
```bash
npm run emulators
```

Terminal 2 — start Vite connected to the local emulators:
```bash
VITE_USE_FIREBASE_EMULATORS=true npm run dev
```

### Option B: Against Your Cloud Firebase Project
Make sure `.env` is filled in with `VITE_USE_FIREBASE_EMULATORS=false`, then run:
```bash
npm run dev
```

---

## Running Tests & Quality Checks

```bash
# Lint with ESLint
npm run lint

# Unit and component tests (Vitest + React Testing Library)
npm test

# Firebase Security Rules tests (Firestore + RTDB + Storage Emulators)
npm run test:rules:emulated

# Full two-user real-time E2E browser tests (Playwright + Firebase Emulators)
npm run test:e2e:emulated

# Production build & local preview
npm run build
npm run preview
```

---

## Deployment to Firebase Hosting

1. Authenticate with Firebase CLI:
   ```bash
   npx firebase-tools login
   ```
2. Select your Firebase project (or update `.firebaserc`):
   ```bash
   npx firebase-tools use <your-project-id>
   ```
3. Build the production bundle:
   ```bash
   npm run build
   ```
4. Deploy rules, indexes, and Hosting (include `storage` only if Storage is enabled on your project):
   ```bash
   npx firebase-tools deploy --only firestore,database,hosting
   # Or with Storage enabled:
   npx firebase-tools deploy --only firestore,database,storage,hosting
   ```
5. In **Firebase Console -> Authentication -> Settings -> Authorized domains**, verify your deployed `*.web.app` / `*.firebaseapp.com` domain is listed.

---

## Security Implementation & Known Limitations

- Deny-by-default security rules across Firestore, Realtime Database, and Cloud Storage (verified with automated rules tests).
- Private emails live exclusively in owner-only `users/{uid}` documents and are forbidden in `publicProfiles/{uid}`.
- **Known Limitations**:
  - Uses HTTPS/TLS transport encryption and Firebase encryption at rest, **not** client-side end-to-end encryption (E2EE).
  - In-conversation message search filters currently loaded messages client-side because Firestore does not provide native full-text search.
  - Per-user rate limiting and automated moderation queues are not included in a pure client + rules setup; production scale would add Firebase App Check and Cloud Functions.
  - Background push notifications when the browser tab is closed are not enabled (only in-app and active-session browser tab notifications with explicit user permission).

## Future Improvements

- Full-text server search integration (Algolia / Typesense)
- Cloud Functions for rate limiting, abuse moderation dashboard, and Firebase Cloud Messaging (FCM) background push notifications
- Voice messages and message pinning
- Optional client-side E2EE key exchange for secret chats
