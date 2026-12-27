import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { formatINR, toneColor, toneSoft } from '../format';
import { THEME } from '../theme';
import { HookSceneData } from '../types';

type Props = {
  data: HookSceneData;
  isVertical?: boolean;
};

export const HookTitleCard: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const accent = toneColor(data.accent ?? 'gold');
  const soft = toneSoft(data.accent ?? 'gold');

  const kickerIn = spring({ frame, fps, config: THEME.spring.crisp });
  const headlineIn = spring({ frame: Math.max(0, frame - 6), fps, config: THEME.spring.smooth });
  const subIn = spring({ frame: Math.max(0, frame - 16), fps, config: THEME.spring.smooth });

  const numberProgress = interpolate(frame, [10, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: THEME.ease.outExpo,
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: isVertical ? 'center' : 'flex-start',
        width: '100%',
        height: '100%',
        padding: isVertical ? '160px 72px 340px' : '110px 120px 140px',
        textAlign: isVertical ? 'center' : 'left',
      }}
    >
      {/* Kicker pill */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 22px',
          borderRadius: 999,
          backgroundColor: soft,
          border: `1px solid ${accent}55`,
          fontFamily: THEME.fonts.mono,
          fontSize: isVertical ? 24 : 18,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: accent,
          transform: `translateY(${interpolate(kickerIn, [0, 1], [18, 0])}px)`,
          opacity: kickerIn,
          marginBottom: isVertical ? 36 : 28,
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: accent,
          }}
        />
        {data.kicker}
      </div>

      {/* Main punchline headline */}
      <div
        style={{
          fontFamily: THEME.fonts.display,
          fontSize: isVertical ? 84 : 88,
          fontWeight: 800,
          lineHeight: 1.06,
          letterSpacing: '-0.03em',
          color: THEME.colors.text,
          maxWidth: isVertical ? 940 : 1280,
          transform: `translateY(${interpolate(headlineIn, [0, 1], [30, 0])}px)`,
          opacity: headlineIn,
        }}
      >
        {data.headline}
        {data.highlightText ? (
          <>
            {' '}
            <span
              style={{
                color: accent,
                background: `linear-gradient(120deg, ${accent}, #FDE68A)`,
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {data.highlightText}
            </span>
          </>
        ) : null}
      </div>

      {/* Optional big stat badge */}
      {typeof data.bigNumber === 'number' ? (
        <div
          style={{
            marginTop: isVertical ? 54 : 42,
            display: 'inline-flex',
            alignItems: 'baseline',
            gap: 14,
            padding: isVertical ? '22px 38px' : '18px 34px',
            borderRadius: 24,
            backgroundColor: THEME.colors.bgCard,
            border: `1px solid ${accent}44`,
            boxShadow: `0 24px 64px rgba(0,0,0,0.45)`,
            opacity: subIn,
            transform: `scale(${interpolate(subIn, [0, 1], [0.92, 1])})`,
          }}
        >
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: isVertical ? 78 : 72,
              fontWeight: 700,
              color: accent,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatINR(Math.round(data.bigNumber * numberProgress), {
              prefix: data.bigNumberPrefix ?? '₹',
              suffix: data.bigNumberSuffix ?? '',
            })}
          </span>
        </div>
      ) : null}

      {/* Subline */}
      {data.subline ? (
        <div
          style={{
            marginTop: isVertical ? 36 : 30,
            fontFamily: THEME.fonts.body,
            fontSize: isVertical ? 34 : 28,
            fontWeight: 500,
            lineHeight: 1.4,
            color: THEME.colors.textMuted,
            maxWidth: isVertical ? 880 : 1020,
            transform: `translateY(${interpolate(subIn, [0, 1], [16, 0])}px)`,
            opacity: subIn,
          }}
        >
          {data.subline}
        </div>
      ) : null}
    </div>
  );
};
