import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { THEME } from '../theme';

type Props = {
  accent?: string;
  channelHandle?: string;
  isVertical?: boolean;
};

export const BackgroundGrid: React.FC<Props> = ({
  accent = THEME.colors.gold,
  channelHandle,
  isVertical,
}) => {
  const frame = useCurrentFrame();
  const driftX = interpolate(frame % 600, [0, 600], [0, 48]);
  const driftY = interpolate(frame % 600, [0, 600], [0, 48]);
  const glowPulse = 0.22 + Math.sin(frame / 45) * 0.04;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.bg, overflow: 'hidden' }}>
      {/* Soft editorial ambient glow */}
      <div
        style={{
          position: 'absolute',
          top: isVertical ? '8%' : '-12%',
          left: isVertical ? '50%' : '18%',
          width: isVertical ? 980 : 1200,
          height: isVertical ? 980 : 760,
          transform: isVertical ? 'translateX(-50%)' : undefined,
          background: `radial-gradient(ellipse at center, ${accent}${Math.round(glowPulse * 255)
            .toString(16)
            .padStart(2, '0')} 0%, transparent 65%)`,
          filter: 'blur(30px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-18%',
          right: '-8%',
          width: 900,
          height: 700,
          background: `radial-gradient(ellipse at center, rgba(16,185,129,0.12) 0%, transparent 68%)`,
          filter: 'blur(40px)',
        }}
      />

      {/* Subtle drifting architectural grid */}
      <div
        style={{
          position: 'absolute',
          inset: -64,
          transform: `translate(${driftX}px, ${driftY}px)`,
          backgroundImage: `
            linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)
          `,
          backgroundSize: '64px 64px',
        }}
      />

      {/* Vignette for depth */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 45%, transparent 45%, rgba(5, 8, 13, 0.72) 100%)',
        }}
      />

      {/* Subtle top-right brand mark */}
      {channelHandle ? (
        <div
          style={{
            position: 'absolute',
            top: isVertical ? 84 : 36,
            right: isVertical ? 54 : 56,
            fontFamily: THEME.fonts.mono,
            fontSize: isVertical ? 22 : 18,
            fontWeight: 600,
            letterSpacing: '0.04em',
            color: THEME.colors.textDim,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: accent,
              boxShadow: `0 0 12px ${accent}`,
            }}
          />
          {channelHandle}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
