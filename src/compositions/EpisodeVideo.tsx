import React, { useMemo } from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BackgroundGrid } from '../components/BackgroundGrid';
import { ChapterBar } from '../components/ChapterBar';
import { THEME } from '../theme';
import { Episode } from '../types';
import { SceneRenderer } from './SceneRenderer';

export type EpisodeVideoProps = {
  episode: Episode;
};

export const EpisodeVideo: React.FC<EpisodeVideoProps> = ({ episode }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isVertical = height > width;

  const timeline = useMemo(() => {
    let cursor = 0;
    return episode.scenes.map((scene) => {
      const from = cursor;
      const frames = Math.max(15, Math.round(scene.durationSec * fps));
      cursor += frames;
      return { scene, from, frames };
    });
  }, [episode.scenes, fps]);

  const uniqueChapters = useMemo(() => {
    const out: string[] = [];
    for (const s of episode.scenes) {
      if (!out.includes(s.chapter)) out.push(s.chapter);
    }
    return out;
  }, [episode.scenes]);

  const activeScene =
    timeline.find((t) => frame >= t.from && frame < t.from + t.frames)?.scene ??
    episode.scenes[episode.scenes.length - 1];

  const progress = durationInFrames > 0 ? frame / durationInFrames : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.bg, width:isVertical?1080:1920, height:isVertical?1920:1080,
      transformOrigin:'top left', transform:'scale(' + width/(isVertical?1080:1920) + ',' + height/(isVertical?1920:1080) + ')' }}>
      <BackgroundGrid
        accent={episode.accentColor ?? THEME.colors.gold}
        channelHandle={episode.channelHandle}
        isVertical={isVertical}
      />

      {episode.bgmFile ? (
        <Audio src={staticFile(episode.bgmFile)} volume={(episode.bgmVolume ?? 0.08) * (activeScene?.audioFile ? .55 : 1)} loop />
      ) : null}

      {!activeScene?.film && <ChapterBar
        chapters={uniqueChapters}
        activeChapter={activeScene?.chapter ?? ''}
        progress={progress}
        isVertical={isVertical}
      />}

      {timeline.map(({ scene, from, frames }) => (
        <Sequence key={scene.id} from={from} durationInFrames={frames} name={scene.id}>
          <SceneRenderer scene={scene} isVertical={isVertical} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
