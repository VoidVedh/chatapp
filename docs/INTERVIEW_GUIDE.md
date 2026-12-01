# ChatApp — Technical Interview Preparation Guide

This guide explains every part of ChatApp in plain English so you can walk an interviewer through the architecture, design trade-offs, and code with confidence.

---

## Part 1: Core Concepts Explained Simply

### 1. How React Works in This Project
React breaks the UI into small, reusable components (`ConversationList`, `MessageBubble`, `MessageInput`, `Avatar`, `Modal`). Whenever state changes — for example, when a new message arrives from Firestore or the user types in the input box — React updates only the affected parts of the DOM cleanly instead of reloading the page.

### 2. Why Vite Is Used
Vite is the build tool and dev server. During development, Vite serves native ES modules directly to the browser so startup and Hot Module Replacement (HMR) happen in milliseconds. For production (`npm run build`), Vite bundles and minifies the code into optimized static chunks inside `dist/`, including route-level code splitting with `React.lazy()`.

### 3. How Firebase Authentication Works
Firebase Auth handles account creation, password hashing, Google OAuth popups, email verification, and password reset emails. When a user signs in, Firebase issues a short-lived signed JWT ID token stored in browser persistence (`browserLocalPersistence`). Every Firestore, Realtime Database, and Storage request automatically attaches that token so security rules can verify `request.auth.uid`.

### 4. How Firestore Stores Messages
Messages live in a subcollection under each conversation: `conversations/{conversationId}/messages/{messageId}`. Using a subcollection instead of an array inside the conversation document avoids Firestore's 1 MB document size limit and allows efficient cursor-based pagination (`orderBy("createdAt", "desc")`, `limit(30)`, `startAfter()`).

### 5. How Real-Time Messaging Works
Instead of polling an API every few seconds, `useMessages` and `useConversations` attach Firestore `onSnapshot()` listeners. Firestore pushes document additions, edits, soft deletes, reactions, and read-receipt updates over a persistent connection in real time. Every `useEffect` returns the `unsubscribe()` function so listeners are torn down cleanly when switching chats or unmounting.

### 6. How React Hooks Are Used
- `useState`: Local UI state (form inputs, active modal, editing state).
- `useEffect`: Subscribing to Firebase Auth, Firestore `onSnapshot`, and RTDB `onValue`, with cleanup functions to prevent memory leaks.
- `useRef`: Auto-scrolling the message list (`bottomRef`), managing hidden `<input type="file">` triggers, controlling native `<dialog>` modals, and tracking typing debounce timers.
- `useMemo` & `useCallback`: Avoiding unnecessary re-subscriptions (`usePresence` key derivation) and stabilizing callbacks passed into hooks.
- Custom hooks (`useConversations`, `useMessages`, `usePresence`, `useTyping`, `useDebounce`) keep page components short and readable.

### 7. How Presence Detection Works
Firestore cannot detect when a browser tab closes abruptly. ChatApp uses Firebase Realtime Database's special `.info/connected` path together with `onDisconnect()`. When a user connects, the client registers an `onDisconnect().set({ state: 'offline', lastChanged: serverTimestamp() })` handler on Firebase's server, then sets the user's status to `online` (or `away`/`dnd`). If their internet drops or laptop closes, Firebase executes the offline write automatically.

### 8. How Typing Indicators Work
Typing state is ephemeral — storing it in Firestore would waste paid writes. Instead, typing writes a tiny object to RTDB at `/typing/{conversationId}/{uid}` with an `onDisconnect().remove()` hook and a 2.8-second idle timeout. When the user sends the message or pauses typing, the node is removed immediately.

### 9. How Read Receipts Work
Every conversation maintains a monotonic `messageSeq` integer that increments inside the `sendMessage` transaction, and each message stores its own `seq`. When a recipient opens or views the conversation, `markConversationRead` updates `readSeq[recipientUid] = conversation.messageSeq` and `readBy[recipientUid] = serverTimestamp()`. A sent message shows a double-check **Read** indicator only when another participant's `readSeq` is greater than or equal to `message.seq`.

