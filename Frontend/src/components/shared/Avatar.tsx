import React, { useState, useEffect } from 'react';
import { useProfilePhoto } from '../../lib/profilePhotoService';

export interface AvatarProps {
  personId?: string | null;
  name?: string | null;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  alt?: string;
  showBorder?: boolean;
}

/**
 * Extracts clean, respectful 1-2 letter initials from a person's name or ID.
 * Handles both "First Last" and "Surname, First" formats.
 */
export function getPersonInitials(name?: string | null, fallbackId?: string | null): string {
  if (name && name.trim()) {
    let clean = name.trim();
    // Handle "SURNAME, Firstname" format
    if (clean.includes(',')) {
      const parts = clean.split(',').map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const firstLetter = parts[1].charAt(0).toUpperCase();
        const secondLetter = parts[0].charAt(0).toUpperCase();
        if (firstLetter && secondLetter) return `${firstLetter}${secondLetter}`;
        if (firstLetter) return firstLetter;
      }
    }
    // Handle standard space-delimited names
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      const first = words[0].charAt(0).toUpperCase();
      const last = words[words.length - 1].charAt(0).toUpperCase();
      if (first && last) return `${first}${last}`;
    } else if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
  }

  // Fallback to ID
  if (fallbackId && fallbackId.trim()) {
    const cleanId = fallbackId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanId.length >= 2) {
      return cleanId.slice(0, 2);
    }
    return cleanId || 'ZM';
  }

  return 'ZM';
}

/**
 * Shared Avatar component.
 * Displays the person's photo, or their initials on a soft pine green background when there is no photo (or while it loads).
 * Never displays a generic user icon.
 */
const DEFAULT_STAFF_AVATAR = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=256&q=80';
const DEFAULT_MEMBER_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80';

export const Avatar: React.FC<AvatarProps> = ({
  personId,
  name,
  photoUrl: propPhotoUrl,
  size = 'md',
  className = '',
  alt,
  showBorder = false,
}) => {
  const { photoUrl: fetchedPhotoUrl, isLoading } = useProfilePhoto(personId, propPhotoUrl);
  
  const isStaffUser = Boolean(
    (personId && (personId.toUpperCase().includes('ADMIN') || personId.toUpperCase().includes('STAFF'))) ||
    (name && (name.toLowerCase().includes('staff') || name.toLowerCase().includes('admin')))
  );

  const defaultPhoto = isStaffUser ? DEFAULT_STAFF_AVATAR : DEFAULT_MEMBER_AVATAR;

  const storedPhoto = personId ? localStorage.getItem(`zimco_photo_${personId}`) : null;
  const activePhoto = propPhotoUrl || fetchedPhotoUrl || storedPhoto || defaultPhoto;
  const [imageError, setImageError] = useState(false);

  // Reset image error if active photo changes
  useEffect(() => {
    setImageError(false);
  }, [activePhoto]);

  const initials = getPersonInitials(name, personId);

  // Size styling tokens
  const sizeClasses = {
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-20 h-20 sm:w-24 sm:h-24 text-2xl sm:text-3xl font-black',
  }[size];

  const borderClass = showBorder ? 'ring-2 ring-white/80 shadow-xs' : '';

  // Soft pine green background style for fallback
  const pineGreenBg = 'bg-[#1b4332] text-emerald-100 font-extrabold tracking-wider';

  const hasValidPhoto = Boolean(activePhoto) && !imageError;

  return (
    <div
      className={`rounded-full shrink-0 flex items-center justify-center overflow-hidden select-none transition-transform duration-150 ${sizeClasses} ${pineGreenBg} ${borderClass} ${className}`}
      aria-label={alt || name || 'User profile photo'}
    >
      {hasValidPhoto ? (
        <img
          src={activePhoto!}
          alt={alt || name || 'User profile photo'}
          onError={() => setImageError(true)}
          className="w-full h-full object-cover rounded-full"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};

export default Avatar;
