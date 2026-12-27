import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { CostBreakdownBar } from '../components/CostBreakdownBar';
import { HeroCallout } from '../components/HeroCallout';
import { HighlightedCaptions } from '../components/HighlightedCaptions';
import { HookTitleCard } from '../components/HookTitleCard';
import { ProfitWaterfall } from '../components/ProfitWaterfall';
import { SplitComparison } from '../components/SplitComparison';
import { EpisodeScene } from '../types';
import { ArtPlate } from '../components/ArtPlate';
import { FilmFrame,FilmSubtitles } from '../components/FilmFrame';

type Props = {
  scene: EpisodeScene;
  isVertical?: boolean;
};

export const SceneRenderer: React.FC<Props> = ({ scene, isVertical }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Crisp 8-frame enter + 6-frame exit cross-fade for smooth pacing.
  const opacityIn = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  const opacityOut = interpolate(
    frame,
    [Math.max(8, durationInFrames - 6), Math.max(9, durationInFrames)],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  const fade = Math.min(Math.round(fps*(scene.transition === 'quick' ? .1 : .48)),Math.floor(durationInFrames/2));
  const sceneOpacity = scene.transition === 'cut' ? 1 :
    scene.transition === 'soft' || scene.transition === 'quick'
      ? Math.min(1, frame / fade, (durationInFrames - frame) / fade)
      : Math.min(opacityIn, opacityOut);

  let visual: React.ReactNode = null;
  switch (scene.type) {
    case 'hook':
      visual = <HookTitleCard data={scene.data} isVertical={isVertical} />;
      break;
    case 'counter':
      visual = <AnimatedCounter data={scene.data} isVertical={isVertical} />;
      break;
    case 'waterfall':
      visual = <ProfitWaterfall data={scene.data} isVertical={isVertical} />;
      break;
    case 'breakdown':
      visual = <CostBreakdownBar data={scene.data} isVertical={isVertical} />;
      break;
    case 'comparison':
      visual = <SplitComparison data={scene.data} isVertical={isVertical} />;
      break;
    case 'hero':
      visual = <HeroCallout data={scene.data} isVertical={isVertical} />;
      break;
  }

  return (
    <AbsoluteFill style={{ opacity: sceneOpacity }}>
      {/* Scene narration (generated via Sarvam AI or edge-tts) */}
      {scene.audioFile ? <Audio src={staticFile(scene.audioFile)} trimBefore={Math.round((scene.voiceOffset ?? 0) * fps)} /> : null}

      {/* Optional SFX cues anchored to exact timestamps */}
      {scene.sfx?.map((cue, idx) => (
        <Sequence key={`${cue.file}-${idx}`} from={Math.max(0, Math.round(cue.atSec * fps))}>
          <Audio src={staticFile(cue.file)} volume={cue.effect ? (localFrame) => {
            const left = durationInFrames - Math.round(cue.atSec * fps) - localFrame;
            const fade = cue.bed ? Math.min(1, (localFrame + 1) / (fps * .12)) : 1;
            return (cue.volume ?? .45) * (scene.audioFile ? .48 : 1) * fade *
              Math.max(0, Math.min(1, left / (fps * (cue.bed ? .24 : .05))));
          } : cue.volume ?? 0.45} />
        </Sequence>
      ))}

      {/* Main animated visual */}
      {scene.film && scene.art ? <FilmFrame scene={scene} vertical={!!isVertical}/> : scene.art ? <ArtPlate art={scene.art} vertical={!!isVertical} /> : visual}

      {/* Synced karaoke captions */}
      {scene.film&&!scene.captions?.length?<FilmSubtitles scene={scene} vertical={!!isVertical}/>:<HighlightedCaptions
        captions={scene.captions}
        fallbackText={scene.narration}
        isVertical={isVertical}
      />}
    </AbsoluteFill>
  );
};
