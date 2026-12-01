export const APP_NAME = 'ChatApp';

export const MAX_MESSAGE_LENGTH = 2000;
export const MESSAGES_PAGE_SIZE = 30;
export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

export const ALLOWED_ATTACHMENT_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export const QUICK_EMOJIS = [
  '😀', '😂', '😊', '😍', '🤔', '😎', '🙌', '👏',
  '👍', '❤️', '🔥', '🎉', '✨', '💯', '😮', '😢',
  '🙏', '🤝', '🚀', '💡', '✅', '⚡', '👋', '🥳',
];

export const AVAILABILITY_OPTIONS = [
  { value: 'online', label: 'Online' },
  { value: 'away', label: 'Away' },
  { value: 'dnd', label: 'Do Not Disturb' },
  { value: 'offline', label: 'Appear Offline' },
];

export const REPORT_REASONS = [
  'Spam or unwanted advertising',
  'Harassment or abusive language',
  'Hate speech or discrimination',
  'Scam, phishing, or malicious link',
  'Other inappropriate content',
];
