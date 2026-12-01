# ChatApp — Automated Testing & Verification Guide

ChatApp uses a three-layer testing strategy that verifies UI logic, Firebase security rules, and real two-user browser workflows without touching production accounts or production data.

## 1. Unit & Component Tests (Vitest + React Testing Library)

**Files:**
- `tests/unit/validators.test.js`
- `tests/unit/formatters.test.js`
- `tests/unit/components.test.jsx`

**Run command:**
```bash
npm test
```

**What is verified:**
- Username normalization and format validation (`3..24` chars, `[a-z0-9_]`)
- Display name, email, password strength, confirm password match, bio length, group name, and message length validation
- Upload validation (5 MB size ceiling, allowed image vs document MIME types, executable rejection)
- Deterministic direct conversation ID generation (`dm_<uidA>_<uidB>`) independent of user order
- Safe handling of pending `null` Firestore `serverTimestamp()` values
- Initials fallback in `Avatar` and presence indicator rendering
- `ProtectedRoute` redirection for unauthenticated visitors
- Dark/light theme switching and `localStorage` persistence
- Login validation, show/hide password toggle, registration password mismatch, and password reset submission
- `MessageInput` empty-state disabling and trimmed submission
- `MessageBubble` read receipt (`Read`), reaction toggle, edit, and delete controls

## 2. Firebase Security Rules Tests (Firestore + RTDB + Storage Emulators)

**File:** `tests/rules/securityRules.test.js`

**Run command (requires Java 21+ for Firebase Emulators):**
```bash
npm run test:rules:emulated
```

**What is verified (both `assertSucceeds` and `assertFails`):**
- Unauthenticated read/write denied across all Firestore collections, Realtime Database paths, and Storage buckets
- Private account isolation: owner can read/write `users/{uid}`, other users are denied; `publicProfiles/{uid}` rejects `email` injection
- Unique username reservation prevents overwriting existing usernames and denies `list` scraping
- Direct chat deterministic ID enforcement, DM ID squatting prevention (`group`/`public` cannot start with `dm_`), and outsider read/write denial
- Message impersonation prevention (`senderId == request.auth.uid`), edit/delete ownership enforcement, per-user tamper-proof reaction allowlist
- Database-level blocking: once User B adds User A to `blockedUsers`, Firestore rejects User A's direct messages
- Group RBAC (`owner`, `admin`, `member`): outsiders cannot read/join private groups, regular members cannot self-promote or rename, owners can promote to admin, admins can update group info but cannot remove the owner
- Public room self-join allowed only with `role: 'member'` (admin self-join rejected)
- Append-only abuse reports (self-reports and updates rejected)
- RTDB owner-only writes on `/status/$uid` and `/typing/$conversationId/$uid`
- Storage 5 MB & MIME validation plus cross-service `firestore.get()` participant check on private conversation attachments

## 3. Multi-User Real-Time End-to-End Tests (Playwright + Firebase Emulators)

**File:** `tests/e2e/chatapp.spec.js`

**Run command:**
```bash
npm run test:e2e:emulated
```

Spins up Firebase Auth, Firestore, Realtime Database, and Storage emulators alongside the Vite server (`VITE_USE_FIREBASE_EMULATORS=true`) and launches **two independent browser contexts** (`Alice` and `Bob`) simultaneously to verify:
- Landing page rendering & protected route redirect
- Account registration + email verification screen
- Duplicate username rejection with clean rollback
- Logout, wrong-password error handling, password reset request, and valid login
- Profile editing
- User discovery without exposing private email addresses
- Live two-user direct messaging, unread badge increment, real read receipts (`Read`), live typing indicator, emoji reactions, replies, message edits (`(edited)`), soft deletion (`This message was deleted`), and real PNG image upload through the Storage emulator
- Private group creation, group messaging, and owner promoting a member to Admin
- Dark and light theme switching
- Mobile responsive viewport (`390x844`) switching between conversation list and full-screen chat with Back navigation
- Zero uncaught browser page errors

## 4. Lint, Build, and Production Preview

```bash
npm run lint
npm run build
npm run preview
```
