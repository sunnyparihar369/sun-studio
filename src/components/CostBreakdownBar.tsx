import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { formatINR, toneColor } from '../format';
import { THEME } from '../theme';
import { CostBreakdownSceneData } from '../types';

type Props = {
  data: CostBreakdownSceneData;
  isVertical?: boolean;
};

export const CostBreakdownBar: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: THEME.spring.smooth });
  const total = data.items.reduce((sum, item) => sum + item.amount, 0) || 1;
  const maxItem = Math.max(...data.items.map((item) => item.amount), 1);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        padding: isVertical ? '120px 60px 320px' : '96px 110px 140px',
      }}
    >
      {/* Header */}
      <div
        style={{
          marginBottom: isVertical ? 48 : 38,
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [18, 0])}px)`,
        }}
      >
        <div
          style={{
            fontFamily: THEME.fonts.display,
            fontSize: isVertical ? 56 : 52,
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
              marginTop: 10,
              fontFamily: THEME.fonts.body,
              fontSize: isVertical ? 28 : 24,
              color: THEME.colors.textMuted,
            }}
          >
            {data.subtitle}
          </div>
        ) : null}
      </div>

      {/* Horizontal staggered bars */}
      <div
        style={{
          backgroundColor: THEME.colors.bgCard,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: 28,
          padding: isVertical ? '40px 34px' : '40px 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: isVertical ? 32 : 26,
          boxShadow: '0 24px 70px rgba(0,0,0,0.4)',
        }}
      >
        {data.items.map((item, idx) => {
          const delay = 8 + idx * 8;
          const progress = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: THEME.spring.smooth,
          });
          const color = toneColor(item.color ?? 'gold');
          const pct = Math.round((item.amount / total) * 100);
          const widthPct = (item.amount / maxItem) * 100 * progress;

          return (
            <div key={`${item.label}-${idx}`} style={{ opacity: progress }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                  <span
                    style={{
                      fontFamily: THEME.fonts.display,
                      fontSize: isVertical ? 30 : 24,
                      fontWeight: 700,
                      color: THEME.colors.text,
                    }}
                  >
                    {item.label}
                  </span>
                  {item.note ? (
                    <span
                      style={{
                        fontFamily: THEME.fonts.body,
                        fontSize: isVertical ? 20 : 17,
                        color: THEME.colors.textDim,
                      }}
                    >
                      {item.note}
                    </span>
                  ) : null}
                </div>
                <div
                  style={{
                    fontFamily: THEME.fonts.mono,
                    fontSize: isVertical ? 30 : 25,
                    fontWeight: 700,
                    color,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatINR(Math.round(item.amount * progress))}{' '}
                  <span style={{ fontSize: '0.72em', color: THEME.colors.textDim }}>({pct}%)</span>
                </div>
              </div>

              <div
                style={{
                  height: isVertical ? 24 : 20,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${widthPct}%`,
                    borderRadius: 999,
                    background: `linear-gradient(90deg, ${color}CC, ${color})`,
                    boxShadow: `0 0 18px ${color}40`,
                  }}
                />
              </div>
            </div>
          );
        })}

        {/* Total row */}
        <div
          style={{
            marginTop: 8,
            paddingTop: 22,
            borderTop: `1px solid ${THEME.colors.borderStrong}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: isVertical ? 26 : 21,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: THEME.colors.textMuted,
            }}
          >
            {data.totalLabel ?? 'Total'}
          </span>
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: isVertical ? 40 : 34,
              fontWeight: 700,
              color: THEME.colors.text,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatINR(total)}
          </span>
        </div>
      </div>
    </div>
  );
};
