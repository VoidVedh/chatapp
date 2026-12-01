import { describe, expect, it } from 'vitest';
import {
  normalizeUsername,
  validateBio,
  validateConfirmPassword,
  validateDisplayName,
  validateEmail,
  validateGroupName,
  validateMessageText,
  validatePassword,
  validateUploadFile,
  validateUsername,
} from '../../src/utils/validators';
import { MAX_UPLOAD_SIZE_BYTES } from '../../src/utils/constants';

describe('validators', () => {
  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('  Alex_01  ')).toBe('alex_01');
    expect(validateUsername('alex_01')).toBe('');
    expect(validateUsername('ab')).toContain('between 3 and 24');
    expect(validateUsername('bad-name!')).toContain('letters, numbers, and underscores');
    expect(validateUsername('')).toContain('required');
  });

  it('validates display name, email, password, and confirm password', () => {
    expect(validateDisplayName('Maya Lin')).toBe('');
    expect(validateDisplayName('   ')).toContain('required');

    expect(validateEmail('maya@example.com')).toBe('');
    expect(validateEmail('not-an-email')).toContain('valid email');

    expect(validatePassword('secret123')).toBe('');
    expect(validatePassword('short')).toContain('at least 8');

    expect(validateConfirmPassword('secret123', 'secret123')).toBe('');
    expect(validateConfirmPassword('secret123', 'different')).toContain('do not match');
  });

  it('validates bio, group names, and message text', () => {
    expect(validateBio('CS student building apps')).toBe('');
    expect(validateBio('x'.repeat(241))).toContain('240');

    expect(validateGroupName('Project Team')).toBe('');
    expect(validateGroupName('')).toContain('required');

    expect(validateMessageText('Hello!')).toBe('');
    expect(validateMessageText('   ', false)).toContain('empty');
    expect(validateMessageText('   ', true)).toBe('');
    expect(validateMessageText('a'.repeat(2001))).toContain('2000');
  });

  it('validates upload file size and MIME type restrictions', () => {
    const validImg = new File(['abc'], 'avatar.png', { type: 'image/png' });
    expect(validateUploadFile(validImg, { imagesOnly: true })).toBe('');

    const validPdf = new File(['%PDF'], 'notes.pdf', { type: 'application/pdf' });
    expect(validateUploadFile(validPdf, { imagesOnly: false })).toBe('');
    expect(validateUploadFile(validPdf, { imagesOnly: true })).toContain('Only JPEG');

    const badExe = new File(['bin'], 'run.exe', { type: 'application/x-msdownload' });
    expect(validateUploadFile(badExe)).toContain('Unsupported file type');

    const oversized = {
      name: 'huge.png',
      type: 'image/png',
      size: MAX_UPLOAD_SIZE_BYTES + 1,
    };
    expect(validateUploadFile(oversized)).toContain('5 MB');
  });
});
