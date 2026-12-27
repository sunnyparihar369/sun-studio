import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { toneColor, toneSoft } from '../format';
import { THEME } from '../theme';
import { SplitComparisonSceneData, SplitSide } from '../types';

type Props = {
  data: SplitComparisonSceneData;
  isVertical?: boolean;
};

const SideCard: React.FC<{ side: SplitSide; frame: number; fps: number; delay: number; isVertical?: boolean }> = ({
  side,
  frame,
  fps,
  delay,
  isVertical,
}) => {
  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: THEME.spring.smooth,
  });
  const color = toneColor(side.tone);
  const soft = toneSoft(side.tone);

  return (
    <div
      style={{
        flex: 1,
        backgroundColor: THEME.colors.bgCard,
        border: `1px solid ${color}55`,
        borderRadius: 28,
        padding: isVertical ? '38px 36px' : '44px 42px',
        display: 'flex',
        flexDirection: 'column',
        gap: isVertical ? 20 : 24,
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [32, 0])}px)`,
        boxShadow: `0 24px 60px rgba(0,0,0,0.38)`,
      }}
    >
      <div
        style={{
          alignSelf: 'flex-start',
          padding: '8px 18px',
          borderRadius: 999,
          backgroundColor: soft,
          color,
          fontFamily: THEME.fonts.mono,
          fontSize: isVertical ? 22 : 17,
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        {side.tag}
      </div>

      <div
        style={{
          fontFamily: THEME.fonts.display,
          fontSize: isVertical ? 40 : 34,
          fontWeight: 800,
          color: THEME.colors.text,
          lineHeight: 1.15,
        }}
      >
        {side.title}
      </div>

      <div
        style={{
          fontFamily: THEME.fonts.mono,
          fontSize: isVertical ? 66 : 62,
          fontWeight: 700,
          color,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {side.value}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
        {side.bullets.map((b, idx) => (
          <div
            key={`${b}-${idx}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontFamily: THEME.fonts.body,
              fontSize: isVertical ? 27 : 22,
              color: THEME.colors.textMuted,
              lineHeight: 1.35,
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: color,
                flexShrink: 0,
              }}
            />
            <span>{b}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SplitComparison: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: THEME.spring.smooth });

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
          fontFamily: THEME.fonts.display,
          fontSize: isVertical ? 54 : 52,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: THEME.colors.text,
          marginBottom: isVertical ? 40 : 42,
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [16, 0])}px)`,
          textAlign: isVertical ? 'center' : 'left',
        }}
      >
        {data.title}
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: isVertical ? 'column' : 'row',
          gap: isVertical ? 28 : 34,
          alignItems: 'stretch',
        }}
      >
        <SideCard side={data.left} frame={frame} fps={fps} delay={8} isVertical={isVertical} />
        <SideCard side={data.right} frame={frame} fps={fps} delay={22} isVertical={isVertical} />
      </div>
    </div>
  );
};
