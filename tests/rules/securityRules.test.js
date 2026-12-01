import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import 'firebase/compat/app';
import 'firebase/compat/firestore';
import 'firebase/compat/database';
import 'firebase/compat/storage';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ref as dbRef, set as dbSet } from 'firebase/database';
import { getBytes, ref as storageRef, uploadBytes } from 'firebase/storage';

const PROJECT_ID = 'demo-chatapp';
let testEnv;

function validUserDoc(uid, username, email) {
  return {
    uid,
    email,
    username,
    displayName: username.toUpperCase(),
    photoURL: '',
    bio: 'CS student',
    availability: 'online',
    preferences: { theme: 'dark', notifications: true, sound: true },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validPublicProfile(uid, username) {
  return {
    uid,
    username,
    usernameLower: username.toLowerCase(),
    displayName: username.toUpperCase(),
    displayNameLower: username.toLowerCase(),
    photoURL: '',
    bio: 'CS student',
    availability: 'online',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function validConversation({ type, name = '', participantIds, createdBy }) {
  const participantProfiles = {};
  const readSeq = {};
  for (const uid of participantIds) {
    participantProfiles[uid] = { displayName: uid, username: uid, photoURL: '' };
    readSeq[uid] = 0;
  }
  return {
    type,
    name,
    description: '',
    photoURL: '',
    participantIds,
    participantProfiles,
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessage: null,
    messageSeq: 0,
    readBy: {},
    readSeq,
  };
}

function validMessage(senderId, text, seq = 1) {
  return {
    text,
    type: 'text',
    senderId,
    senderName: senderId,
    senderPhotoURL: '',
    createdAt: serverTimestamp(),
    editedAt: null,
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    seq,
    replyTo: null,
    attachment: null,
    reactions: {},
  };
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8088,
      rules: readFileSync(resolve('firestore.rules'), 'utf8'),
    },
    database: {
      host: '127.0.0.1',
      port: 9005,
      rules: readFileSync(resolve('database.rules.json'), 'utf8'),
    },
    storage: {
      host: '127.0.0.1',
      port: 9199,
      rules: readFileSync(resolve('storage.rules'), 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearDatabase();
  await testEnv.clearStorage();
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

describe('Firestore Security Rules', () => {
  it('denies all unauthenticated access by default', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'users/alice')));
    await assertFails(getDoc(doc(anonDb, 'publicProfiles/alice')));
    await assertFails(getDoc(doc(anonDb, 'conversations/dm_alice_bob')));
    await assertFails(
      setDoc(doc(anonDb, 'publicProfiles/anon'), validPublicProfile('anon', 'anon_user'))
    );
  });

  it('protects private user email data and prevents email leakage in public profiles', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'users/alice'), validUserDoc('alice', 'alice_dev', 'alice@example.com'))
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'publicProfiles/alice'), validPublicProfile('alice', 'alice_dev'))
    );

    // Owner can read own private account; another user cannot
    await assertSucceeds(getDoc(doc(aliceDb, 'users/alice')));
    await assertFails(getDoc(doc(bobDb, 'users/alice')));
    await assertFails(updateDoc(doc(bobDb, 'users/alice'), { bio: 'hacked' }));

    // Another user can read public profile, cannot edit it
    await assertSucceeds(getDoc(doc(bobDb, 'publicProfiles/alice')));
    await assertFails(updateDoc(doc(bobDb, 'publicProfiles/alice'), { bio: 'hacked' }));

    // Public profile rejects private email field injection
    await assertFails(
      setDoc(doc(bobDb, 'publicProfiles/bob'), {
        ...validPublicProfile('bob', 'bob_dev'),
        email: 'bob@example.com',
      })
    );
  });

  it('enforces unique usernames and blocks collection listing', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      setDoc(doc(aliceDb, 'usernames/alice_dev'), {
        uid: 'alice',
        username: 'alice_dev',
        createdAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(bobDb, 'usernames/alice_dev'), {
        uid: 'bob',
        username: 'alice_dev',
        createdAt: serverTimestamp(),
      })
    );

    await assertFails(getDocs(collection(bobDb, 'usernames')));
  });

  it('protects private direct chats, prevents duplicates, and enforces blocking at DB level', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    // Reject spoofed/unsorted DM ID
    await assertFails(
      setDoc(
        doc(aliceDb, 'conversations/custom_dm_id'),
        validConversation({
          type: 'direct',
          participantIds: ['alice', 'bob'],
          createdBy: 'alice',
        })
      )
    );

    // Reject public room squatting a dm_ ID
    await assertFails(
      setDoc(
        doc(charlieDb, 'conversations/dm_alice_bob'),
        validConversation({
          type: 'public',
          name: 'Fake Room',
          participantIds: ['charlie'],
          createdBy: 'charlie',
        })
      )
    );

    // Create legitimate deterministic DM + members atomically
    const batch = writeBatch(aliceDb);
    batch.set(
      doc(aliceDb, 'conversations/dm_alice_bob'),
      validConversation({
        type: 'direct',
        participantIds: ['alice', 'bob'],
        createdBy: 'alice',
      })
    );
    batch.set(doc(aliceDb, 'conversations/dm_alice_bob/members/alice'), {
      uid: 'alice',
      role: 'member',
      joinedAt: serverTimestamp(),
      addedBy: 'alice',
    });
    batch.set(doc(aliceDb, 'conversations/dm_alice_bob/members/bob'), {
      uid: 'bob',
      role: 'member',
      joinedAt: serverTimestamp(),
      addedBy: 'alice',
    });
    await assertSucceeds(batch.commit());

    // Outsider Charlie cannot read DM or send messages
    await assertFails(getDoc(doc(charlieDb, 'conversations/dm_alice_bob')));
    await assertFails(
      setDoc(
        doc(charlieDb, 'conversations/dm_alice_bob/messages/m_bad'),
        validMessage('charlie', 'Intruder!')
      )
    );

    // Alice can send message, cannot impersonate Bob
    await assertSucceeds(
      setDoc(
        doc(aliceDb, 'conversations/dm_alice_bob/messages/m1'),
        validMessage('alice', 'Hi Bob!', 1)
      )
    );
    await assertFails(
      setDoc(
        doc(aliceDb, 'conversations/dm_alice_bob/messages/m2'),
        validMessage('bob', 'Spoofed!', 2)
      )
    );

    // Bob cannot edit or delete Alice's DM message
    await assertFails(
      updateDoc(doc(bobDb, 'conversations/dm_alice_bob/messages/m1'), {
        text: 'Tampered',
        editedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(bobDb, 'conversations/dm_alice_bob/messages/m1')));

    // Bob can toggle ONLY his own reaction, cannot tamper with Alice's reactions
    await assertSucceeds(
      updateDoc(doc(bobDb, 'conversations/dm_alice_bob/messages/m1'), {
        'reactions.bob': ['👍'],
      })
    );
    await assertFails(
      updateDoc(doc(bobDb, 'conversations/dm_alice_bob/messages/m1'), {
        'reactions.alice': ['🔥'],
      })
    );
    await assertFails(
      updateDoc(doc(bobDb, 'conversations/dm_alice_bob/messages/m1'), {
        'reactions.bob': ['NOT_AN_EMOJI'],
      })
    );

    // Bob blocks Alice -> Firestore rules immediately block Alice from sending messages
    await assertSucceeds(
      setDoc(doc(bobDb, 'users/bob/blockedUsers/alice'), {
        blockedUid: 'alice',
        username: 'alice_dev',
        displayName: 'Alice',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(
        doc(aliceDb, 'conversations/dm_alice_bob/messages/m_blocked'),
        validMessage('alice', 'Should be rejected!', 2)
      )
    );
  });

  it('enforces group RBAC (owner, admin, member) and prevents privilege escalation', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();
    const charlieDb = testEnv.authenticatedContext('charlie').firestore();

    const batch = writeBatch(aliceDb);
    batch.set(
      doc(aliceDb, 'conversations/grp_team'),
      validConversation({
        type: 'group',
        name: 'Engineering',
        participantIds: ['alice', 'bob'],
        createdBy: 'alice',
      })
    );
    batch.set(doc(aliceDb, 'conversations/grp_team/members/alice'), {
      uid: 'alice',
      role: 'owner',
      joinedAt: serverTimestamp(),
      addedBy: 'alice',
    });
    batch.set(doc(aliceDb, 'conversations/grp_team/members/bob'), {
      uid: 'bob',
      role: 'member',
      joinedAt: serverTimestamp(),
      addedBy: 'alice',
    });
    await assertSucceeds(batch.commit());

    // Outsider cannot read private group or add themselves
    await assertFails(getDoc(doc(charlieDb, 'conversations/grp_team')));
    await assertFails(
      setDoc(doc(charlieDb, 'conversations/grp_team/members/charlie'), {
        uid: 'charlie',
        role: 'member',
        joinedAt: serverTimestamp(),
        addedBy: 'charlie',
      })
    );

    // Regular member Bob cannot promote himself to admin or rename group
    await assertFails(
      updateDoc(doc(bobDb, 'conversations/grp_team/members/bob'), { role: 'admin' })
    );
    await assertFails(
      updateDoc(doc(bobDb, 'conversations/grp_team'), {
        name: 'Hijacked Group',
        updatedAt: serverTimestamp(),
      })
    );

    // Owner Alice promotes Bob to admin -> Bob can now update group name
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'conversations/grp_team/members/bob'), { role: 'admin' })
    );
    await assertSucceeds(
      updateDoc(doc(bobDb, 'conversations/grp_team'), {
        name: 'Core Engineering',
        updatedAt: serverTimestamp(),
      })
    );

    // Admin Bob still cannot remove owner Alice
    await assertFails(deleteDoc(doc(bobDb, 'conversations/grp_team/members/alice')));
  });

  it('allows public room self-join as member only and protects reports', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    const batch = writeBatch(aliceDb);
    batch.set(
      doc(aliceDb, 'conversations/pub_general'),
      validConversation({
        type: 'public',
        name: 'General',
        participantIds: ['alice'],
        createdBy: 'alice',
      })
    );
    batch.set(doc(aliceDb, 'conversations/pub_general/members/alice'), {
      uid: 'alice',
      role: 'owner',
      joinedAt: serverTimestamp(),
      addedBy: 'alice',
    });
    await assertSucceeds(batch.commit());

    // Bob cannot self-join with admin role
    const badJoin = writeBatch(bobDb);
    badJoin.update(doc(bobDb, 'conversations/pub_general'), {
      participantIds: ['alice', 'bob'],
      updatedAt: serverTimestamp(),
    });
    badJoin.set(doc(bobDb, 'conversations/pub_general/members/bob'), {
      uid: 'bob',
      role: 'admin',
      joinedAt: serverTimestamp(),
      addedBy: 'bob',
    });
    await assertFails(badJoin.commit());

    // Bob can self-join as member
    const goodJoin = writeBatch(bobDb);
    goodJoin.update(doc(bobDb, 'conversations/pub_general'), {
      participantIds: ['alice', 'bob'],
      updatedAt: serverTimestamp(),
    });
    goodJoin.set(doc(bobDb, 'conversations/pub_general/members/bob'), {
      uid: 'bob',
      role: 'member',
      joinedAt: serverTimestamp(),
      addedBy: 'bob',
    });
    await assertSucceeds(goodJoin.commit());

    // Report creation succeeds for another user, fails for self-report, fails update
    await assertSucceeds(
      setDoc(doc(bobDb, 'reports/r1'), {
        reporterId: 'bob',
        reportedUserId: 'alice',
        conversationId: 'pub_general',
        messageId: 'm1',
        messagePreview: 'spam text',
        reason: 'Spam or unwanted advertising',
        status: 'open',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(bobDb, 'reports/r2'), {
        reporterId: 'bob',
        reportedUserId: 'bob',
        conversationId: 'pub_general',
        messageId: 'm1',
        messagePreview: 'self',
        reason: 'Self report',
        status: 'open',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(updateDoc(doc(bobDb, 'reports/r1'), { status: 'closed' }));
  });
});

describe('Realtime Database & Storage Security Rules', () => {
  it('enforces owner-only presence and typing writes in Realtime Database', async () => {
    const anonRtdb = testEnv.unauthenticatedContext().database();
    const aliceRtdb = testEnv.authenticatedContext('alice').database();
    const bobRtdb = testEnv.authenticatedContext('bob').database();

    await assertFails(
      dbSet(dbRef(anonRtdb, 'status/alice'), { state: 'online', lastChanged: Date.now() })
    );
    await assertSucceeds(
      dbSet(dbRef(aliceRtdb, 'status/alice'), {
        state: 'online',
        availability: 'online',
        lastChanged: Date.now(),
      })
    );
    await assertFails(
      dbSet(dbRef(bobRtdb, 'status/alice'), { state: 'offline', lastChanged: Date.now() })
    );

    await assertSucceeds(
      dbSet(dbRef(aliceRtdb, 'typing/dm_alice_bob/alice'), {
        displayName: 'Alice',
        isTyping: true,
        updatedAt: Date.now(),
      })
    );
    await assertFails(
      dbSet(dbRef(bobRtdb, 'typing/dm_alice_bob/alice'), {
        displayName: 'Spoof',
        isTyping: true,
        updatedAt: Date.now(),
      })
    );
  });

  it('enforces file type, size, and participant-only access in Firebase Storage', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await setDoc(
      doc(aliceDb, 'conversations/dm_alice_bob'),
      validConversation({
        type: 'direct',
        participantIds: ['alice', 'bob'],
        createdBy: 'alice',
      })
    );

    const aliceStorage = testEnv.authenticatedContext('alice').storage();
    const bobStorage = testEnv.authenticatedContext('bob').storage();
    const charlieStorage = testEnv.authenticatedContext('charlie').storage();

    const tinyPng = new Uint8Array([137, 80, 78, 71]);
    const exeBytes = new Uint8Array([77, 90, 144, 0]);

    // Avatar rules: owner only, valid image only
    await assertSucceeds(
      uploadBytes(storageRef(aliceStorage, 'avatars/alice/pic.png'), tinyPng, {
        contentType: 'image/png',
      })
    );
    await assertFails(
      uploadBytes(storageRef(bobStorage, 'avatars/alice/pic.png'), tinyPng, {
        contentType: 'image/png',
      })
    );
    await assertFails(
      uploadBytes(storageRef(aliceStorage, 'avatars/alice/bad.exe'), exeBytes, {
        contentType: 'application/x-msdownload',
      })
    );

    // Conversation attachment rules: participants only, outsider denied
    const convFilePath = 'conversations/dm_alice_bob/alice/photo.png';
    await assertSucceeds(
      uploadBytes(storageRef(aliceStorage, convFilePath), tinyPng, {
        contentType: 'image/png',
      })
    );
    await assertSucceeds(getBytes(storageRef(bobStorage, convFilePath)));
    await assertFails(getBytes(storageRef(charlieStorage, convFilePath)));
    await assertFails(
      uploadBytes(storageRef(charlieStorage, 'conversations/dm_alice_bob/charlie/a.png'), tinyPng, {
        contentType: 'image/png',
      })
    );
  });
});
