import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { isStorageEnabled, storage } from './firebase';
import { validateUploadFile } from '../utils/validators';

function sanitizeFileName(name) {
  return String(name || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

function uploadFileWithProgress({ path, file, onProgress }) {
  if (!isStorageEnabled || !storage) {
    const error = new Error('STORAGE_DISABLED');
    error.code = 'STORAGE_DISABLED';
    return Promise.reject(error);
  }

  const storageRef = ref(storage, path);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve({
            url,
            path,
            name: file.name.slice(0, 255),
            contentType: file.type,
            size: file.size,
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

export async function uploadAvatar(uid, file, onProgress) {
  const validationError = validateUploadFile(file, { imagesOnly: true });
  if (validationError) {
    throw new Error(validationError);
  }
  const safeName = sanitizeFileName(file.name);
  const path = `avatars/${uid}/${Date.now()}-${safeName}`;
  return uploadFileWithProgress({ path, file, onProgress });
}

export async function uploadConversationAttachment(conversationId, uid, file, onProgress) {
  const validationError = validateUploadFile(file, { imagesOnly: false });
  if (validationError) {
    throw new Error(validationError);
  }
  const safeName = sanitizeFileName(file.name);
  const path = `conversations/${conversationId}/${uid}/${Date.now()}-${safeName}`;
  return uploadFileWithProgress({ path, file, onProgress });
}
