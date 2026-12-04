import { useId, useState } from 'react';
import type { AvatarFrameId, CustomFrameRecipe, MediaAdjust } from '../types';
import {
  clampMediaAdjust,
  normalizeFrameId,
  resolveAssetUrl,
  resolveFrameColors,
  ZARAVIA_DEFAULT_AVATAR,
} from '../utils/profileFrames';

interface AvatarBadgeProps {
  src?: string;
  name: string;
  frame?: AvatarFrameId;
  frameColorPrimary?: string;
  frameColorSecondary?: string;
  customFrameRecipe?: CustomFrameRecipe;
  avatarAdjust?: MediaAdjust;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'xl' | '2xl', { box: string; text: string }> = {
  sm: { box: 'w-10 h-10', text: 'text-[10px]' },
  md: { box: 'w-12 h-12', text: 'text-xs' },
  lg: { box: 'w-16 h-16', text: 'text-sm' },
  xl: { box: 'w-24 h-24', text: 'text-lg' },
  '2xl': { box: 'w-28 h-28', text: 'text-xl' },
};

function FrameSvgOverlay({
  frameId,
  primary,
  secondary,
}: {
  frameId: AvatarFrameId;
  primary: string;
  secondary: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `zframe-${uid}`;

  if (frameId === 'none') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="47.2" fill="none" className="stroke-[#CBD2E6] dark:stroke-[#465682]" strokeWidth="2.5" />
      </svg>
    );
  }

