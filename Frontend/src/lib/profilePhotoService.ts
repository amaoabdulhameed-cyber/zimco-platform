import { useState, useEffect, useCallback } from 'react';
import { frontendStore } from './frontendStore';
import { API_BASE_URL } from './apiClient';

/**
 * In-memory session cache for profile photos.
 * Maps personId -> dataUrl (or null if confirmed no photo).
 */
const photoMemoryCache = new Map<string, string | null>();

/**
 * Event name for real-time photo update synchronization across all active avatar components.
 */
export const PROFILE_PHOTO_UPDATED_EVENT = 'zimco:profile-photo-updated';

export interface ProfilePhotoUpdatedDetail {
  personId: string;
  dataUrl: string | null;
}

/**
 * Loads a person's profile photo from in-memory cache, backend API (if configured), or local frontendStore.
 */
export async function getProfilePhoto(personId: string): Promise<string | null> {
  if (!personId) return null;
  const cleanId = personId.trim();

  if (photoMemoryCache.has(cleanId)) {
    return photoMemoryCache.get(cleanId) ?? null;
  }

  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/profile-photos/${encodeURIComponent(cleanId)}`);
      if (res.ok) {
        const data = await res.json();
        const url = (data?.dataUrl as string) || null;
        photoMemoryCache.set(cleanId, url);
        return url;
      }
    } catch (error) {
      console.warn(`[ProfilePhoto] Backend lookup fallback for ${cleanId}:`, error);
    }
  }

  const record = frontendStore.getProfilePhotoRecord(cleanId);
  const url = record?.dataUrl || null;
  photoMemoryCache.set(cleanId, url);
  return url;
}

/**
 * Saves a resized 256x256 JPEG dataUrl to persistent storage and broadcasts live update.
 */
export async function saveProfilePhoto(
  personId: string,
  dataUrl: string,
  updatedBy?: string
): Promise<void> {
  if (!personId) throw new Error('Missing person ID for profile photo save.');
  const cleanId = personId.trim();

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/profile-photos/${encodeURIComponent(cleanId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, updatedBy: updatedBy || cleanId }),
      });
    } catch (error) {
      console.warn(`[ProfilePhoto] Backend save fallback for ${cleanId}:`, error);
    }
  }

  frontendStore.saveProfilePhotoRecord(cleanId, dataUrl, updatedBy);
  photoMemoryCache.set(cleanId, dataUrl);

  if (typeof window !== 'undefined') {
    const event = new CustomEvent<ProfilePhotoUpdatedDetail>(PROFILE_PHOTO_UPDATED_EVENT, {
      detail: { personId: cleanId, dataUrl },
    });
    window.dispatchEvent(event);
  }
}

/**
 * Removes a person's profile photo from storage and in-memory cache.
 */
export async function removeProfilePhoto(personId: string): Promise<void> {
  if (!personId) return;
  const cleanId = personId.trim();

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/profile-photos/${encodeURIComponent(cleanId)}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.warn(`[ProfilePhoto] Backend delete fallback for ${cleanId}:`, error);
    }
  }

  frontendStore.deleteProfilePhotoRecord(cleanId);
  photoMemoryCache.set(cleanId, null);

  if (typeof window !== 'undefined') {
    const event = new CustomEvent<ProfilePhotoUpdatedDetail>(PROFILE_PHOTO_UPDATED_EVENT, {
      detail: { personId: cleanId, dataUrl: null },
    });
    window.dispatchEvent(event);
  }
}

/**
 * React hook to retrieve and automatically sync profile photo across screens.
 */
export function useProfilePhoto(personId?: string | null, fallbackPhotoUrl?: string | null) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(() => {
    if (!personId) return fallbackPhotoUrl || null;
    if (photoMemoryCache.has(personId.trim())) {
      return photoMemoryCache.get(personId.trim()) ?? null;
    }
    return fallbackPhotoUrl || null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!personId) return false;
    return !photoMemoryCache.has(personId.trim());
  });

  const loadPhoto = useCallback(async () => {
    if (!personId) {
      setPhotoUrl(fallbackPhotoUrl || null);
      setIsLoading(false);
      return;
    }
    const cleanId = personId.trim();
    if (photoMemoryCache.has(cleanId)) {
      setPhotoUrl(photoMemoryCache.get(cleanId) ?? null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const fetched = await getProfilePhoto(cleanId);
    setPhotoUrl(fetched || fallbackPhotoUrl || null);
    setIsLoading(false);
  }, [personId, fallbackPhotoUrl]);

  useEffect(() => {
    loadPhoto();
  }, [loadPhoto]);

  useEffect(() => {
    if (!personId || typeof window === 'undefined') return;
    const cleanId = personId.trim();

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ProfilePhotoUpdatedDetail>;
      if (customEvent.detail && customEvent.detail.personId === cleanId) {
        setPhotoUrl(customEvent.detail.dataUrl);
      }
    };

    window.addEventListener(PROFILE_PHOTO_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(PROFILE_PHOTO_UPDATED_EVENT, handleUpdate);
    };
  }, [personId]);

  return { photoUrl, isLoading, refresh: loadPhoto };
}
