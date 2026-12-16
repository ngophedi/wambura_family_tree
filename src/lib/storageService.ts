import { supabase } from './supabase';

const AVATARS_BUCKET = 'avatars';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function uploadPersonAvatar(file: File, personId?: string): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const ext = EXT_BY_MIME[file.type] ?? 'jpg';
  const safePrefix = (personId || 'person').replace(/[^a-zA-Z0-9_-]/g, '');
  const randomPart = Math.random().toString(36).slice(2, 8);
  const path = `${safePrefix}-${Date.now()}-${randomPart}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(AVATARS_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function deleteAvatarFromStorage(avatarUrl: string): Promise<void> {
  if (!avatarUrl) return;
  const marker = `/storage/v1/object/public/${AVATARS_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return;

  const objectPath = decodeURIComponent(avatarUrl.slice(idx + marker.length).split('?')[0]);
  if (!objectPath) return;

  // Best-effort cleanup; ignore errors if already removed
  await supabase.storage.from(AVATARS_BUCKET).remove([objectPath]);
}
