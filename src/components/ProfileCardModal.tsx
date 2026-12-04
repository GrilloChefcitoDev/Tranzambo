import { X } from 'lucide-react';
import type { AuthorIdentity } from '../types';
import { clampMediaAdjust, parseMultiOccupations, resolveAssetUrl } from '../utils/profileFrames';
import { AvatarBadge } from './AvatarBadge';

interface ProfileCardModalProps {
  profile: AuthorIdentity | null;
  onClose: () => void;
}

export function ProfileCardModal({ profile, onClose }: ProfileCardModalProps) {
  if (!profile) return null;

  const resolvedBanner = resolveAssetUrl(profile.bannerUrl);
  const bannerAdj = clampMediaAdjust(profile.bannerAdjust);
  const roles =
    profile.occupations && profile.occupations.length > 0
      ? profile.occupations
      : parseMultiOccupations(profile.occupation);

  const memberDate = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('es-ES', {
        month: 'long',
        year: 'numeric',
      })
    : 'Diciembre de 2026';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121629]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${profile.username}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden bg-white border border-[#E2E6F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Adjustable Discord-surpassing Banner Area */}
        <div
          className="relative h-40 w-full overflow-hidden"
          style={{
            backgroundColor: profile.bannerColor || '#2541B2',
            backgroundImage:
              profile.bannerKind === 'color'
                ? `radial-gradient(circle at 20% 20%, rgba(255,255,255,0.22), transparent 55%), linear-gradient(135deg, ${profile.bannerColor || '#2541B2'} 0%, #121629 100%)`
                : undefined,
          }}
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
              style={{
                objectPosition: `${bannerAdj.posX}% ${bannerAdj.posY}%`,
                transform: `scale(${bannerAdj.scale})`,
                transformOrigin: `${bannerAdj.posX}% ${bannerAdj.posY}%`,
              }}
              className="w-full h-full object-cover pointer-events-none"
            />
          ) : (profile.bannerKind === 'image' || profile.bannerKind === 'gif') && resolvedBanner ? (
            <img
              src={resolvedBanner}
              alt={`Banner de ${profile.username}`}
              referrerPolicy="no-referrer"
              style={{
                objectPosition: `${bannerAdj.posX}% ${bannerAdj.posY}%`,
                transform: `scale(${bannerAdj.scale})`,
                transformOrigin: `${bannerAdj.posX}% ${bannerAdj.posY}%`,
              }}
              className="w-full h-full object-cover"
            />
          ) : null}

          <div
            className="absolute inset-0 bg-gradient-to-t from-[#121629]/45 via-transparent to-transparent pointer-events-none"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-[#121629]/75 text-white hover:bg-[#121629] transition-colors cursor-pointer"
            aria-label="Cerrar tarjeta de perfil"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar overlapping banner with dual-color animated frame */}
        <div className="px-6 pb-6">
          <div className="-mt-12 mb-3 flex items-end justify-between gap-3">
            <div className="p-1.5 rounded-full bg-white shadow-sm">
              <AvatarBadge
                src={profile.avatarUrl}
                name={profile.username}
                frame={profile.avatarFrame}
                frameColorPrimary={profile.frameColorPrimary}
                frameColorSecondary={profile.frameColorSecondary}
                customFrameRecipe={profile.customFrameRecipe}
                avatarAdjust={profile.avatarAdjust}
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

          {/* Multiple Roles / Occupations shown cleanly without pill-spam */}
          <p className="text-sm font-semibold text-[#2541B2] mt-0.5">
            {roles.length > 0 ? roles.join(' · ') : profile.occupation}
          </p>

          {profile.customFrameRecipe && (
            <p className="text-xs text-[#0F8B7D] font-semibold mt-1">
              Marco verificado: {profile.customFrameRecipe.name} ({profile.customFrameRecipe.qualityScore}/10)
            </p>
          )}

          {profile.customStatus && (
            <p className="mt-3 px-3.5 py-2 rounded-xl bg-[#F6F7FB] border border-[#E2E6F0] text-xs font-medium text-[#121629]">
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
