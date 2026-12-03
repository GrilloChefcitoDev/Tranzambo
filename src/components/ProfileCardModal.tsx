import { X } from 'lucide-react';
import type { AuthorIdentity } from '../types';
import { resolveAssetUrl } from '../utils/profileFrames';
import { AvatarBadge } from './AvatarBadge';

interface ProfileCardModalProps {
  profile: AuthorIdentity | null;
  onClose: () => void;
}

export function ProfileCardModal({ profile, onClose }: ProfileCardModalProps) {
  if (!profile) return null;

  const resolvedBanner = resolveAssetUrl(profile.bannerUrl);
  const memberDate = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('es-ES', {
        month: 'long',
        year: 'numeric',
      })
    : 'Noviembre de 2026';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121629]/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${profile.username}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden bg-white border border-[#E2E6F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Discord-inspired Banner Area */}
        <div
          className="relative h-36 w-full overflow-hidden"
          style={{ backgroundColor: profile.bannerColor || '#2541B2' }}
        >
          {profile.bannerKind === 'video' && resolvedBanner ? (
            <video
              src={resolvedBanner}
              autoPlay
              loop
              muted
              playsInline
              controlsList="nodownload"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-cover pointer-events-none"
            />
          ) : (profile.bannerKind === 'image' || profile.bannerKind === 'gif') && resolvedBanner ? (
            <img
              src={resolvedBanner}
              alt={`Banner de ${profile.username}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : null}

          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-[#121629]/70 text-white hover:bg-[#121629] transition-colors cursor-pointer"
            aria-label="Cerrar tarjeta de perfil"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar overlapping banner + Identity */}
        <div className="px-6 pb-6">
          <div className="-mt-11 mb-3 flex items-end justify-between">
            <div className="p-1 rounded-full bg-white">
              <AvatarBadge
                src={profile.avatarUrl}
                name={profile.username}
                frame={profile.avatarFrame}
                size="xl"
              />
            </div>
            <span className="text-xs font-medium text-[#475069] pb-1">
              Miembro desde {memberDate}
            </span>
          </div>

          <h3 className="font-display text-2xl font-extrabold text-[#121629]">
            {profile.username}
          </h3>
          <p className="text-sm font-medium text-[#2541B2] mt-0.5">{profile.occupation}</p>

          {profile.customStatus && (
            <p className="mt-3 px-3 py-2 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-xs font-medium text-[#121629]">
              Estado actual: {profile.customStatus}
            </p>
          )}

          <div className="mt-4 pt-4 border-t border-[#E2E6F0]">
            <p className="text-xs font-semibold text-[#475069] mb-1">Acerca de mí</p>
            <p className="text-sm text-[#121629] leading-relaxed">
              {profile.bio || 'Creador activo dentro de la comunidad de Zaravia.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