  if (frameId === 'doble_corona') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-a`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="50%" stopColor={secondary} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        {/* Outer rotating sculptural bezel with astrolabe nodes (Primary Color) */}
        <g className="frame-spin-slow">
          <circle
            cx="60"
            cy="60"
            r="56.5"
            fill="none"
            stroke={primary}
            strokeWidth="4"
            strokeDasharray="24 6 8 6"
            strokeLinecap="round"
          />
          <circle cx="60" cy="3.5" r="3.6" fill={secondary} stroke="#121629" strokeWidth="1.2" />
          <circle cx="60" cy="116.5" r="3.6" fill={secondary} stroke="#121629" strokeWidth="1.2" />
          <circle cx="3.5" cy="60" r="3" fill={primary} stroke="#FFFFFF" strokeWidth="1.1" />
          <circle cx="116.5" cy="60" r="3" fill={primary} stroke="#FFFFFF" strokeWidth="1.1" />
        </g>
        {/* Inner counter-rotating ring (Secondary Color) */}
        <g className="frame-spin-reverse">
          <circle
            cx="60"
            cy="60"
            r="50.5"
            fill="none"
            stroke={secondary}
            strokeWidth="3.6"
            strokeDasharray="18 5"
          />
          <polygon points="60,6.5 63.5,12.5 56.5,12.5" fill={secondary} stroke="#121629" strokeWidth="0.8" />
          <polygon points="60,113.5 63.5,107.5 56.5,107.5" fill={secondary} stroke="#121629" strokeWidth="0.8" />
        </g>
        {/* Exact crisp perimeter seal (r=47) */}
        <circle cx="60" cy="60" r="47" fill="none" stroke={`url(#${gradId}-a)`} strokeWidth="2.8" />
      </svg>
    );
  }

  if (frameId === 'mariposa_prisma') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-wing`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
        </defs>
        {/* Sculpted left & right origami prism wings */}
        <g className="frame-wing-breathe">
          <path
            d="M17 49 C0 26, 2 8, 26 20 L38 40 Z"
            fill={primary}
            fillOpacity="0.94"
            stroke="#121629"
            strokeWidth="1.4"
          />
          <path
            d="M15 65 C1 74, 6 98, 25 89 L34 72 Z"
            fill={secondary}
            fillOpacity="0.94"
            stroke="#121629"
            strokeWidth="1.4"
          />
          <path
            d="M103 49 C120 26, 118 8, 94 20 L82 40 Z"
            fill={primary}
            fillOpacity="0.94"
            stroke="#121629"
            strokeWidth="1.4"
          />
          <path
            d="M105 65 C119 74, 114 98, 95 89 L86 72 Z"
            fill={secondary}
            fillOpacity="0.94"
            stroke="#121629"
            strokeWidth="1.4"
          />
          <path d="M12 29 L28 35" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.88" />
          <path d="M108 29 L92 35" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.88" />
        </g>

        <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-wing)`} strokeWidth="4.4" />
        <circle cx="60" cy="60" r="52.5" fill="none" stroke={secondary} strokeWidth="1.4" strokeDasharray="3 7" />
        <polygon
          className="frame-spark-twinkle"
          points="60,3 63.5,9.5 70,13 63.5,16.5 60,23 56.5,16.5 50,13 56.5,9.5"
          fill={secondary}
          stroke="#121629"
          strokeWidth="1"
        />
        <circle className="frame-spark-twinkle" cx="60" cy="111" r="3.4" fill={primary} stroke="#FFFFFF" strokeWidth="1.1" />
      </svg>
    );
  }

  if (frameId === 'eclipse_orbital') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-orb`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="55%" stopColor={secondary} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-orb)`} strokeWidth="4.2" />
        <g transform="rotate(-24 60 60)">
          <ellipse cx="60" cy="60" rx="60" ry="20.5" fill="none" stroke={primary} strokeWidth="3" />
          <ellipse
            cx="60"
            cy="60"
            rx="60"
            ry="20.5"
            fill="none"
            stroke={secondary}
            strokeWidth="1.2"
            strokeDasharray="6 6"
          />
        </g>
        <g transform="rotate(28 60 60)">
          <ellipse
            cx="60"
            cy="60"
            rx="59"
            ry="18.5"
            fill="none"
            stroke={secondary}
            strokeWidth="2.4"
            strokeOpacity="0.95"
          />
        </g>
        <g className="frame-spin-slow">
          <circle cx="60" cy="3" r="4.8" fill={secondary} stroke="#121629" strokeWidth="1.3" />
          <circle cx="60" cy="117" r="3.8" fill={primary} stroke="#FFFFFF" strokeWidth="1.2" />
        </g>
      </svg>
    );
  }

  if (frameId === 'llama_forja') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-fl`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="60%" stopColor={secondary} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        <g className="frame-float-pulse">
          <path
            d="M60 1 L66 12 L78 5 L76 18 L90 14 L85 26 L99 27 L92 38 L107 43 L97 53 L112 61 L99 69 L108 80 L94 84 L100 97 L86 96 L86 110 L74 103 L68 117 L60 107 L52 117 L46 103 L34 110 L34 96 L20 97 L26 84 L12 80 L21 69 L8 61 L23 53 L13 43 L28 38 L21 27 L35 26 L30 14 L44 18 L42 5 L54 12 Z"
            fill="none"
            stroke={primary}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </g>
        <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-fl)`} strokeWidth="4.6" />
        <g className="frame-spin-reverse">
          <circle cx="14" cy="24" r="3" fill={secondary} stroke="#121629" strokeWidth="1" />
          <circle cx="106" cy="28" r="2.8" fill={secondary} stroke="#121629" strokeWidth="1" />
          <circle cx="17" cy="96" r="2.6" fill={primary} stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="104" cy="93" r="3.2" fill={secondary} stroke="#121629" strokeWidth="1" />
        </g>
      </svg>
    );
  }

  if (frameId === 'cristal_cyber') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}-crys`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} />
            <stop offset="50%" stopColor={secondary} />
            <stop offset="100%" stopColor={primary} />
          </linearGradient>
        </defs>
        <polygon
          points="60,3 100,19 117,60 100,101 60,117 20,101 3,60 20,19"
          fill="none"
          stroke={primary}
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <g className="frame-spin-slow">
          <polygon
            points="60,8 96,23 112,60 96,97 60,112 24,97 8,60 24,23"
            fill="none"
            stroke={secondary}
            strokeWidth="1.8"
            strokeDasharray="12 10"
          />
        </g>
        <polygon points="60,0 65.5,10 60,14.5 54.5,10" fill={secondary} stroke="#121629" strokeWidth="1" />
        <polygon points="60,120 65.5,110 60,105.5 54.5,110" fill={secondary} stroke="#121629" strokeWidth="1" />
        <polygon points="0,60 10,54.5 14.5,60 10,65.5" fill={primary} stroke="#121629" strokeWidth="1" />
        <polygon points="120,60 110,54.5 105.5,60 110,65.5" fill={primary} stroke="#121629" strokeWidth="1" />
        <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-crys)`} strokeWidth="3.8" />
      </svg>
    );
  }

  if (frameId === 'corona_laurel') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="47.2" fill="none" stroke={secondary} strokeWidth="3.8" />
        <g fill={primary} stroke="#121629" strokeWidth="1">
          <path d="M17 87 Q4 79 10 66 Q22 73 17 87 Z" />
          <path d="M11 69 Q0 58 8 46 Q20 55 11 69 Z" />
          <path d="M11 49 Q3 37 14 27 Q23 38 11 49 Z" />
          <path d="M20 32 Q15 18 28 13 Q34 25 20 32 Z" />
          <path d="M29 99 Q17 97 19 84 Q30 88 29 99 Z" />

          <path d="M103 87 Q116 79 110 66 Q98 73 103 87 Z" />
          <path d="M109 69 Q120 58 112 46 Q100 55 109 69 Z" />
          <path d="M109 49 Q117 37 106 27 Q97 38 109 49 Z" />
          <path d="M100 32 Q105 18 92 13 Q86 25 100 32 Z" />
          <path d="M91 99 Q103 97 101 84 Q90 88 91 99 Z" />
        </g>
        <g className="frame-spark-twinkle">
          <polygon
            points="60,2 68,11 60,20 52,11"
            fill={secondary}
            stroke="#121629"
            strokeWidth="1.4"
          />
          <polygon points="60,5.5 63.5,11 60,16.5 56.5,11" fill="#FFFFFF" opacity="0.7" />
        </g>
        <rect x="51" y="104" width="18" height="7.5" rx="3.75" fill={secondary} stroke="#121629" strokeWidth="1.2" />
      </svg>
    );
  }

  // onda_sonora
  const barAngles = Array.from({ length: 24 }, (_, i) => i * 15);
  return (
    <svg
      viewBox="0 0 120 120"
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="47" fill="none" stroke={secondary} strokeWidth="3.6" />
      <g className="frame-spin-slow">
        {barAngles.map((deg, idx) => {
          const h = idx % 3 === 0 ? 10 : idx % 2 === 0 ? 7 : 4.5;
          const color = idx % 2 === 0 ? primary : secondary;
          return (
            <line
              key={deg}
              x1="60"
              y1={10 - h}
              x2="60"
              y2="11"
              stroke={color}
              strokeWidth="2.9"
              strokeLinecap="round"
              transform={`rotate(${deg} 60 60)`}
            />
          );
        })}
      </g>
      <circle
        className="frame-float-pulse"
        cx="60"
        cy="60"
        r="54.5"
        fill="none"
        stroke={primary}
        strokeWidth="1.4"
        strokeDasharray="4 6"
      />
    </svg>
  );
}

