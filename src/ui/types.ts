import type { MenuInput } from '../game/Input';
import type { MatchEvent, MatchOptions, MatchState, OpponentId } from '../game/types';

export interface UISettings {
  sound: boolean;
  music: boolean;
  cameraShake: boolean;
  reducedMotion: boolean;
  touchControls: boolean;
  hints: boolean;
  volume: number;
  quality: 'high' | 'performance';
  roundSeconds: number;
}

export type UIControl = 'up' | 'down' | 'left' | 'right' | 'throw' | 'catch' | 'dodge' | 'duck' | 'special' | 'sprint';

export interface UIHooks {
  onStart: (options: MatchOptions) => void;
  onRematch: () => void;
  onQuit: () => void;
  onPause: () => void;
  onSettings: (settings: Readonly<UISettings>) => void;
  onControl: (control: UIControl, active: boolean) => void;
  onPreview: (opponent: OpponentId) => void;
  onSound: (kind: 'move' | 'select' | 'back') => void;
  onActivity: () => void;
}

export interface UIHandle {
  readonly viewport: HTMLElement;
  readonly settings: Readonly<UISettings>;
  update: (state: Readonly<MatchState>, dt: number) => void;
  handleEvent: (event: MatchEvent) => void;
  menuActive: () => boolean;
  menuInput: (input: MenuInput) => void;
  setReady: (ready: boolean) => void;
}
