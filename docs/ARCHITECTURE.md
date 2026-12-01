# ChatApp — System Architecture

## Overview

ChatApp is a client-rendered React + Vite single-page application (SPA) backed by a serverless Firebase platform. Each Firebase product is assigned to the workload it handles best:

- **Firebase Authentication**: Identity, email/password accounts, Google OAuth sign-in, session persistence, email verification, and password resets.
- **Cloud Firestore**: Durable structured data — private user accounts, searchable public profiles, unique username reservations, conversations, membership roles, messages, read cursors, block lists, and moderation reports.
- **Firebase Realtime Database (RTDB)**: Low-latency ephemeral state — online/away/DND/offline presence with `onDisconnect()` handlers and live typing indicators.
- **Firebase Cloud Storage**: Binary file attachments (images, PDFs, documents) and user avatars, validated for file type and 5 MB maximum size.
- **Firebase Hosting**: Static SPA asset hosting with `dist` output, immutable asset caching, and rewrite rules to `/index.html` for React Router deep links.

## High-Level Architecture Diagram

```mermaid
flowchart TB
  Browser["React + Vite SPA (Browser)"]
  Router["React Router (Protected Routes + Lazy Pages)"]
  Context["React Contexts (Auth, Theme, Toast)"]
  Hooks["Real-Time Hooks (useConversations, useMessages, usePresence, useTyping)"]
  Services["Service Layer (authService, userService, chatService, presenceService, storageService)"]

  Auth["Firebase Auth"]
  FS["Cloud Firestore + Security Rules"]
  RTDB["Realtime Database + Presence/Typing Rules"]
  Storage["Firebase Storage + Cross-Service Rules"]
  Hosting["Firebase Hosting (dist SPA)"]

  Hosting --> Browser
  Browser --> Router --> Context --> Hooks --> Services
  Services --> Auth
  Services --> FS
  Services --> RTDB
  Services --> Storage
```

## Frontend Layer Separation

Keeping the codebase readable for interviews and maintainable over time relies on strict separation of concerns:

| Layer | Directory | Responsibility |
| --- | --- | --- |
| Configuration & SDK Init | `src/services/firebase.js` | Initializes Firebase modular SDKs, connects optional local emulators, exposes feature flags (`isFirebaseConfigured`, `isStorageEnabled`). |
| Domain Services | `src/services/` | All Firebase reads, writes, transactions, batches, and listener setup. Presentation components never call Firestore/RTDB APIs directly. |
| Real-Time Hooks | `src/hooks/` | Manage `onSnapshot` and RTDB listener lifecycles, cleanup on unmount or conversation switch, message pagination, and debounced queries. |
| Global Context | `src/context/` | Holds lightweight app-wide state (`AuthContext`, `ThemeContext`, `ToastContext`) without introducing Redux boilerplate. |
| Pages & UI Components | `src/pages/`, `src/components/` | Purely declarative React views grouped by domain (`auth`, `chat`, `common`, `layout`). |
| Utilities | `src/utils/` | Pure validation, timestamp/file-size formatting, user-friendly error mapping, and notification helpers. |

## Key Engineering Decisions

### 1. Why Split Firestore and Realtime Database?
Cloud Firestore excels at structured queries, pagination, atomic transactions, and subcollection-level security rules, which makes it ideal for messages and group roles. However, Firestore has no built-in TCP disconnect hook (`onDisconnect`). Firebase Realtime Database maintains a persistent WebSocket connection and automatically executes `onDisconnect()` server-side even if a user's browser crashes or Wi-Fi drops, making it the standard Firebase solution for presence and typing indicators.

### 2. Why Deterministic Direct Message IDs?
Every 1-to-1 conversation uses the document ID `dm_<sortedUidA>_<sortedUidB>`. Both clients compute the exact same document ID independently, and Firestore security rules enforce this naming convention on creation. This prevents duplicate direct conversations even if two users click "Message" at the exact same millisecond.

### 3. Sequence-Based Unread Counts & Read Receipts (`messageSeq` / `readSeq`)
Each conversation stores a monotonic integer `messageSeq` incremented atomically inside the `sendMessage` transaction, while each participant updates only their own `readSeq[uid]` and `readBy[uid]` when viewing the conversation.
- **Unread count** for any user: `Math.max(0, conversation.messageSeq - (conversation.readSeq[uid] || 0))`.
- **Read receipt** for any sent message: marked `Read` once any other participant has `readSeq[otherUid] >= message.seq`.
This design scales cleanly across direct chats, private groups, and public rooms without requiring the sender to overwrite other users' documents.

### 4. Performance & Bundle Optimization
- All route pages are code-split using `React.lazy()` and `<Suspense>` in `src/App.jsx`.
- Vite splits `firebase-firestore`, `firebase-core`, `router`, and `icons` into dedicated vendor chunks.
- Initial message listeners fetch only the latest 30 messages (`orderBy("createdAt", "desc")`, `limit(30)`) and paginate older history on demand with `startAfter()`.
- User search queries are debounced (300 ms) via `useDebounce`.
