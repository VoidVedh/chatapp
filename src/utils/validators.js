import {
  ALLOWED_ATTACHMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_MESSAGE_LENGTH,
  MAX_UPLOAD_SIZE_BYTES,
} from './constants';

export function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

export function validateUsername(username) {
  const normalized = normalizeUsername(username);
  if (!normalized) {
    return 'Username is required.';
  }
  if (normalized.length < 3 || normalized.length > 24) {
    return 'Username must be between 3 and 24 characters.';
  }
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return 'Username can only contain letters, numbers, and underscores.';
  }
  return '';
}

export function validateDisplayName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    return 'Display name is required.';
  }
  if (trimmed.length > 60) {
    return 'Display name must be 60 characters or fewer.';
  }
  return '';
}

export function validateEmail(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validatePassword(password) {
  const value = String(password || '');
  if (!value) {
    return 'Password is required.';
  }
  if (value.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) {
    return 'Please confirm your password.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return '';
}

export function validateBio(bio) {
  const value = String(bio || '');
  if (value.length > 240) {
    return 'Bio must be 240 characters or fewer.';
  }
  return '';
}

export function validateMessageText(text, hasAttachment = false) {
  const trimmed = String(text || '').trim();
  if (!trimmed && !hasAttachment) {
    return 'Message cannot be empty.';
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`;
  }
  return '';
}

export function validateGroupName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    return 'Group name is required.';
  }
  if (trimmed.length > 80) {
    return 'Group name must be 80 characters or fewer.';
  }
  return '';
}

export function validateUploadFile(file, { imagesOnly = false } = {}) {
  if (!file) {
    return 'No file selected.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return 'File size must be 5 MB or smaller.';
  }
  const allowed = imagesOnly ? ALLOWED_IMAGE_TYPES : ALLOWED_ATTACHMENT_TYPES;
  if (!allowed.includes(file.type)) {
    return imagesOnly
      ? 'Only JPEG, PNG, WebP, or GIF images are allowed.'
      : 'Unsupported file type. Upload an image, PDF, TXT, or Word document.';
  }
  return '';
}