### 10. How Group Permissions Work
Each group stores member roles in `conversations/{id}/members/{uid}` (`owner`, `admin`, `member`). Both the UI and Firestore security rules enforce the hierarchy: only `owner` can promote/demote admins; `owner` and `admin` can edit group info, manage regular members, and moderate messages; regular members can only chat, react, and leave.

### 11. How Database Security Rules Work
Security rules run on Google's servers before any read or write executes. ChatApp follows **deny-by-default**: every path is denied unless an explicit rule validates `request.auth`, document ownership/membership, exact field names (`hasOnly`), data types, string lengths, immutable fields, and mutual block lists.

### 12. How GitHub Actions Works
`.github/workflows/ci.yml` runs automatically on every push and pull request to `main`. It spins up an Ubuntu runner with Node.js 22, installs exact dependencies via `npm ci`, runs ESLint (`npm run lint`), runs Vitest unit tests (`npm test`), and verifies the production Vite bundle compiles (`npm run build`).

### 13. How Firebase Hosting Works
`firebase.json` points Hosting at the Vite build output folder `dist/` and adds a catch-all rewrite (`**` -> `/index.html`) so refreshing deep React Router URLs like `/chat/dm_123` or `/settings` never returns a 404. Hashed static assets get 1-year immutable cache headers while `index.html` uses `no-cache` so users always load the latest release.

### 14. Real Challenges Faced & How We Solved Them
1. **Preventing duplicate 1-to-1 chats**: Solved using deterministic document IDs (`dm_<sortedUidA>_<sortedUidB>`) validated inside Firestore security rules.
2. **Preventing orphan accounts on duplicate usernames**: Solved by reserving `usernames/{normalized}` inside a Firestore transaction after Auth creation and deleting the new Auth user if the username already exists.
3. **Keeping reactions tamper-proof in rules**: Storing `reactions` as `{ [uid]: ['👍', ...] }` instead of `{ '👍': [uid1, uid2] }` lets Firestore rules verify `diff().affectedKeys().hasOnly([request.auth.uid])`, making it impossible for a user to alter someone else's reactions.
4. **Firestore 1,000-expression CEL budget on complex `update` rules**: Caught directly during Firebase Emulator testing when evaluating multiple `conversations` update branches. Solved by short-circuiting on `changed.hasOnly(...)` first and validating only mutable fields per branch.
5. **Firebase v12 compat package deduplication**: Diagnosed a dual `@firebase/app-compat` version mismatch in `node_modules` when running `@firebase/rules-unit-testing`, fixed cleanly with `npm dedupe`.

---

## Part 2: 28 Project-Specific Interview Questions & Answers

1. **Q: Why did you choose Firebase instead of building a custom Express + Socket.IO backend?**
   **A:** Firebase gave us production authentication, real-time WebSocket syncing, offline resilience, file storage, and CDN hosting with minimal DevOps overhead, while still letting us implement real access-control rules, atomic transactions, and data modeling cleanly.

2. **Q: Aren't Firebase API keys exposed in the frontend `.env` bundle? Isn't that a security bug?**
   **A:** No — Firebase web config values only identify the Firebase project; they do not grant database privileges. Actual authorization is enforced server-side by Firebase Authentication tokens and our deny-by-default Firestore, RTDB, and Storage security rules.

3. **Q: How do you prevent users from seeing each other's private email addresses during user search?**
   **A:** We separate `users/{uid}` (private account data containing `email` and preferences, readable only by `uid`) from `publicProfiles/{uid}` (searchable public directory whose security rule explicitly forbids an `email` field).

4. **Q: How do you guarantee usernames are unique if two users sign up with `alex_01` at the exact same time?**
   **A:** Registration runs a Firestore `runTransaction()` that reads `usernames/alex_01`. Firestore transactions use optimistic concurrency control, so only one transaction can create the document; the second sees it exists, throws `USERNAME_TAKEN`, and rolls back by deleting its temporary Auth account.

