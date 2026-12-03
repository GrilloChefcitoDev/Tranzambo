import { useState } from 'react';
import type { AvatarFrameId } from '../types';
import { getFrameStyle, MAYPOP_AVATAR_PATH, resolveAssetUrl } from '../utils/profileFrames';

interface AvatarBadgeProps {
  src?: string;
  name: string;
  frame?: AvatarFrameId;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export function AvatarBadge({
  src,
  name,
  frame = 'none',
  size = 'md',
}: AvatarBadgeProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(src || MAYPOP_AVATAR_PATH);
  const ring = getFrameStyle(frame);
  const initials = (name || 'M').slice(0, 2).toUpperCase();

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 bg-[#121629] text-white flex items-center justify-center font-display font-bold select-none ${SIZE_CLASSES[size]} ${ring}`}
    >
      {!failed && resolved ? (
        <img
          src={resolved}
          alt={`Avatar de ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
