import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { formatINR, toneColor, toneSoft } from '../format';
import { THEME } from '../theme';
import { CounterSceneData } from '../types';

type Props = {
  data: CounterSceneData;
  isVertical?: boolean;
};

export const AnimatedCounter: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({
    frame,
    fps,
    config: THEME.spring.smooth,
  });

  const countProgress = interpolate(frame, [8, 52], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: THEME.ease.outExpo,
  });

  const currentVal = data.value * countProgress;
  const color = toneColor(data.accent ?? 'gold');
  const soft = toneSoft(data.accent ?? 'gold');

  const compareIn = spring({
    frame: Math.max(0, frame - 38),
    fps,
    config: THEME.spring.crisp,
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        padding: isVertical ? '120px 64px 320px' : '90px 120px 140px',
        transform: `translateY(${interpolate(cardIn, [0, 1], [34, 0])}px)`,
        opacity: cardIn,
      }}
    >
      {/* Top kicker label */}
      <div
        style={{
          fontFamily: THEME.fonts.mono,
          fontSize: isVertical ? 26 : 20,
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color,
          backgroundColor: soft,
          border: `1px solid ${color}44`,
          padding: '10px 22px',
          borderRadius: 999,
          marginBottom: isVertical ? 42 : 30,
        }}
      >
        {data.label}
      </div>

      {/* Hero counting number */}
      <div
        style={{
          fontFamily: THEME.fonts.mono,
          fontSize: isVertical ? 116 : 138,
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
          color: THEME.colors.text,
          fontVariantNumeric: 'tabular-nums',
          textShadow: `0 12px 60px ${color}33`,
        }}
      >
        {formatINR(Math.round(currentVal), {
          prefix: data.prefix ?? '₹',
          suffix: data.suffix ?? '',
        })}
      </div>

      {data.sublabel ? (
        <div
          style={{
            marginTop: 22,
            fontFamily: THEME.fonts.display,
            fontSize: isVertical ? 36 : 28,
            fontWeight: 500,
            color: THEME.colors.textMuted,
            textAlign: 'center',
            maxWidth: isVertical ? 880 : 960,
          }}
        >
          {data.sublabel}
        </div>
      ) : null}

      {/* Optional punchy comparison pill */}
      {data.compareLabel && data.compareValue ? (
        <div
          style={{
            marginTop: isVertical ? 60 : 48,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            padding: isVertical ? '22px 34px' : '16px 30px',
            borderRadius: 20,
            backgroundColor: THEME.colors.bgCard,
            border: `1px solid ${THEME.colors.borderStrong}`,
            opacity: compareIn,
            transform: `scale(${interpolate(compareIn, [0, 1], [0.92, 1])})`,
          }}
        >
          <span
            style={{
              fontFamily: THEME.fonts.body,
              fontSize: isVertical ? 28 : 22,
              color: THEME.colors.textMuted,
            }}
          >
            {data.compareLabel}
          </span>
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: isVertical ? 36 : 28,
              fontWeight: 700,
              color,
            }}
          >
            {data.compareValue}
          </span>
        </div>
      ) : null}
    </div>
  );
};