5. **Q: Why did you store messages in a subcollection instead of an array inside the conversation document?**
   **A:** Firestore documents have a strict 1 MB limit and rewrite the whole array on updates. A subcollection (`conversations/{id}/messages/{msgId}`) supports unlimited messages, cheap pagination with `limit()` and `startAfter()`, and per-message security rules.

6. **Q: How does your app avoid downloading the entire chat history when opening a busy room?**
   **A:** `subscribeToLatestMessages` queries with `orderBy("createdAt", "desc")` and `limit(30)`, then reverses the 30 docs for chronological display. Older messages are fetched on demand using `startAfter(oldestDoc)`.

7. **Q: What happens to `createdAt` right after a user sends a message with `serverTimestamp()`?**
   **A:** Firestore triggers an immediate local optimistic snapshot where `createdAt` is temporarily `null` until the server confirms the timestamp. Our formatter (`formatTime`) checks for `null` and shows `"Sending..."` instead of crashing on `.toDate()`.

8. **Q: How do you prevent memory leaks from real-time listeners?**
   **A:** Every `onSnapshot()` and RTDB `onValue()` listener is created inside a `useEffect` that returns an `unsubscribe()` cleanup function. When a user switches chats or logs out, React runs the cleanup automatically.

9. **Q: Why use BOTH Cloud Firestore and Firebase Realtime Database?**
   **A:** Firestore is better for structured queries, indexing, transactions, and rich RBAC rules, while RTDB provides native `onDisconnect()` hooks for accurate online presence and low-cost ephemeral typing indicators.

10. **Q: How does `onDisconnect()` detect when someone closes their laptop without clicking Sign Out?**
    **A:** When the client connects to RTDB (`.info/connected === true`), it registers an `onDisconnect()` operation on Firebase's server. When the underlying WebSocket closes or times out, Firebase's server automatically writes `{ state: 'offline', lastChanged: serverTimestamp() }`.

11. **Q: How do you prevent duplicate 1-to-1 conversations between Alice and Bob?**
    **A:** Both clients compute `dm_${[uidA, uidB].sort().join('_')}` and check `getDoc()` before creating. Firestore rules also require direct chat IDs to match that exact sorted pattern, so duplicates are structurally impossible.

12. **Q: What stops an attacker from pre-creating a public room named `dm_alice_bob` to hijack Alice and Bob's DM?**
    **A:** Our Firestore `conversations` `create` rule explicitly checks `!conversationId.matches('^dm_.*')` for `group` and `public` conversations.

13. **Q: How are read receipts calculated without simulating them?**
    **A:** Sending a message atomically increments `conversation.messageSeq` and stamps `seq` on the message. When another user views the chat, they update `readSeq[theirUid] = conversation.messageSeq`. A message shows as Read only when another participant's `readSeq >= message.seq`.

14. **Q: How do unread counts work without the sender writing to the recipient's private documents?**
    **A:** Unread count is derived directly as `Math.max(0, conversation.messageSeq - (conversation.readSeq[myUid] || 0))`. The sender only increments `messageSeq`, and each user only updates their own `readSeq[uid]`.

15. **Q: How do you enforce user blocking at the database level rather than only hiding the input in React?**
    **A:** Blocking writes `users/{myUid}/blockedUsers/{targetUid}`. Firestore security rules run `isBlockedEitherWay(uidA, uidB)` on DM creation, DM message creation/updates, and group member additions, rejecting writes even from crafted direct API requests.

16. **Q: How do you prevent a user from editing or deleting someone else's message reactions?**
    **A:** `reactions` is stored as a map `{ [uid]: string[] }`. The Firestore update rule checks `request.resource.data.reactions.diff(resource.data.reactions).affectedKeys().hasOnly([request.auth.uid])`, so users can only mutate their own entry.

