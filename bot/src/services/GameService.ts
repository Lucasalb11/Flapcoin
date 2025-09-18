import { Logger } from '../utils/Logger';
import { config } from '../config/environment';
import { StellarService } from './StellarService';
import { UserService } from './UserService';

export interface GameResult {
  gameId: string;
  userId: number;
  score: number;
  multiplier: number;
  betAmount: number;
  winnings: number;
  timestamp: number;
}

export interface DailyBonus {
  amount: number;
  streakBonus: number;
  referralBonus: number;
  viralBonus: number;
  total: number;
}

export interface LeaderboardEntry {
  userId: number;
  username?: string;
  score: number;
  timestamp: number;
}

export class GameService {
  private logger: Logger;
  private stellarService: StellarService;
  private userService: UserService;
  private games: Map<string, GameResult> = new Map();
  private leaderboard: LeaderboardEntry[] = [];

  constructor() {
    this.logger = new Logger('GameService');
    this.stellarService = new StellarService();
    this.userService = new UserService();
  }

  /**
   * Create a new game session
   */
  public async createGame(userId: number, betAmount: number, referralCode?: string): Promise<string> {
    try {
      const gameId = this.generateGameId();
      
      // Check user balance
      const balance = await this.stellarService.getBalance(userId);
      if (balance < betAmount) {
        throw new Error('Insufficient balance');
      }

      // Create game result placeholder
      const gameResult: GameResult = {
        gameId,
        userId,
        score: 0,
        multiplier: 1.0,
        betAmount,
        winnings: 0,
        timestamp: Date.now(),
      };

      this.games.set(gameId, gameResult);
      
      this.logger.info(`Game created: ${gameId} for user ${userId} with bet ${betAmount} XLM`);
      
      return gameId;
    } catch (error) {
      this.logger.error('Failed to create game:', error);
      throw error;
    }
  }

  /**
   * Submit game result and calculate winnings
   */
  public async submitGameResult(
    gameId: string, 
    score: number, 
    multiplier: number
  ): Promise<GameResult> {
    try {
      const game = this.games.get(gameId);
      if (!game) {
        throw new Error('Game not found');
      }

      // Calculate winnings
      const winnings = this.calculateWinnings(game.betAmount, score, multiplier);
      
      // Update game result
      game.score = score;
      game.multiplier = multiplier;
      game.winnings = winnings;
      
      // Process payment if winnings > 0
      if (winnings > 0) {
        await this.stellarService.sendPayment(
          game.userId,
          await this.stellarService.getDepositAddress(game.userId),
          winnings,
          `FlapCoin Game Win - Score: ${score}`
        );
      }

      // Update user stats
      await this.userService.updateUserStats(game.userId, {
        totalGames: 1,
        highestScore: score,
        totalBet: game.betAmount,
        totalWon: winnings,
        lastGameTime: Date.now(),
      });

      // Update leaderboard if it's a high score
      await this.updateLeaderboard(game.userId, score);

      this.logger.info(`Game completed: ${gameId}, Score: ${score}, Winnings: ${winnings} XLM`);
      
      return game;
    } catch (error) {
      this.logger.error('Failed to submit game result:', error);
      throw error;
    }
  }

  /**
   * Calculate winnings based on score and multiplier
   */
  private calculateWinnings(betAmount: number, score: number, multiplier: number): number {
    const baseMultiplier = this.getScoreMultiplier(score);
    const totalMultiplier = baseMultiplier * multiplier;
    
    // Apply house edge (2.5%)
    const houseEdge = 0.025;
    const grossWinnings = betAmount * totalMultiplier;
    const netWinnings = grossWinnings * (1 - houseEdge);
    
    return Math.max(0, netWinnings);
  }

  /**
   * Get multiplier based on score
   */
  private getScoreMultiplier(score: number): number {
    if (score < 3) return 0; // No payout for very low scores
    if (score <= 5) return 0.5; // 0.5x
    if (score <= 10) return 0.8; // 0.8x
    if (score <= 15) return 1.0; // 1.0x (break even)
    if (score <= 20) return 1.2; // 1.2x
    if (score <= 25) return 1.5; // 1.5x
    if (score <= 30) return 2.0; // 2.0x
    if (score <= 35) return 3.0; // 3.0x
    if (score <= 40) return 4.0; // 4.0x
    if (score <= 45) return 5.0; // 5.0x
    return 10.0; // 10.0x for exceptional scores
  }

