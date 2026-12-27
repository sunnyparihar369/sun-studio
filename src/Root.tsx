import React from 'react';
import { Composition } from 'remotion';
import sampleEpisode from '../episodes/sample-petrol-pump.json';
import { EpisodeVideo, EpisodeVideoProps } from './compositions/EpisodeVideo';
import { Episode } from './types';

function totalFrames(episode: Episode): number {
  const fps = episode.fps || 30;
  return episode.scenes.reduce((sum, s) => sum + Math.max(15, Math.round(s.durationSec * fps)), 0);
}

const defaultEpisode = sampleEpisode as Episode;
function dimensions(episode:Episode, vertical:boolean) {
  const height=episode.quality || 1080;
  const width={480:854,720:1280,1080:1920,2160:3840}[height];
  return vertical?{width:height,height:width}:{width,height};
}

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FinanceEpisode16x9"
        component={EpisodeVideo}
        durationInFrames={totalFrames(defaultEpisode)}
        fps={defaultEpisode.fps || 30}
        width={1920}
        height={1080}
        defaultProps={{ episode: defaultEpisode } satisfies EpisodeVideoProps}
        calculateMetadata={({ props }) => ({
          ...dimensions(props.episode,false),
          durationInFrames: totalFrames(props.episode),
          fps: props.episode.fps || 30,
        })}
      />

      <Composition
        id="FinanceShort9x16"
        component={EpisodeVideo}
        durationInFrames={totalFrames(defaultEpisode)}
        fps={defaultEpisode.fps || 30}
        width={1080}
        height={1920}
        defaultProps={{ episode: defaultEpisode } satisfies EpisodeVideoProps}
        calculateMetadata={({ props }) => ({
          ...dimensions(props.episode,true),
          durationInFrames: totalFrames(props.episode),
          fps: props.episode.fps || 30,
        })}
      />
    </>
  );
};
