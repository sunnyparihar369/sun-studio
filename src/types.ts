export type WordTiming = {
  word: string;
  start: number; // seconds relative to scene start
  end: number;   // seconds relative to scene start
  highlight?: boolean;
};

export type HookSceneData = {
  kicker: string;
  headline: string;
  highlightText?: string;
  subline?: string;
  bigNumber?: number;
  bigNumberPrefix?: string;
  bigNumberSuffix?: string;
  accent?: 'profit' | 'loss' | 'gold' | 'accent';
};

export type CounterSceneData = {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  sublabel?: string;
  compareLabel?: string;
  compareValue?: string;
  accent?: 'profit' | 'loss' | 'gold' | 'accent';
};

export type WaterfallStep = {
  label: string;
  amount: number; // positive = add/base, negative = deduct
  isTotal?: boolean;
  note?: string;
};

export type WaterfallSceneData = {
  title: string;
  subtitle?: string;
  steps: WaterfallStep[];
  unitSuffix?: string;
};

export type CostBarItem = {
  label: string;
  amount: number;
  color?: 'profit' | 'loss' | 'gold' | 'accent';
  note?: string;
};

export type CostBreakdownSceneData = {
  title: string;
  subtitle?: string;
  items: CostBarItem[];
  totalLabel?: string;
};

export type SplitSide = {
  tag: string;
  title: string;
  value: string;
  bullets: string[];
  tone: 'loss' | 'profit' | 'gold' | 'accent';
};

export type SplitComparisonSceneData = {
  title: string;
  left: SplitSide;
  right: SplitSide;
};

export type HeroPin = {
  label: string;
  value: string;
  x: number; // 0..100 percent
  y: number; // 0..100 percent
  tone?: 'profit' | 'loss' | 'gold' | 'accent';
};

export type HeroCalloutSceneData = {
  title: string;
  subtitle?: string;
  imageSrc?: string; // relative to public/, e.g. assets/petrol-pump.png
  badge?: string;
  pins: HeroPin[];
};

export type BaseScene = {
  style?: string;
  lipSync?: {file:string;offset:number;duration:number;cues:{start:number;end:number;value:string}[]};
  motionCode?: {renderMode?:string;analysis?:{audit?:{cutFrames?:number[]}};assets?:string[];models?:string[];spatial?:boolean;speakers?:boolean;hash:string; frames:number; code:string; review:string; attempt:number; changed:number};
  film?: {
    set: string; action: string; light: string; camera: string;
    backdrop: string; foreground: string; number: number; beat: string;
  };
  transition?: 'fade' | 'cut' | 'soft' | 'quick';
  voiceOffset?: number;
  locked?: boolean;
  art?: {image: string; background: string; ink: string; accent: string; title: string; focus: string; motion: string; face: string};
  id: string;
  chapter: string;
  durationSec: number;
  narration: string;
  cleanPlate?: boolean;
  speechText?: string;
  audioFile?: string; // relative to public/, e.g. audio/s01-hook.wav
  sfx?: Array<{
    file: string; // relative to public/, e.g. sfx/whoosh.wav
    atSec: number;
    effect?: string;
    bed?: boolean;
    volume?: number;
  }>;
  captions?: WordTiming[];
};

export type EpisodeScene =
  | (BaseScene & { type: 'hook'; data: HookSceneData })
  | (BaseScene & { type: 'counter'; data: CounterSceneData })
  | (BaseScene & { type: 'waterfall'; data: WaterfallSceneData })
  | (BaseScene & { type: 'breakdown'; data: CostBreakdownSceneData })
  | (BaseScene & { type: 'comparison'; data: SplitComparisonSceneData })
  | (BaseScene & { type: 'hero'; data: HeroCalloutSceneData });

export type Episode = {
  animation?: 'spatial'|'creative'|'preset';
  kind?: 'long' | 'short';
  quality?: 480 | 720 | 1080 | 2160;
  duration?: number;
  id: string;
  title: string;
  series?: string;
  channelHandle: string;
  fps: number;
  accentColor?: string;
  disclaimer?: string;
  bgmFile?: string;
  bgmVolume?: number;
  scenes: EpisodeScene[];
};