  /**
   * Claim daily bonus
   */
  public async claimDailyBonus(userId: number): Promise<DailyBonus> {
    try {
      const stats = await this.userService.getUserStats(userId);
      const currentTime = Date.now();
      
      // Check if already claimed today
      const lastClaimDay = Math.floor(stats.lastDailyBonusClaim / (1000 * 60 * 60 * 24));
      const currentDay = Math.floor(currentTime / (1000 * 60 * 60 * 24));
      
      if (lastClaimDay >= currentDay) {
        throw new Error('Daily bonus already claimed today');
      }

      // Calculate bonuses
      const baseBonus = 0.05; // 0.05 XLM base bonus
      const streakBonus = Math.min(stats.currentStreak * 0.001, 0.02); // Max 2% streak bonus
      const referralBonus = stats.referralsCount * 0.001; // 0.1% per referral
      const viralBonus = stats.viralShares * 0.001; // 0.1% per share
      
      const totalBonus = baseBonus + streakBonus + referralBonus + viralBonus;
      
      const bonus: DailyBonus = {
        amount: baseBonus,
        streakBonus,
        referralBonus,
        viralBonus,
        total: totalBonus,
      };

      // Send bonus payment
      if (totalBonus > 0) {
        await this.stellarService.sendPayment(
          userId,
          await this.stellarService.getDepositAddress(userId),
          totalBonus,
          'FlapCoin Daily Bonus'
        );
      }

      // Update user stats
      await this.userService.updateUserStats(userId, {
        lastDailyBonusClaim: currentTime,
      });

      this.logger.info(`Daily bonus claimed: User ${userId}, Amount: ${totalBonus.toFixed(2)} XLM`);
      
      return bonus;
    } catch (error) {
      this.logger.error('Failed to claim daily bonus:', error);
      throw error;
    }
  }

  /**
   * Get leaderboard
   */
  public async getLeaderboard(): Promise<LeaderboardEntry[]> {
    return this.leaderboard.sort((a, b) => b.score - a.score);
  }

  /**
   * Update leaderboard with new high score
   */
  private async updateLeaderboard(userId: number, score: number): Promise<void> {
    try {
      const user = await this.userService.getUser(userId);
      
      // Check if this is a new high score for the user
      const existingEntry = this.leaderboard.find(entry => entry.userId === userId);
      
      if (!existingEntry || score > existingEntry.score) {
        // Remove existing entry if it exists
        if (existingEntry) {
          this.leaderboard = this.leaderboard.filter(entry => entry.userId !== userId);
        }
        
        // Add new entry
        const newEntry: LeaderboardEntry = {
          userId,
          username: user?.username,
          score,
          timestamp: Date.now(),
        };
        
        this.leaderboard.push(newEntry);
        
        // Keep only top 100 entries
        this.leaderboard = this.leaderboard
          .sort((a, b) => b.score - a.score)
          .slice(0, 100);
        
        this.logger.info(`Leaderboard updated: User ${userId} scored ${score}`);
      }
    } catch (error) {
      this.logger.error('Failed to update leaderboard:', error);
    }
  }

  /**
   * Submit viral share for bonus
   */
  public async submitViralShare(userId: number, shareType: string): Promise<number> {
    try {
      const stats = await this.userService.getUserStats(userId);
      
      // Calculate viral bonus (1% of total bet)
      const viralBonus = stats.totalBet * 0.01;
      
      // Update user stats
      await this.userService.updateUserStats(userId, {
        viralShares: 1,
      });

      // Send bonus payment
      if (viralBonus > 0) {
        await this.stellarService.sendPayment(
          userId,
          await this.stellarService.getDepositAddress(userId),
          viralBonus,
          `FlapCoin Viral Share Bonus - ${shareType}`
        );
      }

      this.logger.info(`Viral share bonus: User ${userId}, Type: ${shareType}, Bonus: ${viralBonus.toFixed(2)} XLM`);
      
      return viralBonus;
    } catch (error) {
      this.logger.error('Failed to process viral share:', error);
      throw error;
    }
  }

  /**
   * Get game by ID
   */
  public getGame(gameId: string): GameResult | undefined {
    return this.games.get(gameId);
  }

  /**
   * Get user's game history
   */
  public async getUserGameHistory(userId: number, limit: number = 10): Promise<GameResult[]> {
    const userGames = Array.from(this.games.values())
      .filter(game => game.userId === userId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
    
    return userGames;
  }

  /**
   * Generate unique game ID
   */
  private generateGameId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `game_${timestamp}_${random}`;
  }

  /**
   * Get game statistics
   */
  public async getGameStats(): Promise<{
    totalGames: number;
    totalVolume: number;
    totalWinnings: number;
    averageScore: number;
    topScore: number;
  }> {
    const games = Array.from(this.games.values());
    
    const totalGames = games.length;
    const totalVolume = games.reduce((sum, game) => sum + game.betAmount, 0);
    const totalWinnings = games.reduce((sum, game) => sum + game.winnings, 0);
    const averageScore = games.length > 0 ? games.reduce((sum, game) => sum + game.score, 0) / games.length : 0;
    const topScore = games.length > 0 ? Math.max(...games.map(game => game.score)) : 0;
    
    return {
      totalGames,
      totalVolume,
      totalWinnings,
      averageScore,
      topScore,
    };
  }

  /**
   * Clean up old games
   */
  public cleanupOldGames(): void {
    const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
    
    for (const [gameId, game] of this.games.entries()) {
      if (game.timestamp < oneDayAgo) {
        this.games.delete(gameId);
      }
    }
    
    this.logger.info(`Cleaned up old games. Remaining: ${this.games.size}`);
  }
}
