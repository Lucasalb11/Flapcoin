/**
 * FLAPCOIN - Shared TypeScript Types
 * Tipos compartilhados entre frontend e contratos Soroban
 */

// Stellar Network Types
export type StellarNetwork = 'testnet' | 'mainnet' | 'futurenet';

// Wallet Connection Types
export interface WalletConnection {
  publicKey: string;
  isConnected: boolean;
  network: StellarNetwork;
}

// Game State Types
export interface GameState {
  isPlaying: boolean;
  isPaused: boolean;
  score: number;
  highScore: number;
  lives: number;
  level: number;
  gameOver: boolean;
  gameStarted: boolean;
}

// Player Types
export interface Player {
  publicKey: string;
  nickname?: string;
  totalScore: number;
  gamesPlayed: number;
  xlmBalance: number;
  flapcoinBalance: number;
}

// Game Session Types
export interface GameSession {
  id: string;
  playerId: string;
  startTime: number;
  endTime?: number;
  finalScore: number;
  xlmBet: number;
  flapcoinReward: number;
  isActive: boolean;
}

// Leaderboard Types
export interface LeaderboardEntry {
  rank: number;
  publicKey: string;
  nickname?: string;
  highScore: number;
  totalXlm: number;
  gamesPlayed: number;
}

// Betting Types
export interface BetOptions {
  minBet: number; // XLM stroops
  maxBet: number; // XLM stroops
  multiplier: number; // Reward multiplier based on score
}

// Game Physics Types
export interface Bird {
  x: number;
  y: number;
  velocity: number;
  rotation: number;
}

export interface Pipe {
  x: number;
  topHeight: number;
  bottomHeight: number;
  passed: boolean;
  gapSize: number;
}

export interface GameConfig {
  gravity: number;
  jumpForce: number;
  pipeSpeed: number;
  pipeGap: number;
  birdSize: number;
  pipeWidth: number;
  canvasWidth: number;
  canvasHeight: number;
}

// Contract Interaction Types
export interface ContractCall {
  contractId: string;
  method: string;
  args: any[];
  value?: string; // XLM amount
}

export interface ContractResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  transactionHash?: string;
}

// Tournament Types
export interface Tournament {
  id: string;
  name: string;
  startTime: number;
  endTime: number;
  entryFee: number; // XLM stroops
  prizePool: number; // XLM stroops
  participants: string[]; // public keys
  isActive: boolean;
}

// FLAPCOIN Token Types
export interface FlapcoinToken {
  symbol: 'FLAPCOIN';
  issuer: string;
  totalSupply: number;
  circulatingSupply: number;
}

// Game Events
export type GameEvent = 
  | { type: 'GAME_START'; payload: { bet: number } }
  | { type: 'GAME_END'; payload: { score: number; reward: number } }
  | { type: 'SCORE_UPDATE'; payload: { score: number } }
  | { type: 'COLLISION'; payload: { position: { x: number; y: number } } }
  | { type: 'PIPE_PASSED'; payload: { pipeIndex: number } }
  | { type: 'POWER_UP'; payload: { type: string; duration: number } };

// Store State Types (Zustand)
export interface GameStore extends GameState {
  // Actions
  startGame: (bet: number) => void;
  endGame: () => void;
  updateScore: (score: number) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  resetGame: () => void;
}

export interface WalletStore extends WalletConnection {
  // Actions
  connect: () => Promise<boolean>;
  disconnect: () => void;
  switchNetwork: (network: StellarNetwork) => Promise<boolean>;
}

export interface PlayerStore {
  player: Player | null;
  leaderboard: LeaderboardEntry[];
  
  // Actions
  loadPlayer: (publicKey: string) => Promise<void>;
  updatePlayer: (updates: Partial<Player>) => void;
  loadLeaderboard: () => Promise<void>;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Environment Variables
export interface EnvConfig {
  STELLAR_NETWORK: StellarNetwork;
  STELLAR_RPC_URL: string;
  CONTRACT_ID: string;
  FLAPCOIN_ISSUER: string;
  GAME_FEE_PERCENT: number;
  MIN_BET_XLM: number;
  MAX_BET_XLM: number;
}
