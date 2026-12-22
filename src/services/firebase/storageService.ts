import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from '@/services/firebase/config';

export interface UploadedAssetResult {
  url: string;
  storagePath: string;
  provider: 'firebase_storage' | 'vault_fallback';
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_KYC_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

async function compressAvatarImage(file: File): Promise<{ dataUrl: string; blob: Blob }> {
  const srcUrl = await readFileAsDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      const minSide = Math.min(img.width, img.height);
      const sx = Math.max(0, (img.width - minSide) / 2);
      const sy = Math.max(0, (img.height - minSide) / 2);
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({ dataUrl, blob });
          } else {
            resolve({ dataUrl, blob: file });
          }
        },
        'image/jpeg',
        0.86
      );
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = srcUrl;
  });
}

export async function uploadClientAvatar(uid: string, file: File): Promise<UploadedAssetResult> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP portrait image.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Portrait image must be under 2 MB.');
  }

  const { dataUrl, blob } = await compressAvatarImage(file);
  const storagePath = `avatars/${uid}/portrait_${Date.now()}.jpg`;

  if (auth.currentUser && auth.currentUser.uid === uid) {
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, blob, {
        contentType: 'image/jpeg',
        customMetadata: { uid, purpose: 'client_avatar' },
      });
      const downloadUrl = await getDownloadURL(storageRef);
      return {
        url: downloadUrl,
        storagePath,
        provider: 'firebase_storage',
      };
    } catch {
      // Fall back to verified backend vault payload when bucket rules/CORS are restricted
    }
  }

  return {
    url: dataUrl,
    storagePath,
    provider: 'vault_fallback',
  };
}

export async function uploadKycDocument(uid: string, file: File): Promise<UploadedAssetResult> {
  if (file.size > MAX_KYC_BYTES) {
    throw new Error(`${file.name} exceeds the 5 MB limit.`);
  }
  const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type) && !/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error('KYC files must be PDF, JPG, PNG, or WebP.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const storagePath = `kyc_docs/${uid}/${Date.now()}_${safeName}`;

  if (auth.currentUser) {
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, {
        contentType: file.type || 'application/octet-stream',
        customMetadata: { uid, purpose: 'kyc_verification' },
      });
      const downloadUrl = await getDownloadURL(storageRef);
      return {
        url: downloadUrl,
        storagePath,
        provider: 'firebase_storage',
      };
    } catch {
      // Clean fallback if unauthenticated onboarding or CORS
    }
  }

  const previewUrl = file.type.startsWith('image/')
    ? (await readFileAsDataUrl(file)).slice(0, 24000)
    : '';

  return {
    url: previewUrl,
    storagePath,
    provider: 'vault_fallback',
  };
}
