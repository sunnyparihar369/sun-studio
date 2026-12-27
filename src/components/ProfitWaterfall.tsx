import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { formatINR, formatINRCompact } from '../format';
import { THEME } from '../theme';
import { WaterfallSceneData } from '../types';

type Props = {
  data: WaterfallSceneData;
  isVertical?: boolean;
};

/**
 * Animated unit-economics waterfall chart:
 * Revenue -> Costs -> Taxes -> Net Profit (signature @PaisaDecodeHQ visual).
 */
export const ProfitWaterfall: React.FC<Props> = ({ data, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: THEME.spring.smooth });

  // Compute running waterfall bars
  let running = 0;
  const computed = data.steps.map((step, idx) => {
    if (idx === 0 || step.isTotal) {
      const top = step.isTotal ? step.amount : step.amount;
      running = top;
      return {
        ...step,
        start: 0,
        end: top,
        displayValue: top,
        barColor: step.isTotal
          ? step.amount >= 0
            ? THEME.colors.profit
            : THEME.colors.loss
          : THEME.colors.accent,
      };
    }
    const start = running;
    const end = running + step.amount;
    running = end;
    return {
      ...step,
      start: Math.min(start, end),
      end: Math.max(start, end),
      displayValue: step.amount,
      barColor: step.amount >= 0 ? THEME.colors.profit : THEME.colors.loss,
    };
  });

  const maxVal = Math.max(...computed.map((b) => Math.max(Math.abs(b.end), Math.abs(b.start))), 1);
  const chartHeight = isVertical ? 560 : 440;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        padding: isVertical ? '120px 56px 320px' : '96px 96px 140px',
      }}
    >
      {/* Header */}
      <div
        style={{
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [20, 0])}px)`,
          marginBottom: isVertical ? 48 : 36,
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

      {/* Chart Container */}
      <div
        style={{
          backgroundColor: THEME.colors.bgCard,
          border: `1px solid ${THEME.colors.border}`,
          borderRadius: 28,
          padding: isVertical ? '72px 28px 36px' : '72px 48px 36px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: isVertical ? 14 : 24,
          height: chartHeight + 186,
          boxShadow: '0 24px 70px rgba(0,0,0,0.4)',
        }}
      >
        {computed.map((bar, i) => {
          const barStartFrame = 10 + i * 10;
          const grow = spring({
            frame: Math.max(0, frame - barStartFrame),
            fps,
            config: THEME.spring.smooth,
          });

          const rawHeight = Math.max(10, ((bar.end - bar.start) / maxVal) * chartHeight);
          const bottomOffset = (Math.max(0, bar.start) / maxVal) * chartHeight;
          const animatedHeight = rawHeight * grow;

          return (
            <div
              key={`${bar.label}-${i}`}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              {/* Plot area */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: chartHeight,
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                {/* Floating value label */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: bottomOffset + animatedHeight + 12,
                    fontFamily: THEME.fonts.mono,
                    fontSize: isVertical ? 22 : 20,
                    fontWeight: 700,
                    color: bar.barColor,
                    opacity: grow,
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {bar.displayValue > 0 && i > 0 && !bar.isTotal ? '+' : ''}
                  {formatINRCompact(bar.displayValue)}
                </div>

                {/* Bar */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: bottomOffset,
                    width: isVertical ? '76%' : '68%',
                    height: animatedHeight,
                    borderRadius: 12,
                    background: `linear-gradient(180deg, ${bar.barColor}, ${bar.barColor}B0)`,
                    boxShadow: bar.isTotal ? `0 0 28px ${bar.barColor}44` : undefined,
                  }}
                />
              </div>

              {/* X-axis label */}
              <div
                style={{
                  marginTop: 18,
                  textAlign: 'center',
                  height: 58,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                }}
              >
                <div
                  style={{
                    fontFamily: THEME.fonts.body,
                    fontSize: isVertical ? 20 : 19,
                    fontWeight: bar.isTotal ? 800 : 600,
                    color: bar.isTotal ? THEME.colors.text : THEME.colors.textMuted,
                    lineHeight: 1.2,
                  }}
                >
                  {bar.label}
                </div>
                {bar.note ? (
                  <div
                    style={{
                      marginTop: 4,
                      fontFamily: THEME.fonts.mono,
                      fontSize: 13,
                      color: THEME.colors.textDim,
                    }}
                  >
                    {bar.note}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom exact net takeaway */}
      {computed.some((b) => b.isTotal) ? (
        <div
          style={{
            marginTop: 22,
            display: 'flex',
            justifyContent: 'flex-end',
            fontFamily: THEME.fonts.mono,
            fontSize: isVertical ? 24 : 20,
            color: THEME.colors.profit,
            opacity: interpolate(frame, [40, 62], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          Before tax &amp; EMI:{' '}
          {formatINR(computed.find((b) => b.isTotal)?.amount ?? 0)}
          {data.unitSuffix ?? ''}
        </div>
      ) : null}
    </div>
  );
};