function CustomRecipeSvgOverlay({
  recipe,
  primary,
  secondary,
}: {
  recipe: CustomFrameRecipe;
  primary: string;
  secondary: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `zcustom-${uid}`;
  const motionClass =
    recipe.motionMode === 'orbit'
      ? 'frame-spin-slow'
      : recipe.motionMode === 'prism_breathe'
        ? 'frame-wing-breathe'
        : recipe.motionMode === 'pulse'
          ? 'frame-float-pulse'
          : 'frame-spark-twinkle';

  const cCount = Math.max(4, Math.min(12, recipe.cornerCount || 6));
  const oCount = Math.max(2, Math.min(8, recipe.orbitCount || 4));
  const cornerAngles = Array.from({ length: cCount }, (_, i) =>
    Math.round((360 / cCount) * i)
  );
  const orbitAngles = Array.from({ length: oCount }, (_, i) =>
    Math.round((360 / oCount) * i)
  );

  return (
    <svg
      viewBox="0 0 120 120"
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${gradId}-main`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primary} />
          <stop offset="50%" stopColor={secondary} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
        <linearGradient id={`${gradId}-spec`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="50%" stopColor={secondary} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Outer silhouette tuned to beat flat single-layer frames */}
      {recipe.outerStyle === 'prism_wings' && (
        <g className={motionClass}>
          <path d="M16 49 C0 25, 4 7, 27 19 L39 40 Z" fill={primary} fillOpacity="0.94" stroke="#121629" strokeWidth="1.3" />
          <path d="M14 66 C0 75, 5 99, 25 89 L35 72 Z" fill={secondary} fillOpacity="0.94" stroke="#121629" strokeWidth="1.3" />
          <path d="M104 49 C120 25, 116 7, 93 19 L81 40 Z" fill={primary} fillOpacity="0.94" stroke="#121629" strokeWidth="1.3" />
          <path d="M106 66 C120 75, 115 99, 95 89 L85 72 Z" fill={secondary} fillOpacity="0.94" stroke="#121629" strokeWidth="1.3" />
          <path d="M11 28 L29 36" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
          <path d="M109 28 L91 36" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
        </g>
      )}

      {recipe.outerStyle === 'orbital_rings' && (
        <g>
          <g transform="rotate(-24 60 60)">
            <ellipse cx="60" cy="60" rx="60" ry="20.5" fill="none" stroke={primary} strokeWidth="3.2" />
            <ellipse cx="60" cy="60" rx="60" ry="20.5" fill="none" stroke={`url(#${gradId}-spec)`} strokeWidth="1.2" strokeDasharray="8 6" />
          </g>
          <g transform="rotate(28 60 60)">
            <ellipse cx="60" cy="60" rx="59" ry="18.5" fill="none" stroke={secondary} strokeWidth="2.5" />
          </g>
        </g>
      )}

      {recipe.outerStyle === 'crystal_hex' && (
        <g>
          <polygon
            points="60,2 101,19 118,60 101,101 60,118 19,101 2,60 19,19"
            fill="none"
            stroke={primary}
            strokeWidth={recipe.ringThickness}
            strokeLinejoin="round"
          />
          <polygon
            className="frame-spin-reverse"
            points="60,7 97,23 113,60 97,97 60,113 23,97 7,60 23,23"
            fill="none"
            stroke={secondary}
            strokeWidth="1.6"
            strokeDasharray="10 8"
          />
        </g>
      )}

      {recipe.outerStyle === 'forge_crest' && (
        <g className={motionClass}>
          <path
            d="M60 1 L67 12 L79 5 L77 18 L91 14 L86 27 L101 28 L93 39 L108 44 L98 54 L113 61 L99 70 L108 81 L94 85 L100 98 L86 96 L86 111 L74 103 L67 117 L60 107 L53 117 L46 103 L34 111 L34 96 L20 98 L26 85 L12 81 L21 70 L7 61 L22 54 L12 44 L27 39 L19 28 L34 27 L29 14 L43 18 L41 5 L53 12 Z"
            fill="none"
            stroke={primary}
            strokeWidth="3.1"
            strokeLinejoin="round"
          />
        </g>
      )}

      {recipe.outerStyle === 'laurel_crown' && (
        <g fill={primary} stroke="#121629" strokeWidth="1">
          <path d="M17 87 Q4 79 10 66 Q22 73 17 87 Z" />
          <path d="M11 69 Q0 58 8 46 Q20 55 11 69 Z" />
          <path d="M11 49 Q3 37 14 27 Q23 38 11 49 Z" />
          <path d="M20 32 Q15 18 28 13 Q34 25 20 32 Z" />
          <path d="M103 87 Q116 79 110 66 Q98 73 103 87 Z" />
          <path d="M109 69 Q120 58 112 46 Q100 55 109 69 Z" />
          <path d="M109 49 Q117 37 106 27 Q97 38 109 49 Z" />
          <path d="M100 32 Q105 18 92 13 Q86 25 100 32 Z" />
        </g>
      )}

      {recipe.outerStyle === 'harmonic_bars' && (
        <g className={motionClass}>
          {Array.from({ length: 24 }, (_, idx) => {
            const deg = idx * 15;
            const h = idx % 3 === 0 ? 10 : idx % 2 === 0 ? 7 : 4.5;
            return (
              <line
                key={deg}
                x1="60"
                y1={10 - h}
                x2="60"
                y2="11"
                stroke={idx % 2 === 0 ? primary : secondary}
                strokeWidth="2.8"
                strokeLinecap="round"
                transform={`rotate(${deg} 60 60)`}
              />
            );
          })}
        </g>
      )}

      {recipe.outerStyle === 'astrolabe' && (
        <g className="frame-spin-slow">
          <circle
            cx="60"
            cy="60"
            r="56.5"
            fill="none"
            stroke={primary}
            strokeWidth={recipe.ringThickness}
            strokeDasharray="20 6 8 6"
            strokeLinecap="round"
          />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={secondary}
            strokeWidth="1.6"
            strokeDasharray="4 6"
          />
        </g>
      )}

      {/* Inner Layered Bevel / Telemetry Ring */}
      {recipe.innerStyle === 'double_trim' && (
        <>
          <circle cx="60" cy="60" r="51" fill="none" stroke={secondary} strokeWidth="2.4" strokeDasharray="16 5" className="frame-spin-reverse" />
          <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-main)`} strokeWidth="3.6" />
        </>
      )}
      {recipe.innerStyle === 'faceted_bevel' && (
        <>
          <circle cx="60" cy="60" r="48.5" fill="none" stroke="#121629" strokeWidth="1.4" strokeOpacity="0.65" />
          <circle cx="60" cy="60" r="47" fill="none" stroke={`url(#${gradId}-main)`} strokeWidth="4.2" />
          <circle cx="60" cy="60" r="45.2" fill="none" stroke={`url(#${gradId}-spec)`} strokeWidth="1.1" />
        </>
      )}
      {recipe.innerStyle === 'dashed_telemetry' && (
        <>
          <circle cx="60" cy="60" r="51.2" fill="none" stroke={primary} strokeWidth="1.5" strokeDasharray="3 5" className="frame-spin-reverse" />
          <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-main)`} strokeWidth="3.8" />
        </>
      )}
      {recipe.innerStyle === 'gradient_seal' && (
        <circle cx="60" cy="60" r="47.2" fill="none" stroke={`url(#${gradId}-main)`} strokeWidth="4.2" />
      )}

      {/* Corner Geometry Ticks */}
      <g>
        {cornerAngles.map((deg, idx) => (
          <polygon
            key={`c-${deg}`}
            points="60,1.5 63,7 60,10.5 57,7"
            fill={idx % 2 === 0 ? secondary : primary}
            stroke="#121629"
            strokeWidth="0.9"
            transform={`rotate(${deg} 60 60)`}
          />
        ))}
      </g>

      {/* Orbital / Focal Accent Motifs */}
      <g className={recipe.motionMode === 'orbit' ? 'frame-spin-reverse' : 'frame-spark-twinkle'}>
        {orbitAngles.map((deg, idx) => {
          if (recipe.accentMotif === 'gem_facets') {
            return (
              <polygon
                key={`m-${deg}`}
                points="60,2 64.5,7.5 60,13 55.5,7.5"
                fill={idx % 2 === 0 ? secondary : primary}
                stroke="#FFFFFF"
                strokeWidth="0.8"
                transform={`rotate(${deg} 60 60)`}
              />
            );
          }
          if (recipe.accentMotif === 'corner_blades') {
            return (
              <polygon
                key={`m-${deg}`}
                points="60,0 63,11 57,11"
                fill={idx % 2 === 0 ? primary : secondary}
                stroke="#121629"
                strokeWidth="0.9"
                transform={`rotate(${deg} 60 60)`}
              />
            );
          }
          if (recipe.accentMotif === 'prisma_star' && idx === 0) {
            return (
              <polygon
                key={`m-${deg}`}
                points="60,1 63.5,8 70.5,11.5 63.5,15 60,22 56.5,15 49.5,11.5 56.5,8"
                fill={secondary}
                stroke="#121629"
                strokeWidth="1"
              />
            );
          }
          return (
            <circle
              key={`m-${deg}`}
              cx="60"
              cy="4"
              r={idx % 2 === 0 ? 3.8 : 2.9}
              fill={idx % 2 === 0 ? secondary : primary}
              stroke="#FFFFFF"
              strokeWidth="1"
              transform={`rotate(${deg} 60 60)`}
            />
          );
        })}
      </g>
    </svg>
  );
}

