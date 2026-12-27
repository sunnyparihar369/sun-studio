import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import { WordTiming } from '../types';

type Props = {
  captions?: WordTiming[];
  fallbackText?: string;
  isVertical?: boolean;
};

/**
 * Word-level karaoke captions synced to Sarvam AI narration via Whisper timestamps.
 * Falls back to a clean chunked preview when captions haven't been aligned yet.
 */
export const HighlightedCaptions: React.FC<Props> = ({
  captions,
  fallbackText,
  isVertical,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  if (captions && captions.length > 0) {
    // Show a rolling window of ~6 words around the currently spoken word.
    let activeIndex = 0;
    while (activeIndex + 1 < captions.length && captions[activeIndex + 1].start <= nowSec) activeIndex++;
    const windowSize = isVertical ? 5 : 8;
    const pageStart = Math.floor(activeIndex / windowSize) * windowSize;
    const visible = captions.slice(pageStart, pageStart + windowSize);

    return (
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 52 : 120,
          right: isVertical ? 52 : 120,
          bottom: isVertical ? 220 : 48,
          display: 'flex',
          justifyContent: 'center',
          zIndex: 30,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: isVertical ? '8px 14px' : '6px 12px',
            padding: isVertical ? '16px 26px' : '12px 24px',
            borderRadius: 18,
            backgroundColor: 'rgba(9, 13, 20, 0.82)',
            border: `1px solid ${THEME.colors.border}`,
            backdropFilter: 'blur(10px)',
            maxWidth: isVertical ? 960 : 1280,
          }}
        >
          {visible.map((item, i) => {
            const isActive = nowSec >= item.start && nowSec <= item.end;
            const isPast = nowSec > item.end;
            return (
              <span
                key={`${item.word}-${pageStart + i}`}
                style={{
                  fontFamily: THEME.fonts.display,
                  fontSize: isVertical ? 40 : 28,
                  fontWeight: isActive || item.highlight ? 800 : 600,
                  lineHeight: 1.25,
                  color: isActive
                    ? THEME.colors.gold
                    : item.highlight
                      ? THEME.colors.profit
                      : isPast
                        ? THEME.colors.text
                        : 'rgba(248, 250, 252, 0.62)',
                  transform: isActive ? 'scale(1.06)' : 'scale(1)',
                  transition: 'none',
                }}
              >
                {item.word}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (!fallbackText) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: isVertical ? 52 : 140,
        right: isVertical ? 52 : 140,
        bottom: isVertical ? 220 : 42,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 30,
      }}
    >
      <div
        style={{
          padding: isVertical ? '14px 24px' : '10px 22px',
          borderRadius: 16,
          backgroundColor: 'rgba(9, 13, 20, 0.78)',
          border: `1px solid ${THEME.colors.border}`,
          fontFamily: THEME.fonts.body,
          fontSize: isVertical ? 32 : 22,
          fontWeight: 600,
          lineHeight: 1.38,
          textAlign: 'center',
          color: THEME.colors.text,
          maxWidth: isVertical ? 940 : 1200,
        }}
      >
        {fallbackText}
      </div>
    </div>
  );
};
