# ChatApp — Database Architecture

ChatApp uses **Cloud Firestore** for durable application data and **Firebase Realtime Database** for ephemeral presence and typing state.

## Entity Relationship Overview

```mermaid
erDiagram
  USERS ||--o{ CONVERSATION_STATES : tracks
  USERS ||--o{ BLOCKED_USERS : blocks
  USERS ||--|| PUBLIC_PROFILES : mirrors_public_fields
  USERS ||--|| USERNAMES : reserves
  CONVERSATIONS ||--o{ MEMBERS : has_roles
  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ REPORTS : submits
```

## Cloud Firestore Collections

### 1. `users/{userId}` (Private Account Data)
Readable and writable **only** by the owning user (`request.auth.uid == userId`). Stores PII and settings so emails never appear in public queries.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | `string` | Immutable Firebase Auth UID |
| `email` | `string` | Private email address (max 254 chars) |
| `username` | `string` | Normalized unique handle (`3..24` chars) |
| `displayName` | `string` | Visible name (`1..60` chars) |
| `photoURL` | `string` | Empty string or `http(s)://` URL |
| `bio` | `string` | Optional bio (max 240 chars) |
| `availability` | `string` | `'online' \| 'away' \| 'dnd' \| 'offline'` |
| `preferences` | `map` | `{ theme, notifications, sound }` |
| `createdAt`, `updatedAt` | `timestamp` | Server timestamps |

### 2. `publicProfiles/{userId}` (Searchable Public Directory)
Readable by any signed-in user; writable only by `userId`. Explicitly forbids an `email` field in security rules.

| Field | Type | Notes |
| --- | --- | --- |
| `uid`, `username`, `displayName`, `photoURL`, `bio`, `availability` | — | Mirrors non-private profile fields |
| `usernameLower`, `displayNameLower` | `string` | Lowercased copies for case-insensitive prefix search |
| `createdAt`, `updatedAt` | `timestamp` | Server timestamps |

### 3. `usernames/{normalizedUsername}` (Atomic Uniqueness Lock)
Document ID is the lowercase username matching `^[a-z0-9_]{3,24}$`. Created inside the registration `runTransaction()` alongside `users/{uid}` and `publicProfiles/{uid}` to guarantee atomic uniqueness without race conditions. Collection `list` is denied.

### 4. `users/{userId}/conversationStates/{conversationId}`
Per-user private cursor state (`conversationId`, `lastReadAt`, `lastReadSeq`, `muted`, `updatedAt`).

### 5. `users/{userId}/blockedUsers/{blockedUserId}`
Per-user block list (`blockedUid`, `username`, `displayName`, `createdAt`). Referenced directly by Firestore security rules via `exists()` to block direct conversations, direct messages, and group invitations in both directions.

### 6. `conversations/{conversationId}`
Supports three conversation types:
- `direct`: Deterministic ID `dm_<uidA>_<uidB>` (sorted), exact 2 participants.
- `group`: Private invite-only group (`participantIds` size `1..100`).
- `public`: Discoverable room any authenticated user can read and self-join as `member`.

Key fields: `type`, `name`, `description`, `photoURL`, `participantIds`, `participantProfiles`, `createdBy`, `createdAt`, `updatedAt`, `lastMessage`, `messageSeq`, `readBy`, `readSeq`.

### 7. `conversations/{conversationId}/members/{userId}`
Stores role-based access control metadata:
- `uid`: member's UID
- `role`: `'owner' | 'admin' | 'member'`
- `joinedAt`: server timestamp
- `addedBy`: UID of the user who created/added the member

### 8. `conversations/{conversationId}/messages/{messageId}`
Subcollection storing conversation history:
- `text` (string, up to 2000 chars), `type` (`'text' | 'image' | 'file'`)
- `senderId`, `senderName`, `senderPhotoURL`
- `createdAt`, `editedAt`, `isDeleted`, `deletedAt`, `deletedBy`
- `seq` (monotonic integer matching the conversation's `messageSeq` at send time)
- `replyTo`: `{ messageId, senderId, senderName, text } | null`
- `attachment`: `{ url, path, name, contentType, size } | null`
- `reactions`: `{ [uid]: string[] }` (map keyed by reacting user's UID -> up to 6 allowed emojis, enabling strict per-user rule enforcement)

### 9. `reports/{reportId}`
Append-only abuse reports (`reporterId`, `reportedUserId`, `conversationId`, `messageId`, `messagePreview`, `reason`, `status: 'open'`, `createdAt`). Users can read only their own reports and cannot update or delete them.

## Composite Indexes (`firestore.indexes.json`)
- `conversations`: `participantIds` (`ARRAY_CONTAINS`) + `updatedAt` (`DESCENDING`) — fetches a user's sidebar conversations sorted by latest activity.
- `conversations`: `type` (`ASCENDING`) + `updatedAt` (`DESCENDING`) — lists public chatrooms ordered by recent activity.
- `messages`: `createdAt` (`DESCENDING`) — retrieves the latest page of messages and supports cursor pagination (`startAfter`).
- `publicProfiles`: `usernameLower` (`ASCENDING`) and `displayNameLower` (`ASCENDING`) — powers prefix discovery search.

## Firebase Realtime Database Schema

```json
{
  "status": {
    "<uid>": {
      "state": "online | away | dnd | offline",
      "availability": "online | away | dnd | offline",
      "lastChanged": 1733025000000
    }
  },
  "typing": {
    "<conversationId>": {
      "<uid>": {
        "displayName": "Alice Rivera",
        "isTyping": true,
        "updatedAt": 1733025000000
      }
    }
  }
}
```

## Search Limitations
Cloud Firestore does not provide native full-text inverted indexing. Therefore:
- **User search** performs case-insensitive prefix matching (`>= term` and `<= term + '\uf8ff'`) on `usernameLower` and `displayNameLower`.
- **In-conversation message search** filters currently loaded messages on the client. Users can click **Load older messages** to broaden the searchable window. Full-history server search would require an external search index (such as Algolia, Typesense, or Meilisearch).
