import { Logger } from '../utils/Logger';
import { TelegramUser } from './TelegramService';

export interface User {
  id: number;
  telegramUserId: number;
  username?: string;
  firstName: string;
  lastName?: string;
  languageCode?: string;
  isBot: boolean;
  createdAt: number;
  lastActiveAt: number;
}

export interface UserStats {
  userId: number;
  totalGames: number;
  highestScore: number;
  totalBet: number;
  totalWon: number;
  currentStreak: number;
  longestStreak: number;
  referralsCount: number;
  viralShares: number;
  referralRewards: number;
  lastGameTime: number;
  lastDailyBonusClaim: number;
  referralCode: string;
}

export interface ReferralCode {
  code: string;
  userId: number;
  createdAt: number;
  uses: number;
}

export class UserService {
  private logger: Logger;
  private users: Map<number, User> = new Map();
  private userStats: Map<number, UserStats> = new Map();
  private referralCodes: Map<string, ReferralCode> = new Map();
  private userReferralCodes: Map<number, string> = new Map();

  constructor() {
    this.logger = new Logger('UserService');
  }

  /**
   * Register or update Telegram user
   */
  public async registerTelegramUser(telegramUser: TelegramUser): Promise<User> {
    try {
      const existingUser = this.users.get(telegramUser.id);
      
      if (existingUser) {
        // Update existing user
        existingUser.username = telegramUser.username;
        existingUser.firstName = telegramUser.first_name;
        existingUser.lastName = telegramUser.last_name;
        existingUser.languageCode = telegramUser.language_code;
        existingUser.lastActiveAt = Date.now();
        
        this.users.set(telegramUser.id, existingUser);
        this.logger.info(`Updated user: ${telegramUser.id}`);
        
        return existingUser;
      } else {
        // Create new user
        const user: User = {
          id: telegramUser.id,
          telegramUserId: telegramUser.id,
          username: telegramUser.username,
          firstName: telegramUser.first_name,
          lastName: telegramUser.last_name,
          languageCode: telegramUser.language_code,
          isBot: telegramUser.is_bot,
          createdAt: Date.now(),
          lastActiveAt: Date.now(),
        };
        
        this.users.set(telegramUser.id, user);
        
        // Initialize user stats
        await this.initializeUserStats(telegramUser.id);
        
        this.logger.info(`Registered new user: ${telegramUser.id} (@${telegramUser.username || 'no_username'})`);
        
        return user;
      }
    } catch (error) {
      this.logger.error('Failed to register Telegram user:', error);
      throw error;
    }
  }

  /**
   * Initialize user stats
   */
  private async initializeUserStats(userId: number): Promise<void> {
    const referralCode = this.generateReferralCode(userId);
    
    const stats: UserStats = {
      userId,
      totalGames: 0,
      highestScore: 0,
      totalBet: 0,
      totalWon: 0,
      currentStreak: 0,
      longestStreak: 0,
      referralsCount: 0,
      viralShares: 0,
      referralRewards: 0,
      lastGameTime: 0,
      lastDailyBonusClaim: 0,
      referralCode,
    };
    
    this.userStats.set(userId, stats);
    this.userReferralCodes.set(userId, referralCode);
    
    // Create referral code entry
    const referralCodeEntry: ReferralCode = {
      code: referralCode,
      userId,
      createdAt: Date.now(),
      uses: 0,
    };
    
    this.referralCodes.set(referralCode, referralCodeEntry);
  }

  /**
   * Get user by ID
   */
  public async getUser(userId: number): Promise<User | undefined> {
    return this.users.get(userId);
  }

  /**
   * Get user stats
   */
  public async getUserStats(userId: number): Promise<UserStats> {
    const stats = this.userStats.get(userId);
    if (!stats) {
      await this.initializeUserStats(userId);
      return this.userStats.get(userId)!;
    }
    return stats;
  }

  /**
   * Update user stats
   */
  public async updateUserStats(userId: number, updates: Partial<UserStats>): Promise<void> {
    try {
      const stats = await this.getUserStats(userId);
      
      // Update stats
      Object.assign(stats, updates);
      
      // Update streak if last game was recent
      const now = Date.now();
      const lastGameTime = stats.lastGameTime;
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      
      if (lastGameTime > oneDayAgo) {
        // Check if this is a new day
        const lastGameDay = Math.floor(lastGameTime / (1000 * 60 * 60 * 24));
        const currentDay = Math.floor(now / (1000 * 60 * 60 * 24));
        
        if (currentDay > lastGameDay) {
          stats.currentStreak += 1;
          if (stats.currentStreak > stats.longestStreak) {
            stats.longestStreak = stats.currentStreak;
          }
        }
      } else {
        // Reset streak if no game in the last day
        stats.currentStreak = 0;
      }
      
      this.userStats.set(userId, stats);
      
      this.logger.info(`Updated stats for user ${userId}`);
    } catch (error) {
      this.logger.error('Failed to update user stats:', error);
      throw error;
    }
  }