17. **Q: How do you stop a regular group member from promoting themselves to Admin?**
    **A:** Only `conversations/{id}/members/{uid}` updates from a user whose existing member document has `role == 'owner'` are allowed, and the rule also enforces `memberUid != request.auth.uid` and `resource.data.role != 'owner'`.

18. **Q: Why use soft deletion (`isDeleted: true`) instead of only hard-deleting messages?**
    **A:** Soft deletion clears the message text and attachment while keeping a placeholder ("This message was deleted") so reply threads remain understandable and conversation previews stay consistent.

19. **Q: How does `chatService.js` keep the conversation sidebar preview in sync when the latest message is edited or deleted?**
    **A:** `editMessage` and `deleteMessage` check whether `messageId === conversation.lastMessage.id` and update both the message document and `conversation.lastMessage` atomically inside a `writeBatch()`.

20. **Q: Why don't you store Base64 images directly inside Firestore message documents?**
    **A:** Base64 increases payload size by ~33%, quickly approaches Firestore's 1 MB document cap, bloats real-time bandwidth for every listener, and makes CDN caching impossible. Files belong in Firebase Storage, with only lightweight metadata and download URLs in Firestore.

21. **Q: How does Firebase Storage prevent someone outside a private chat from downloading an attached PDF?**
    **A:** `storage.rules` uses Firebase cross-service rules (`firestore.get(...)`) to verify that `request.auth.uid` is in `conversations/{conversationId}.participantIds` before allowing reads or writes, plus validates file size (`<= 5 MB`) and MIME types.

22. **Q: Is ChatApp end-to-end encrypted?**
    **A:** No, and we explicitly document that in `PrivacyPage` and `docs/SECURITY.md`. Firebase provides TLS encryption in transit and encryption at rest on Google Cloud, which is different from client-side E2EE (where keys never leave user devices).

23. **Q: Why did you debounce user search queries?**
    **A:** Without debouncing, typing a 10-letter username would trigger 10 separate pairs of Firestore queries. Debouncing by 300 ms with `useDebounce` cuts unnecessary reads and prevents out-of-order UI flickers.

24. **Q: How does your in-conversation search work, and what is its limitation?**
    **A:** Firestore does not have native substring/full-text search, so in-conversation search filters currently loaded messages client-side and clearly informs the user that loading older messages expands the searchable range.

25. **Q: How did you implement dark and light mode without a flash of the wrong theme on reload?**
    **A:** `index.html` includes a tiny synchronous inline script right after `<meta name="color-scheme" content="light dark">` that reads `localStorage` and sets `data-theme` before React mounts, combined with CSS custom properties in `src/styles/tokens.css`.

26. **Q: How did you make dialogs and forms accessible?**
    **A:** Modals use the native HTML `<dialog>` element opened with `.showModal()` for built-in top-layer rendering, inert backgrounds, focus management, and `Esc` dismissal. Forms use explicit `<label htmlFor>`, proper `autocomplete` attributes (`current-password`, `new-password`), visible `:focus-visible` outlines, and ARIA live announcements for toasts and typing indicators.

27. **Q: How do you test security rules without touching production data?**
    **A:** We run `@firebase/rules-unit-testing` against the local Firebase Emulator Suite (`tests/rules/securityRules.test.js`), testing both `assertSucceeds` (legitimate operations) and `assertFails` (unauthorized reads, spoofing, privilege escalation, blocking bypasses, invalid MIME uploads).

28. **Q: How did you verify real-time two-user messaging automatically?**
    **A:** Our Playwright E2E suite (`tests/e2e/chatapp.spec.js`) opens two independent browser contexts (`Alice` and `Bob`) connected to the local Firebase Emulators and verifies live registration, duplicate username blocking, real-time messaging, unread badges, typing indicators, read receipts, reactions, edits, deletes, image uploads, group admin promotion, theme toggling, and mobile navigation.