export function AvatarBadge({
  src,
  name,
  frame = 'doble_corona',
  frameColorPrimary,
  frameColorSecondary,
  customFrameRecipe,
  avatarAdjust,
  size = 'md',
}: AvatarBadgeProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(src || ZARAVIA_DEFAULT_AVATAR);
  const normalizedFrame = normalizeFrameId(frame);
  const { primary, secondary } = resolveFrameColors(
    frame,
    frameColorPrimary,
    frameColorSecondary
  );
  const adj = clampMediaAdjust(avatarAdjust);
  const initials = (name || 'Z').slice(0, 2).toUpperCase();
  const sizing = SIZE_MAP[size];

  return (
    <div className={`relative shrink-0 select-none ${sizing.box}`}>
      {/* Inner clipped circular avatar with zoom/position adjustments */}
      <div
        className={`absolute inset-[11%] rounded-full overflow-hidden bg-[#121629] text-white flex items-center justify-center font-display font-bold ${sizing.text}`}
      >
        {!failed && resolved ? (
          <img
            src={resolved}
            alt={`Avatar de ${name}`}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            style={{
              objectPosition: `${adj.posX}% ${adj.posY}%`,
              transform: `scale(${adj.scale})`,
              transformOrigin: `${adj.posX}% ${adj.posY}%`,
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      {/* Multi-layered SVG animated frame (Custom Iterative Subagent Recipe or Built-in) */}
      {customFrameRecipe ? (
        <CustomRecipeSvgOverlay
          recipe={customFrameRecipe}
          primary={primary}
          secondary={secondary}
        />
      ) : (
        <FrameSvgOverlay
          frameId={normalizedFrame}
          primary={primary}
          secondary={secondary}
        />
      )}
    </div>
  );
}
