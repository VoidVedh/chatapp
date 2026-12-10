const ERROR_MAP = {
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/weak-password': 'Password is too weak. Use at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/popup-closed-by-user': 'Google sign-in popup was closed before completing.',
  'auth/popup-blocked': 'Popup was blocked by your browser. Please allow popups for this site.',
  'auth/requires-recent-login': 'Please enter your current password to confirm this change.',
  'auth/network-request-failed': 'Network error. Check your internet connection and try again.',
  'auth/unauthorized-domain':
    'This domain is not authorized in Firebase Authentication. Add it under Authentication > Settings > Authorized domains.',
  'auth/operation-not-allowed':
    'This sign-in method is not enabled in Firebase Authentication yet.',
  'permission-denied': 'You do not have permission to perform this action.',
  'failed-precondition':
    'A required Firestore database index is missing or still building. Try again in a moment.',
  'unavailable': 'Firebase service is temporarily unavailable. Check your internet connection.',
  'storage/unauthorized': 'You do not have permission to access this file.',
  'storage/bucket-not-found': 'Firebase Storage is not enabled for this project.',
  'storage/project-not-found': 'Firebase Storage is not configured for this project.',
  'storage/quota-exceeded': 'Storage quota has been exceeded.',
  'storage/canceled': 'Upload was canceled.',
  USERNAME_TAKEN: 'That username is already taken. Please choose another.',
  USER_BLOCKED: 'You cannot message this user because one of you has blocked the other.',
  STORAGE_DISABLED: 'File uploads are disabled in the current Firebase configuration.',
};

export function getFriendlyErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const rawMessage = typeof error.message === 'string' ? error.message : '';
  if (
    rawMessage.includes('Cloud Firestore API has not been used') ||
    rawMessage.includes('firestore.googleapis.com')
  ) {
    return 'Cloud Firestore is not enabled yet for this Firebase project. Create the Firestore database in the Firebase Console and deploy your security rules.';
  }
  if (rawMessage.includes('The query requires an index')) {
    return ERROR_MAP['failed-precondition'];
  }
  const code = error.code || error.message;
  if (code && ERROR_MAP[code]) {
    return ERROR_MAP[code];
  }
  if (rawMessage.length > 0 && rawMessage.length < 180) {
    if (
      rawMessage.includes('PERMISSION_DENIED') ||
      rawMessage.includes('Missing or insufficient permissions')
    ) {
      return ERROR_MAP['permission-denied'];
    }
    return rawMessage;
  }
  return fallback;
}
