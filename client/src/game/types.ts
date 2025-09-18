export interface Vector2D {
  x: number;
  y: number;
}

export interface Bird {
  position: Vector2D;
  velocity: Vector2D;
  size: {
    width: number;
    height: number;
  };
  rotation: number;
  isAlive: boolean;
}

export interface Pipe {
  id: string;
  x: number;
  topHeight: number;
  bottomHeight: number;
  width: number;
  passed: boolean;
  gap: number;
}

export interface MultiplierSystem {
  current: number;
  max: number;
  increment: number;
  baseWinnings: number;
  potentialWinnings: number;
  lastIncrease: number;
  isAnimating: boolean;
}

export interface VisualEffect {
  id: string;
  type: 'multiplier_increase' | 'potential_winnings' | 'combo';
  position: Vector2D;
  startTime: number;
  duration: number;
  text: string;
  color: string;
  scale: number;
  opacity: number;
}

export interface GameState {
  bird: Bird;
  pipes: Pipe[];
  score: number;
  highScore: number;
  isPlaying: boolean;
  isPaused: boolean;
  gameStarted: boolean;
  gameOver: boolean;
  multiplier: MultiplierSystem;
  visualEffects: VisualEffect[];
  betAmount: number;
}

export interface GameConfig {
  readonly canvas: {
    readonly width: number;
    readonly height: number;
  };
  readonly bird: {
    readonly width: number;
    readonly height: number;
    readonly jumpForce: number;
    readonly gravity: number;
    readonly maxVelocity: number;
    readonly startX: number;
    readonly startY: number;
  };
  readonly pipes: {
    readonly width: number;
    readonly gap: number;
    readonly speed: number;
    readonly spawnDistance: number;
    readonly minHeight: number;
    readonly maxHeight: number;
  };
  readonly physics: {
    readonly gravity: number;
    readonly jumpForce: number;
    readonly terminalVelocity: number;
  };
  readonly multiplier: {
    readonly baseMultiplier: number;
    readonly increment: number;
    readonly maxMultiplier: number;
    readonly animationDuration: number;
  };
}

export interface WinningsCalculator {
  readonly baseBet: number;
  readonly currentMultiplier: number;
  readonly potentialWinnings: number;
  readonly maxPossibleWinnings: number;
}

export interface UIState {
  readonly showStartScreen: boolean;
  readonly showGameOver: boolean;
  readonly showPause: boolean;
  readonly betAmount: number;
  readonly walletBalance: number;
  readonly soundEnabled: boolean;
}

export interface TelegramTheme {
  readonly primary: string;
  readonly secondary: string;
  readonly background: string;
  readonly surface: string;
  readonly onPrimary: string;
  readonly onSecondary: string;
  readonly onBackground: string;
  readonly onSurface: string;
  readonly accent: string;
  readonly destructive: string;
  readonly success: string;
  readonly warning: string;
}

// Validation schemas
export interface BetValidation {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

// Error handling
export interface GameError {
  readonly code: string;
  readonly message: string;
  readonly timestamp: number;
  readonly context?: Record<string, unknown>;
}

// Events
export type GameEventType = 
  | 'game_start'
  | 'game_over' 
  | 'score_update'
  | 'multiplier_increase'
  | 'max_multiplier_reached'
  | 'bet_placed'
  | 'winnings_calculated';

export interface GameEvent {
  readonly type: GameEventType;
  readonly timestamp: number;
  readonly data: Record<string, unknown>;
}

export interface GameAssets {
  bird: HTMLImageElement | null;
  pipeTop: HTMLImageElement | null;
  pipeBottom: HTMLImageElement | null;
  background: HTMLImageElement | null;
  ground: HTMLImageElement | null;
}

export interface TouchControls {
  isTouch: boolean;
  startY: number;
  threshold: number;
}
