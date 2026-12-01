# ChatApp — Security Architecture & Limitations

## Core Security Principles

Because Firebase web configuration values (`apiKey`, `projectId`, `appId`, etc.) are necessarily shipped to the browser, **client configuration is never treated as a secret**. All real security is enforced server-side by Firebase Authentication and deny-by-default security rules across Cloud Firestore, Realtime Database, and Cloud Storage.

## 1. Authentication & Session Controls
- Firebase Auth manages password hashing, token issuance, and session persistence.
- Protected routes (`ProtectedRoute.jsx`) prevent unauthenticated rendering of `/chat`, `/profile`, `/discover`, `/groups`, `/settings`, and `/verify-email`.
- Registration atomically reserves a unique username in a Firestore transaction and deletes the newly created Auth account if username reservation fails, preventing orphaned accounts.
- Password changes require explicit reauthentication (`reauthenticateWithCredential`) using the user's current password.
- Email verification is dispatched on sign-up, with a dedicated `/verify-email` workflow and status indicator.

## 2. Cloud Firestore Security Rules (`firestore.rules`)
- **Deny-by-default**: Final catch-all `match /{document=**} { allow read, write: if false; }`.
- **Strict PII isolation**: `users/{userId}` (containing private `email` and preferences) is accessible only to `request.auth.uid == userId`. `publicProfiles/{userId}` validates exact allowed keys so `email` can never be written there.
- **No impersonation**: Message `create` requires `senderId == request.auth.uid` and `createdAt == request.time`.
- **Tamper-proof reactions**: `reactions` is keyed by `uid`, and update rules verify `reactions.diff(resource.data.reactions).affectedKeys().hasOnly([request.auth.uid])` plus an allowlist of the 6 supported emojis.
- **Duplicate & squatting prevention**: Direct conversations must use `dm_<uidA>_<uidB>` with sorted UIDs; `group` and `public` conversations are blocked from using IDs starting with `dm_`.
- **Database-enforced blocking**: Creating a direct chat, sending/updating a direct message, or adding a member to a group checks `isBlockedEitherWay(uidA, uidB)` against both users' private `blockedUsers` subcollections.
- **Group RBAC (`owner`, `admin`, `member`)**:
  - Regular members cannot modify group metadata, add/remove others, or promote themselves.
  - Only `owner` can promote `member` -> `admin` or demote `admin` -> `member`.
  - Admins can update group info, add/remove regular `member` users, and moderate (soft-delete) messages, but cannot remove the `owner` or other `admin`s.
  - Outsiders cannot read or join private `group` conversations.
- **Input validation & XSS hygiene**: Exact field allowlists (`hasOnly`), string length bounds (e.g., 2000-char messages, 240-char bio), `http(s)://` URL checks (blocking `javascript:` URIs), and scoped attachment paths (`conversations/<convId>/<senderId>/<filename>`).

## 3. Realtime Database Security Rules (`database.rules.json`)
- Root `.read` and `.write` default to `false`.
- `/status/$uid` and `/typing/$conversationId/$uid` require `auth != null && auth.uid === $uid` for writes, with `.validate` schema rules on field names, state enums, and string lengths.

## 4. Cloud Storage Security Rules (`storage.rules`)
- Root catch-all denies all reads and writes.
- `avatars/{userId}/{fileName}`: writable only by `userId`, max 5 MB, image MIME types only (`jpeg`, `png`, `webp`, `gif`).
- `conversations/{conversationId}/{userId}/{fileName}`: cross-service `firestore.get()` verifies the requester is a participant in `conversations/{conversationId}` (or that it is a `public` room), enforces `request.auth.uid == userId` on write, 5 MB cap, and safe document/image MIME types.

## 5. Dependency Security Check
Running `npm audit --omit=dev` flags transitive advisories in `@grpc/grpc-js <=1.13.5` pulled in by `@firebase/firestore` for Node.js environments. The browser bundle built by Vite does not execute `@grpc/grpc-js` (it communicates with Firestore over HTTPS/WebChannel). No runtime vulnerabilities exist in our browser code or React dependencies.

## 6. Honest Security Limitations
1. **No End-to-End Encryption (E2EE)**: Data is encrypted in transit (HTTPS/TLS) and at rest by Google Cloud/Firebase, which is **transport and storage encryption**, not E2EE. Project administrators with Firebase Console access can view stored documents.
2. **Serverless Rate Limiting**: Firestore security rules cannot natively enforce per-minute message rate limits (e.g., max 20 messages/minute) without Cloud Functions or a backend proxy. Production deployments should enable **Firebase App Check** and consider Cloud Functions for abuse throttling.
3. **RTDB Cross-Service Membership Check**: Realtime Database rules cannot execute `firestore.get()`, so typing indicators validate `auth.uid === $uid` on write and `auth != null` on read rather than checking Firestore `participantIds`. Only ephemeral display names and timestamps are stored in `/typing`.
4. **Moderation Workflow**: Abuse reports are safely recorded in the append-only `reports` collection, but reviewing and resolving reports requires a future admin dashboard or Firebase Console review.
