import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { toneColor } from '../format';
import { THEME } from '../theme';
import { HeroCalloutSceneData } from '../types';

type Props = {
  data: HeroCalloutSceneData;
  isVertical?: boolean;
};

/**
 * Stylized illustration card with gentle Ken Burns zoom + animated metric callout pins.
 * Works cleanly with generated PNG assets in public/assets/, or shows a crisp blueprint
 * placeholder frame when no image is supplied yet.
 */
export const HeroCallout: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: THEME.spring.smooth });
  const zoom = interpolate(frame, [0, Math.max(durationInFrames, 1)], [1.0, 1.07], {
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        padding: isVertical ? '120px 56px 320px' : '96px 100px 140px',
      }}
    >
      <div
        style={{
          marginBottom: 28,
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [16, 0])}px)`,
        }}
      >
        <div
          style={{
            fontFamily: THEME.fonts.display,
            fontSize: isVertical ? 54 : 48,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: THEME.colors.text,
          }}
        >
          {data.title}
        </div>
        {data.subtitle ? (
          <div
            style={{
              marginTop: 8,
              fontFamily: THEME.fonts.body,
              fontSize: isVertical ? 28 : 22,
              color: THEME.colors.textMuted,
            }}
          >
            {data.subtitle}
          </div>
        ) : null}
      </div>

      {/* Visual stage */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: isVertical ? 820 : 580,
          borderRadius: 30,
          overflow: 'hidden',
          border: `1px solid ${THEME.colors.borderStrong}`,
          background:
            'radial-gradient(circle at 30% 30%, #1E293B 0%, #0F172A 55%, #090D14 100%)',
          boxShadow: '0 30px 90px rgba(0,0,0,0.48)',
          opacity: cardIn,
        }}
      >
        {data.imageSrc ? (
          <Img
            src={staticFile(data.imageSrc)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom})`,
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 14,
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.06) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          >
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: 24,
                border: `1.5px solid ${THEME.colors.gold}66`,
                backgroundColor: THEME.colors.goldSoft,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: THEME.fonts.mono,
                fontSize: 44,
                fontWeight: 700,
                color: THEME.colors.gold,
              }}
            >
              ₹
            </div>
            <div
              style={{
                fontFamily: THEME.fonts.mono,
                fontSize: 18,
                letterSpacing: '0.08em',
                color: THEME.colors.textDim,
              }}
            >
              DROP HERO ILLUSTRATION IN public/assets/
            </div>
          </div>
        )}

        {/* Animated callout pins */}
        {data.pins.map((pin, idx) => {
          const pinIn = spring({
            frame: Math.max(0, frame - (14 + idx * 10)),
            fps,
            config: THEME.spring.bouncy,
          });
          const color = toneColor(pin.tone ?? 'gold');

          return (
            <div
              key={`${pin.label}-${idx}`}
              style={{
                position: 'absolute',
                left: `${pin.x}%`,
                top: `${pin.y}%`,
                transform: `translate(-50%, -50%) scale(${pinIn})`,
                opacity: pinIn,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: isVertical ? '14px 20px' : '12px 18px',
                borderRadius: 16,
                backgroundColor: 'rgba(9, 13, 20, 0.88)',
                border: `1px solid ${color}88`,
                boxShadow: `0 16px 36px rgba(0,0,0,0.45)`,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: color,
                  boxShadow: `0 0 12px ${color}`,
                }}
              />
              <div>
                <div
                  style={{
                    fontFamily: THEME.fonts.mono,
                    fontSize: isVertical ? 16 : 14,
                    color: THEME.colors.textMuted,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                  }}
                >
                  {pin.label}
                </div>
                <div
                  style={{
                    fontFamily: THEME.fonts.mono,
                    fontSize: isVertical ? 28 : 24,
                    fontWeight: 700,
                    color,
                  }}
                >
                  {pin.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
