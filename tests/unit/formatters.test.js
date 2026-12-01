import { describe, expect, it } from 'vitest';
import {
  buildDirectConversationId,
  formatDateSeparator,
  formatFileSize,
  formatLastSeen,
  formatTime,
  getInitials,
} from '../../src/utils/formatters';

describe('formatters', () => {
  it('builds deterministic direct conversation IDs regardless of user order', () => {
    const id1 = buildDirectConversationId('uid_alice', 'uid_bob');
    const id2 = buildDirectConversationId('uid_bob', 'uid_alice');
    expect(id1).toBe('dm_uid_alice_uid_bob');
    expect(id1).toBe(id2);
  });

  it('extracts initials cleanly for single and multi-word names', () => {
    expect(getInitials('Alice Rivera')).toBe('AR');
    expect(getInitials('Maya')).toBe('MA');
    expect(getInitials('')).toBe('?');
  });

  it('handles pending null timestamps gracefully without crashing', () => {
    expect(formatTime(null)).toBe('Sending...');
    expect(formatDateSeparator(null)).toBe('Today');
    expect(formatLastSeen(null)).toBe('Offline');
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
  });
});
