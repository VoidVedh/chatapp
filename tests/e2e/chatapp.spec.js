import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const SCREENSHOTS_DIR = resolve('docs/screenshots');
mkdirSync(SCREENSHOTS_DIR, { recursive: true });

// Clean 160x90 #2f6fed-framed PNG generated at runtime (zero external deps) for attachment preview

function createSamplePng(width = 160, height = 90) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = rowStart + 1 + x * 3;
      const border = x < 6 || y < 6 || x >= width - 6 || y >= height - 6;
      raw[idx] = border ? 47 : 29;
      raw[idx + 1] = border ? 111 : 46;
      raw[idx + 2] = border ? 237 : 86;
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const SAMPLE_PNG_BUFFER = createSamplePng();

async function dismissVisibleToasts(page) {
  const buttons = page.getByRole('button', { name: 'Dismiss notification' });
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    await buttons.first().click().catch(() => {});
  }
}

async function registerUser(page, { fullName, username, email, password }) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
}

test.describe('ChatApp Full-Stack E2E (Two Real Users on Firebase Emulators)', () => {
  test('verifies auth, discovery, two-user real-time chat, groups, uploads, themes, and mobile', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-6);
    const alice = {
      fullName: 'Alice Rivera',
      username: `alice_${suffix}`,
      email: `alice_${suffix}@example.com`,
      password: 'Password123!',
    };
    const bob = {
      fullName: 'Bob Chen',
      username: `bob_${suffix}`,
      email: `bob_${suffix}@example.com`,
      password: 'Password123!',
    };

    const aliceContext = await browser.newContext({
      viewport: { width: 1360, height: 840 },
      colorScheme: 'dark',
    });
    const bobContext = await browser.newContext({
      viewport: { width: 1360, height: 840 },
      colorScheme: 'dark',
    });

    const alicePage = await aliceContext.newPage();
    const bobPage = await bobContext.newPage();

    const pageErrors = [];
    alicePage.on('pageerror', (err) => pageErrors.push(`alice: ${err.message}`));
    bobPage.on('pageerror', (err) => pageErrors.push(`bob: ${err.message}`));
    alicePage.on('console', (msg) => {
      if (msg.type() === 'error') console.log('[alice console.error]', msg.text());
    });
    bobPage.on('console', (msg) => {
      if (msg.type() === 'error') console.log('[bob console.error]', msg.text());
    });

    // 1. Root route `/` renders the Login page directly with newspaper masthead
    await alicePage.goto('/');
    await expect(alicePage.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(alicePage.locator('html')).toHaveAttribute('data-theme', 'light');
    await alicePage.screenshot({ path: resolve(SCREENSHOTS_DIR, '01-login-newspaper.png') });

    // 2. Protected route blocks unauthenticated user
    await alicePage.goto('/chat');
    await expect(alicePage).toHaveURL(/\/login$/);

    // 3. Alice registers and sees email verification screen
    await registerUser(alicePage, alice);
    await expect(alicePage).toHaveURL(/\/verify-email$/);
    await alicePage.getByRole('button', { name: 'Continue to ChatApp' }).click();
    await expect(alicePage).toHaveURL(/\/chat$/);

    // 4. Duplicate username prevention: Bob tries Alice's username
    await registerUser(bobPage, {
      ...bob,
      username: alice.username,
    });
    await expect(bobPage.getByRole('alert')).toContainText('already taken');

    // 5. Bob registers with his own unique username
    await bobPage.getByLabel('Username').fill(bob.username);
    await bobPage.getByRole('button', { name: 'Create account' }).click();
    await expect(bobPage).toHaveURL(/\/verify-email$/);
    await bobPage.getByRole('button', { name: 'Continue to ChatApp' }).click();
    await expect(bobPage).toHaveURL(/\/chat$/);

    // 6. Logout, wrong password handling, password reset flow, and valid login
    await bobPage.getByRole('button', { name: 'Sign out' }).click();
    await expect(bobPage).toHaveURL(/\/login$/);

    await bobPage.getByLabel('Email address').fill(bob.email);
    await bobPage.getByLabel('Password', { exact: true }).fill('WrongPass999!');
    await bobPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(bobPage.getByRole('alert')).toContainText('Incorrect email or password');

    await bobPage.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(bobPage).toHaveURL(/\/forgot-password$/);
    await expect(bobPage.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await bobPage.getByLabel('Email address').fill(bob.email);
    await bobPage.getByRole('button', { name: 'Send reset link' }).click();
    await expect(bobPage.getByRole('status')).toContainText('Password reset link sent');

    await bobPage.goto('/login');
    await expect(bobPage.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await bobPage.getByLabel('Email address').fill(bob.email);
    await bobPage.getByLabel('Password', { exact: true }).fill(bob.password);
    await bobPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(bobPage).toHaveURL(/\/chat$/);

    // 7. Profile update for Alice
    await alicePage.getByRole('link', { name: 'My profile' }).click();
    await expect(alicePage).toHaveURL(/\/profile$/);
    await expect(alicePage.getByRole('heading', { name: 'Your Profile' })).toBeVisible();
    await alicePage.getByLabel('Bio').fill('3rd year CS student building real-time web apps.');
    await alicePage.getByRole('button', { name: 'Save profile' }).click();
    await expect(
      alicePage.getByRole('region', { name: 'Notifications' })
    ).toContainText('Profile saved.');

    // 8. User discovery (verify Bob's email is NOT leaked) and start private DM
    await alicePage.getByRole('link', { name: 'Discover users and rooms' }).click();
    await expect(alicePage).toHaveURL(/\/discover$/);
    await alicePage.getByLabel('Search users by username or display name').fill(bob.username);
    const bobCard = alicePage.locator('.user-list-item', { hasText: `@${bob.username}` });
    await expect(bobCard).toBeVisible();
    await expect(alicePage.getByText(bob.email)).toHaveCount(0);

    await bobCard.getByRole('button', { name: 'Message' }).click();
    await expect(alicePage).toHaveURL(/\/chat\/dm_/);

    // 9. Alice sends first message while Bob is on /chat list -> Bob gets unread badge!
    const aliceMessages = alicePage.locator('.message-list-container');
    const bobMessages = bobPage.locator('.message-list-container');
    const aliceInput = alicePage.getByLabel('Message input');
    await aliceInput.fill('Hey Bob! Ready for the Firebase demo?');
    await alicePage.getByRole('button', { name: 'Send message' }).click();
    await expect(aliceMessages.getByText('Hey Bob! Ready for the Firebase demo?')).toBeVisible();

    await expect(bobPage.getByText(alice.fullName)).toBeVisible();
    await expect(bobPage.locator('.unread-pill').first()).toHaveText('1');

    // 10. Bob opens DM -> unread badge clears & Alice sees Read receipt!
    await bobPage.locator('.conversation-item-btn').filter({ hasText: alice.fullName }).click();
    await expect(bobMessages.getByText('Hey Bob! Ready for the Firebase demo?')).toBeVisible();
    await expect(alicePage.getByLabel('Read').first()).toBeVisible();

    // 11. Live typing indicator from Bob -> Alice
    const bobInput = bobPage.getByLabel('Message input');
    await bobInput.type('Typing a reply...');
    await expect(alicePage.locator('.typing-indicator')).toContainText('Bob Chen is typing');
    await bobInput.fill('Yes! Everything synced instantly.');
    await bobPage.getByRole('button', { name: 'Send message' }).click();
    await expect(
      aliceMessages.getByText('Yes! Everything synced instantly.').first()
    ).toBeVisible();

    // 12. Bob reacts with 👍 to Alice's message -> Alice sees reaction live
    const aliceMsgInBob = bobPage.locator('.message-row', {
      hasText: 'Hey Bob! Ready for the Firebase demo?',
    });
    await aliceMsgInBob.hover();
    await aliceMsgInBob.getByRole('button', { name: 'Add reaction' }).click();
    await aliceMsgInBob.getByRole('button', { name: 'React 👍' }).click();
    await expect(
      alicePage
        .locator('.message-row', { hasText: 'Hey Bob! Ready for the Firebase demo?' })
        .getByRole('button', { name: /React with 👍/ })
    ).toBeVisible();

    // 13. Alice replies to Bob's message, edits own message, and deletes a temporary message
    const bobMsgInAlice = alicePage.locator('.message-row', {
      hasText: 'Yes! Everything synced instantly.',
    });
    await bobMsgInAlice.hover();
    await bobMsgInAlice.getByRole('button', { name: 'Reply to message' }).click();
    await aliceInput.fill('Glad to hear it — shipping edits next!');
    await alicePage.getByRole('button', { name: 'Send message' }).click();
    await expect(bobMessages.getByText('Glad to hear it — shipping edits next!')).toBeVisible();

    const editableMsg = alicePage.locator('.message-row', {
      hasText: 'Glad to hear it — shipping edits next!',
    });
    await editableMsg.hover();
    await editableMsg.getByRole('button', { name: 'Edit message' }).click();
    await alicePage
      .getByRole('textbox', { name: 'Edit message' })
      .fill('Glad to hear it — edits verified!');
    await alicePage.getByRole('button', { name: 'Save' }).click();
    await expect(bobMessages.getByText('Glad to hear it — edits verified!')).toBeVisible();
    await expect(bobMessages.getByText('(edited)').first()).toBeVisible();

    // Send & delete message
    await aliceInput.fill('Temporary draft message');
    await alicePage.getByRole('button', { name: 'Send message' }).click();
    await expect(bobMessages.getByText('Temporary draft message')).toBeVisible();
    const tempMsg = alicePage.locator('.message-row', { hasText: 'Temporary draft message' });
    await tempMsg.hover();
    await tempMsg.getByRole('button', { name: 'Delete message' }).click();
    await expect(bobMessages.getByText('This message was deleted')).toBeVisible();

    // 14. Attachment upload test (valid PNG image uploaded to Storage emulator)
    await alicePage.locator('input[type="file"]').setInputFiles({
      name: 'architecture-preview.png',
      mimeType: 'image/png',
      buffer: SAMPLE_PNG_BUFFER,
    });
    await aliceInput.fill('Shared a tiny test PNG attachment');
    await alicePage.getByRole('button', { name: 'Send message' }).click();
    await expect(bobMessages.getByText('Shared a tiny test PNG attachment')).toBeVisible();
    await expect(bobMessages.locator('img.message-image').first()).toBeVisible();

    // Capture Classic Newsprint (Light) Desktop Chat screenshot
    await dismissVisibleToasts(alicePage);
    await alicePage.screenshot({ path: resolve(SCREENSHOTS_DIR, '02-chat-newsprint.png') });

    // 15. Private group creation & role management (Alice creates group with Bob & promotes Bob)
    await alicePage.getByRole('link', { name: 'Groups' }).click();
    await expect(alicePage).toHaveURL(/\/groups$/);
    await alicePage.getByRole('button', { name: 'Create Group' }).click();
    await alicePage.getByLabel('Group name').fill('Placement Prep Squad');
    await alicePage.getByLabel('Description (optional)').fill('System design & interview prep');
    await alicePage.locator('.checkbox-item', { hasText: `@${bob.username}` }).click();
    await alicePage.getByRole('button', { name: 'Create Private Group' }).click();
    await expect(alicePage).toHaveURL(/\/chat\//);

    await alicePage.getByLabel('Message input').fill('Welcome to Placement Prep Squad!');
    await alicePage.getByRole('button', { name: 'Send message' }).click();
    await expect(aliceMessages.getByText('Welcome to Placement Prep Squad!')).toBeVisible();

    // Promote Bob to Admin in Group Info modal
    await alicePage.getByRole('button', { name: 'Conversation info and members' }).click();
    await expect(alicePage.locator('dialog.app-modal').getByText(`@${bob.username}`)).toBeVisible();
    await alicePage.getByRole('button', { name: 'Make Admin' }).click();
    await expect(alicePage.getByRole('button', { name: 'Demote' })).toBeVisible();
    await alicePage.screenshot({ path: resolve(SCREENSHOTS_DIR, '03-group-management.png') });
    await alicePage.getByRole('button', { name: 'Close dialog' }).click();

    // 16. Dark (Night Edition) / Light (Newsprint) theme switching in Settings
    await alicePage.getByRole('link', { name: 'Settings' }).click();
    await expect(alicePage).toHaveURL(/\/settings$/);
    await alicePage.getByRole('radio', { name: 'Dark', exact: true }).click();
    await expect(alicePage.locator('html')).toHaveAttribute('data-theme', 'dark');
    await alicePage.getByRole('link', { name: 'Chats' }).click();
    await alicePage.locator('.conversation-item-btn').filter({ hasText: bob.fullName }).click();
    await expect(
      aliceMessages.getByText('Yes! Everything synced instantly.').first()
    ).toBeVisible();
    await dismissVisibleToasts(alicePage);
    await alicePage.waitForTimeout(200);
    await alicePage.screenshot({ path: resolve(SCREENSHOTS_DIR, '04-chat-dark.png') });

    // Switch back to Classic Newsprint (Light) for mobile screenshot
    await alicePage.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(alicePage.locator('html')).toHaveAttribute('data-theme', 'light');

    // 17. Mobile responsive layout verification
    await alicePage.setViewportSize({ width: 390, height: 844 });
    await expect(alicePage.getByRole('button', { name: 'Back to conversations' })).toBeVisible();
    await dismissVisibleToasts(alicePage);
    await alicePage.waitForTimeout(200);
    await alicePage.screenshot({ path: resolve(SCREENSHOTS_DIR, '05-mobile-chat.png') });
    await alicePage.getByRole('button', { name: 'Back to conversations' }).click();
    await expect(alicePage).toHaveURL(/\/chat$/);
    await expect(alicePage.locator('.conversation-panel')).toBeVisible();

    expect(pageErrors).toEqual([]);

    await aliceContext.close();
    await bobContext.close();
  });
});
