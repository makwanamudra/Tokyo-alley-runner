export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'wormhole_in'
  | 'break_room'
  | 'wormhole_out'
  | 'countdown'
  | 'gameover';

export type CameraPreset = 'side' | 'chase' | 'top';

export type DialogueCategory = 'greeting' | 'business' | 'lore' | 'funFact' | 'idle';

export interface BreakChoice {
  id: string;
  label: string;
  category: Exclude<DialogueCategory, 'greeting' | 'idle'>;
}

export interface BreakLocation {
  id: string;
  name: string;
  japaneseName: string;
  accentColor: string;
  secondaryColor: string;
  npcName: string;
  npcRole: string;
  drinkName: string;
  durationSeconds: number;
  choices: BreakChoice[];
  dialogueLines: Record<DialogueCategory, string[]>;
}

export interface HudSnapshot {
  phase: GamePhase;
  distance: number;
  shards: number;
  highScore: number;
  speed: number;
  cameraPreset: CameraPreset;
  countdownValue: number;
  muted: boolean;
  isNewBest: boolean;
  activeBreakId: string;
  breakTimerRemaining: number;
  chefLine: string;
  chefBubbleScreen: { x: number; y: number; visible: boolean };
  bowlReady: boolean;
}
