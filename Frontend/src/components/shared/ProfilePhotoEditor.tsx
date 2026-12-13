import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Upload, 
  ZoomIn, 
  ZoomOut, 
  Trash2, 
  Check, 
  X, 
  AlertCircle, 
  Loader2, 
  RotateCcw,
  Sparkles
} from 'lucide-react';
import { saveProfilePhoto, removeProfilePhoto, getProfilePhoto } from '../../lib/profilePhotoService';
import Avatar from './Avatar';

export interface ProfilePhotoEditorProps {
  isOpen: boolean;
  onClose: () => void;
  personId: string;
  personName?: string;
  isStaff?: boolean;
  currentPhotoUrl?: string | null;
  onPhotoSaved?: (newPhotoUrl: string | null) => void;
}

export const ProfilePhotoEditor: React.FC<ProfilePhotoEditorProps> = ({
  isOpen,
  onClose,
  personId,
  personName,
  isStaff = false,
  currentPhotoUrl,
  onPhotoSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Active photo state
  const [activePhoto, setActivePhoto] = useState<string | null>(currentPhotoUrl || null);
  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);

  // Zoom & Pan offset states
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Processing & Feedback states
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Image natural dimensions
  const imageRef = useRef<HTMLImageElement>(null);

  // Synchronize initial photo when modal opens
  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
      setSelectedImageSrc(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });

      // Refresh latest photo from cache/store
      if (personId) {
        getProfilePhoto(personId).then((url) => {
          setActivePhoto(url);
        });
      }
    }
  }, [isOpen, personId]);

  if (!isOpen) return null;

  // File validation and load
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so re-selecting same file triggers change
    e.target.value = '';

    // 1. Image type validation
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file (e.g. JPG, PNG, WEBP).');
      return;
    }

    // 2. File size validation (10 MB maximum)
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('The selected image is too large (maximum 10 MB). Please choose a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const src = loadEvt.target?.result as string;
      setSelectedImageSrc(src);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    reader.onerror = () => {
      setErrorMessage('Failed to read selected image. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  // Mouse / Touch Dragging Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!selectedImageSrc) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !selectedImageSrc) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!selectedImageSrc || e.touches.length !== 1) return;
    setIsDragging(true);
    setDragStart({
      x: e.touches[0].clientX - offset.x,
      y: e.touches[0].clientY - offset.y,
    });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || !selectedImageSrc || e.touches.length !== 1) return;
    setOffset({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Save Cropped Photo: generates 256x256 square JPEG at 80% quality
  const handleSavePhoto = async () => {
    if (!selectedImageSrc || !imageRef.current || !containerRef.current) return;

    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const canvas = document.createElement('canvas');
      const TARGET_SIZE = 256;
      canvas.width = TARGET_SIZE;
      canvas.height = TARGET_SIZE;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Canvas rendering context is not supported on this browser.');
      }

      const img = imageRef.current;
      const container = containerRef.current;
      const containerRect = container.getBoundingClientRect();
      const previewSize = containerRect.width; // 240px preview square

      // Compute transform scale from preview to 256x256
      const scaleToTarget = TARGET_SIZE / previewSize;

      // Fill background in case of transparent PNG
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

      // Save state and apply crop transformations
      ctx.save();
      ctx.translate(TARGET_SIZE / 2, TARGET_SIZE / 2);
      ctx.translate(offset.x * scaleToTarget, offset.y * scaleToTarget);
      ctx.scale(zoom * scaleToTarget, zoom * scaleToTarget);

      // Determine dimensions maintaining natural aspect ratio
      const naturalAspect = img.naturalWidth / img.naturalHeight;
      let drawW: number;
      let drawH: number;

      if (naturalAspect >= 1) {
        drawH = previewSize;
        drawW = previewSize * naturalAspect;
      } else {
        drawW = previewSize;
        drawH = previewSize / naturalAspect;
      }

      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // Compress to square JPEG at 80% quality (~20-35 KB)
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

      await saveProfilePhoto(personId, dataUrl, personName);

      setActivePhoto(dataUrl);
      setSelectedImageSrc(null);
      setSuccessMessage('Profile photo updated successfully!');

      if (onPhotoSaved) {
        onPhotoSaved(dataUrl);
      }

      // Auto close after brief success confirmation
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err: any) {
      console.error('[ProfilePhotoEditor] Save error:', err);
      setErrorMessage(err.message || 'Failed to save profile photo. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Remove Photo handler
  const handleRemovePhoto = async () => {
    if (!window.confirm('Are you sure you want to remove your profile photo?')) {
      return;
    }

    setIsRemoving(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await removeProfilePhoto(personId);
      setActivePhoto(null);
      setSelectedImageSrc(null);
      setSuccessMessage('Profile photo removed.');

      if (onPhotoSaved) {
        onPhotoSaved(null);
      }

      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      console.error('[ProfilePhotoEditor] Remove error:', err);
      setErrorMessage(err.message || 'Failed to remove photo. Please try again.');
    } finally {
      setIsRemoving(false);
    }
  };

  const handleResetCrop = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  // Font sizing tokens: >=16px on member side, >=14px on staff side
  const bodyTextClass = isStaff ? 'text-sm' : 'text-base';
  const buttonTextClass = isStaff ? 'text-sm font-bold' : 'text-base font-bold';

  return (
    <div 
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving && !isRemoving) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-editor-title"
    >
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 id="photo-editor-title" className="font-headline text-lg sm:text-xl font-bold text-slate-900 leading-tight">
              {selectedImageSrc ? 'Crop & Adjust Photo' : 'Profile Photo'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">
              {personName || personId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isRemoving}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Status Feedback Banners */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs sm:text-sm font-semibold">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-800 text-xs sm:text-sm font-bold">
              <Check size={18} className="shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Hidden File Input for Gallery / Camera capture */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {!selectedImageSrc ? (
            /* View 1: Current Photo or Initials Preview + Choice */
            <div className="flex flex-col items-center text-center space-y-4 py-2">
              <div className="relative">
                <Avatar
                  personId={personId}
                  name={personName}
                  photoUrl={activePhoto}
                  size="lg"
                  className="ring-4 ring-emerald-500/10 shadow-md"
                />
              </div>

              <div className="space-y-1">
                <p className={`${bodyTextClass} font-semibold text-slate-700`}>
                  {activePhoto ? 'Your current profile photo' : 'No photo uploaded yet'}
                </p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Upload a clear portrait. The image is optimized into a square circular avatar.
                </p>
              </div>

              {/* Action: Choose photo from device / camera */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`w-full min-h-[48px] py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl ${buttonTextClass} shadow-md shadow-emerald-700/15 flex items-center justify-center gap-2.5 transition active:scale-[0.99] cursor-pointer`}
              >
                <Upload size={18} />
                <span>Choose photo or take picture</span>
              </button>

              {/* Optional Remove Button if photo currently exists */}
              {activePhoto && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={isRemoving}
                  className={`w-full min-h-[48px] py-2.5 px-4 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-2xl ${buttonTextClass} flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50`}
                >
                  {isRemoving ? (
                    <>
                      <Loader2 size={16} className="animate-spin text-rose-600" />
                      <span>Removing photo...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} />
                      <span>Remove photo</span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            /* View 2: Interactive Move & Zoom Crop Viewport */
            <div className="space-y-4">
              <div className="text-center">
                <p className={`${bodyTextClass} font-bold text-slate-800`}>
                  Adjust your photo
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Drag to move • Move slider to zoom
                </p>
              </div>

              {/* Interactive Crop Container */}
              <div className="flex justify-center">
                <div
                  ref={containerRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  className="relative w-60 h-60 rounded-3xl bg-slate-900 overflow-hidden cursor-grab active:cursor-grabbing select-none shadow-inner border border-slate-300"
                >
                  {/* Image element being transformed */}
                  <img
                    ref={imageRef}
                    src={selectedImageSrc}
                    alt="Crop preview"
                    className="absolute max-w-none pointer-events-none transition-none"
                    style={{
                      left: '50%',
                      top: '50%',
                      transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                    }}
                    draggable={false}
                  />

                  {/* Circular Crop Overlay Guide */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-52 h-52 rounded-full border-2 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.6)]" />
                  </div>
                </div>
              </div>

              {/* Zoom Controls */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <ZoomOut size={14} className="text-slate-400" />
                    <span>Zoom</span>
                  </span>
                  <span className="font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setZoom(prev => Math.max(1, prev - 0.2))}
                    className="p-1 text-slate-500 hover:text-slate-800 transition cursor-pointer"
                    aria-label="Zoom out"
                  >
                    <ZoomOut size={16} />
                  </button>
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="flex-1 accent-emerald-700 cursor-ew-resize h-2 bg-slate-200 rounded-lg appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setZoom(prev => Math.min(3, prev + 0.2))}
                    className="p-1 text-slate-500 hover:text-slate-800 transition cursor-pointer"
                    aria-label="Zoom in"
                  >
                    <ZoomIn size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCrop}
                    className="p-1.5 text-slate-400 hover:text-emerald-700 rounded-lg hover:bg-slate-200/60 transition cursor-pointer"
                    title="Reset position and zoom"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {/* Action Buttons: Save Photo vs Cancel */}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImageSrc(null);
                    setErrorMessage(null);
                  }}
                  disabled={isSaving}
                  className={`flex-1 min-h-[48px] py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl ${buttonTextClass} transition cursor-pointer disabled:opacity-50`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePhoto}
                  disabled={isSaving}
                  className={`flex-1 min-h-[48px] py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl ${buttonTextClass} shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer disabled:opacity-50`}
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={16} className="animate-spin text-white" />
                      <span>Saving photo...</span>
                    </>
                  ) : (
                    <>
                      <Check size={18} />
                      <span>Save photo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePhotoEditor;