  /**
   * Get referral code for user
   */
  public async getReferralCode(userId: number): Promise<string> {
    const code = this.userReferralCodes.get(userId);
    if (!code) {
      const newCode = this.generateReferralCode(userId);
      this.userReferralCodes.set(userId, newCode);
      return newCode;
    }
    return code;
  }

  /**
   * Use referral code
   */
  public async useReferralCode(code: string, newUserId: number): Promise<boolean> {
    try {
      const referralCode = this.referralCodes.get(code);
      if (!referralCode) {
        return false;
      }
      
      // Check if user is trying to use their own code
      if (referralCode.userId === newUserId) {
        return false;
      }
      
      // Increment uses
      referralCode.uses += 1;
      this.referralCodes.set(code, referralCode);
      
      // Update referrer stats
      const referrerStats = await this.getUserStats(referralCode.userId);
      referrerStats.referralsCount += 1;
      this.userStats.set(referrerStats.userId, referrerStats);
      
      this.logger.info(`Referral code used: ${code} by user ${newUserId}, referrer: ${referralCode.userId}`);
      
      return true;
    } catch (error) {
      this.logger.error('Failed to use referral code:', error);
      return false;
    }
  }

  /**
   * Get referrer by code
   */
  public async getReferrerByCode(code: string): Promise<number | null> {
    const referralCode = this.referralCodes.get(code);
    return referralCode ? referralCode.userId : null;
  }

  /**
   * Generate unique referral code
   */
  private generateReferralCode(userId: number): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 6);
    return `FC${timestamp}${random}`.toUpperCase();
  }

  /**
   * Get user by referral code
   */
  public async getUserByReferralCode(code: string): Promise<User | null> {
    const referralCode = this.referralCodes.get(code);
    if (!referralCode) {
      return null;
    }
    
    return this.getUser(referralCode.userId);
  }

  /**
   * Get referral statistics
   */
  public async getReferralStats(userId: number): Promise<{
    code: string;
    uses: number;
    rewards: number;
  }> {
    const stats = await this.getUserStats(userId);
    const referralCode = this.referralCodes.get(stats.referralCode);
    
    return {
      code: stats.referralCode,
      uses: referralCode?.uses || 0,
      rewards: stats.referralRewards,
    };
  }

  /**
   * Get all users
   */
  public async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  /**
   * Get user count
   */
  public async getUserCount(): Promise<number> {
    return this.users.size;
  }

  /**
   * Get top referrers
   */
  public async getTopReferrers(limit: number = 10): Promise<{
    userId: number;
    username?: string;
    referralsCount: number;
    rewards: number;
  }[]> {
    const allStats = Array.from(this.userStats.values())
      .filter(stats => stats.referralsCount > 0)
      .sort((a, b) => b.referralsCount - a.referralsCount)
      .slice(0, limit);
    
    const topReferrers = [];
    for (const stats of allStats) {
      const user = await this.getUser(stats.userId);
      topReferrers.push({
        userId: stats.userId,
        username: user?.username,
        referralsCount: stats.referralsCount,
        rewards: stats.referralRewards,
      });
    }
    
    return topReferrers;
  }

  /**
   * Get user activity stats
   */
  public async getUserActivityStats(): Promise<{
    totalUsers: number;
    activeToday: number;
    activeThisWeek: number;
    activeThisMonth: number;
  }> {
    const now = Date.now();
    const oneDayAgo = now - (24 * 60 * 60 * 1000);
    const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = now - (30 * 24 * 60 * 60 * 1000);
    
    const allUsers = Array.from(this.users.values());
    
    const activeToday = allUsers.filter(user => user.lastActiveAt > oneDayAgo).length;
    const activeThisWeek = allUsers.filter(user => user.lastActiveAt > oneWeekAgo).length;
    const activeThisMonth = allUsers.filter(user => user.lastActiveAt > oneMonthAgo).length;
    
    return {
      totalUsers: allUsers.length,
      activeToday,
      activeThisWeek,
      activeThisMonth,
    };
  }

  /**
   * Clean up old data
   */
  public cleanupOldData(): void {
    const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    
    // Remove old referral codes that haven't been used
    for (const [code, referralCode] of this.referralCodes.entries()) {
      if (referralCode.createdAt < oneMonthAgo && referralCode.uses === 0) {
        this.referralCodes.delete(code);
      }
    }
    
    this.logger.info(`Cleaned up old data. Users: ${this.users.size}, Referral codes: ${this.referralCodes.size}`);
  }

  /**
   * Export user data
   */
  public async exportUserData(userId: number): Promise<{
    user: User;
    stats: UserStats;
    referralStats: any;
  } | null> {
    try {
      const user = await this.getUser(userId);
      if (!user) {
        return null;
      }
      
      const stats = await this.getUserStats(userId);
      const referralStats = await this.getReferralStats(userId);
      
      return {
        user,
        stats,
        referralStats,
      };
    } catch (error) {
      this.logger.error('Failed to export user data:', error);
      return null;
    }
  }
}
