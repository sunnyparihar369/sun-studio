import React from 'react';
import { THEME } from '../theme';

type Props = {
  chapters: string[];
  activeChapter: string;
  progress: number; // 0..1 across entire episode
  isVertical?: boolean;
};

export const ChapterBar: React.FC<Props> = ({
  chapters,
  activeChapter,
  progress,
  isVertical,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: isVertical ? 36 : 26,
        left: isVertical ? 48 : 56,
        right: isVertical ? 48 : 260,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        zIndex: 20,
      }}
    >
      {/* Slim continuous progress bar */}
      <div
        style={{
          height: 4,
          borderRadius: 999,
          backgroundColor: 'rgba(255,255,255,0.09)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${THEME.colors.gold}, ${THEME.colors.profit})`,
          }}
        />
      </div>

      {/* Chapter pills */}
      {!isVertical ? (
        <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
          {chapters.map((chapter, idx) => {
            const active = chapter === activeChapter;
            return (
              <div
                key={`${chapter}-${idx}`}
                style={{
                  fontFamily: THEME.fonts.mono,
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: active ? THEME.colors.gold : THEME.colors.textDim,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ opacity: 0.65 }}>{String(idx + 1).padStart(2, '0')}</span>
                <span>{chapter}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
