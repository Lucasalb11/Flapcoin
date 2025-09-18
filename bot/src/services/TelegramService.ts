import { Telegraf, Context, Markup } from 'telegraf';
import { StellarService } from './StellarService';
import { GameService } from './GameService';
import { UserService } from './UserService';
import { Logger } from '../utils/Logger';
import { config } from '../config/environment';

export interface TelegramUser {
  id: number;
  username?: string;
  first_name: string;
  last_name?: string;
  is_bot: boolean;
  language_code?: string;
}

export interface GameSession {
  userId: number;
  gameId: string;
  betAmount: number;
  startTime: number;
  isActive: boolean;
  referralCode?: string;
}

export interface ViralShare {
  userId: number;
  shareType: 'telegram' | 'twitter' | 'discord';
  timestamp: number;
  reward: number;
}

export class TelegramService {
  private bot: Telegraf;
  private stellarService: StellarService;
  private gameService: GameService;
  private userService: UserService;
  private logger: Logger;
  private activeSessions: Map<number, GameSession> = new Map();
  private dailyBonuses: Map<number, number> = new Map();

  constructor() {
    this.bot = new Telegraf(config.telegram.botToken);
    this.stellarService = new StellarService();
    this.gameService = new GameService();
    this.userService = new UserService();
    this.logger = new Logger('TelegramService');
    
    this.setupBot();
  }

  private setupBot(): void {
    // Start command
    this.bot.start(this.handleStart.bind(this));
    
    // Play command
    this.bot.command('play', this.handlePlay.bind(this));
    
    // Stats command
    this.bot.command('stats', this.handleStats.bind(this));
    
    // Leaderboard command
    this.bot.command('leaderboard', this.handleLeaderboard.bind(this));
    
    // Daily bonus command
    this.bot.command('bonus', this.handleDailyBonus.bind(this));
    
    // Referral command
    this.bot.command('referral', this.handleReferral.bind(this));
    
    // Share command
    this.bot.command('share', this.handleShare.bind(this));
    
    // Help command
    this.bot.command('help', this.handleHelp.bind(this));
    
    // Balance command
    this.bot.command('balance', this.handleBalance.bind(this));
    
    // Withdraw command
    this.bot.command('withdraw', this.handleWithdraw.bind(this));
    
    // Deposit command
    this.bot.command('deposit', this.handleDeposit.bind(this));
    
    // Callback query handlers
    this.bot.action(/^bet_(\d+(?:\.\d+)?)$/, this.handleBetSelection.bind(this));
    this.bot.action(/^referral_(.+)$/, this.handleReferralAction.bind(this));
    this.bot.action(/^share_(.+)$/, this.handleShareAction.bind(this));
    
    // Error handling
    this.bot.catch((err: any, ctx: Context) => {
      this.logger.error('Bot error:', err);
      ctx.reply('❌ Oops! Something went wrong. Please try again.');
    });
  }

  private async handleStart(ctx: Context): Promise<void> {
    const user = ctx.from!;
    const telegramUser: TelegramUser = {
      id: user.id,
      username: user.username,
      first_name: user.first_name,
      last_name: user.last_name,
      is_bot: user.is_bot,
      language_code: user.language_code,
    };

    try {
      // Register or update user
      await this.userService.registerTelegramUser(telegramUser);
      
      const welcomeMessage = `
🎮 <b>Welcome to FlapCoin!</b> 🚀

The most viral Web3 gaming experience on Telegram!

<b>🎯 How to Play:</b>
• Tap to make your bird flap
• Pass through pipes to increase multiplier
• Earn XLM rewards based on your score
• Share for viral bonuses!

<b>💰 Features:</b>
• Daily bonuses with streak multipliers
• Referral rewards (0.5% per referral)
• Viral sharing bonuses (1% per share)
• Leaderboards and achievements
• Secure Stellar blockchain integration

<b>🚀 Get Started:</b>
Use /play to start your first game!
Use /bonus to claim your daily reward!
Use /referral to get your referral code!

<b>💎 Earn More:</b>
• Play daily for streak bonuses
• Invite friends for referral rewards
• Share your achievements for viral bonuses
• Climb the leaderboards!

Ready to become a FlapCoin legend? 🏆
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Now', 'play_now')],
        [Markup.button.callback('💰 Claim Daily Bonus', 'daily_bonus')],
        [Markup.button.callback('📊 View Stats', 'view_stats')],
        [Markup.button.callback('🏆 Leaderboard', 'view_leaderboard')],
        [Markup.button.callback('🔗 Get Referral Code', 'get_referral')],
        [Markup.button.callback('❓ Help', 'help')],
      ]);

      await ctx.replyWithHTML(welcomeMessage, keyboard);
      
      this.logger.info(`New user started: ${user.id} (@${user.username || 'no_username'})`);
    } catch (error) {
      this.logger.error('Error in start command:', error);
      await ctx.reply('❌ Failed to initialize. Please try again.');
    }
  }

  private async handlePlay(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      // Check if user has active session
      if (this.activeSessions.has(userId)) {
        await ctx.reply('🎮 You already have an active game! Complete it first.');
        return;
      }

      // Get user balance
      const balance = await this.stellarService.getBalance(userId);
      
      if (balance < 0.1) {
        const depositMessage = `
💰 <b>Insufficient Balance</b>

You need at least 0.1 XLM to play.

<b>💳 Deposit Options:</b>
• Use /deposit to get your deposit address
• Send XLM to your address
• Minimum deposit: 0.1 XLM

<b>🎁 Or claim your daily bonus:</b>
Use /bonus to get free XLM!
        `;
        
        const keyboard = Markup.inlineKeyboard([
          [Markup.button.callback('💳 Deposit XLM', 'deposit')],
          [Markup.button.callback('🎁 Claim Daily Bonus', 'daily_bonus')],
        ]);
        
        await ctx.replyWithHTML(depositMessage, keyboard);
        return;
      }

      // Show bet selection
      const betMessage = `
🎮 <b>Choose Your Bet</b>

Select how much XLM you want to bet:

<b>💰 Your Balance:</b> ${balance.toFixed(2)} XLM

<b>🎯 Multiplier System:</b>
• Pass 3-5 pipes: 0.5x (lose 50%)
• Pass 6-10 pipes: 0.8x (lose 20%)
• Pass 11-15 pipes: 1.0x (break even)
• Pass 16-20 pipes: 1.2x
• Pass 21-25 pipes: 1.5x
• Pass 26-30 pipes: 2.0x
• Pass 31-35 pipes: 3.0x
• Pass 36-40 pipes: 4.0x
• Pass 41-45 pipes: 5.0x
• Pass 46+ pipes: 10.0x MAX!

<b>🚀 Viral Bonuses:</b>
• Daily streak bonus: +0.1% per day
• Referral bonus: +0.1% per referral
• Share bonus: +0.1% per share
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('0.1 XLM', 'bet_0.1'), Markup.button.callback('0.5 XLM', 'bet_0.5')],
        [Markup.button.callback('1.0 XLM', 'bet_1.0'), Markup.button.callback('2.5 XLM', 'bet_2.5')],
        [Markup.button.callback('5.0 XLM', 'bet_5.0'), Markup.button.callback('10.0 XLM', 'bet_10.0')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(betMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in play command:', error);
      await ctx.reply('❌ Failed to start game. Please try again.');
    }
  }

  private async handleBetSelection(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    const betAmount = parseFloat(ctx.match![1]);
    
    try {
      // Check balance
      const balance = await this.stellarService.getBalance(userId);
      
      if (balance < betAmount) {
        await ctx.answerCbQuery('❌ Insufficient balance!');
        return;
      }

      // Create game session
      const gameId = await this.gameService.createGame(userId, betAmount);
      
      const session: GameSession = {
        userId,
        gameId,
        betAmount,
        startTime: Date.now(),
        isActive: true,
      };

      this.activeSessions.set(userId, session);

      // Send game link
      const gameMessage = `
🎮 <b>Game Started!</b>

<b>💰 Bet Amount:</b> ${betAmount} XLM
<b>🎯 Game ID:</b> ${gameId}

<b>🚀 Play Now:</b>
Click the button below to open the game!

<b>📱 Game Controls:</b>
• Tap anywhere to flap
• Pass through pipes to increase multiplier
• Avoid hitting pipes or ground
• Higher scores = bigger rewards!

<b>💡 Pro Tips:</b>
• Practice timing your flaps
• Watch for pipe patterns
• Use daily bonuses for free plays
• Share achievements for viral bonuses!

Good luck! 🍀
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.url('🎮 Play FlapCoin', `${config.webApp.url}/game/${gameId}`)],
        [Markup.button.callback('📊 View Stats', 'view_stats')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(gameMessage, keyboard);
      await ctx.answerCbQuery('🎮 Game started! Good luck!');
      
      this.logger.info(`Game started: User ${userId}, Bet ${betAmount} XLM, Game ${gameId}`);
    } catch (error) {
      this.logger.error('Error in bet selection:', error);
      await ctx.answerCbQuery('❌ Failed to start game!');
    }
  }

  private async handleStats(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const stats = await this.userService.getUserStats(userId);
      const balance = await this.stellarService.getBalance(userId);
      
      const statsMessage = `
📊 <b>Your FlapCoin Stats</b>

<b>🎮 Games Played:</b> ${stats.totalGames}
<b>🏆 Highest Score:</b> ${stats.highestScore} pipes
<b>💰 Total Bet:</b> ${stats.totalBet.toFixed(2)} XLM
<b>💎 Total Won:</b> ${stats.totalWon.toFixed(2)} XLM
<b>📈 Current Balance:</b> ${balance.toFixed(2)} XLM

<b>🔥 Streak Info:</b>
<b>Current Streak:</b> ${stats.currentStreak} days
<b>Longest Streak:</b> ${stats.longestStreak} days

<b>🚀 Viral Stats:</b>
<b>Referrals:</b> ${stats.referralsCount}
<b>Shares:</b> ${stats.viralShares}

<b>📅 Last Game:</b> ${stats.lastGameTime ? new Date(stats.lastGameTime).toLocaleDateString() : 'Never'}

<b>💡 Next Goals:</b>
• Beat your high score: ${stats.highestScore + 1} pipes
• Extend your streak: ${stats.currentStreak + 1} days
• Invite more friends for referral bonuses!
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Again', 'play_now')],
        [Markup.button.callback('🏆 Leaderboard', 'view_leaderboard')],
        [Markup.button.callback('🔗 Referral Code', 'get_referral')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(statsMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in stats command:', error);
      await ctx.reply('❌ Failed to load stats. Please try again.');
    }
  }

  private async handleLeaderboard(ctx: Context): Promise<void> {
    try {
      const leaderboard = await this.gameService.getLeaderboard();
      
      let leaderboardMessage = '🏆 <b>FlapCoin Leaderboard</b>\n\n';
      
      leaderboard.slice(0, 10).forEach((entry, index) => {
        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;
        const username = entry.username ? `@${entry.username}` : 'Anonymous';
        leaderboardMessage += `${medal} ${username}: ${entry.score} pipes\n`;
      });
      
      leaderboardMessage += '\n<b>🎯 Want to be on top?</b>\nPlay more games and beat the high scores!';
      
      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Now', 'play_now')],
        [Markup.button.callback('📊 My Stats', 'view_stats')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(leaderboardMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in leaderboard command:', error);
      await ctx.reply('❌ Failed to load leaderboard. Please try again.');
    }
  }

  private async handleDailyBonus(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const today = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
      
      if (this.dailyBonuses.has(userId) && this.dailyBonuses.get(userId) === today) {
        await ctx.reply('🎁 You already claimed your daily bonus today! Come back tomorrow.');
        return;
      }

      const bonus = await this.gameService.claimDailyBonus(userId);
      
      this.dailyBonuses.set(userId, today);
      
      const bonusMessage = `
🎁 <b>Daily Bonus Claimed!</b>

<b>💰 Base Bonus:</b> ${(bonus.amount / 1000000).toFixed(2)} XLM
<b>🔥 Streak Bonus:</b> ${(bonus.streakBonus / 1000000).toFixed(2)} XLM
<b>👥 Referral Bonus:</b> ${(bonus.referralBonus / 1000000).toFixed(2)} XLM
<b>🚀 Viral Bonus:</b> ${(bonus.viralBonus / 1000000).toFixed(2)} XLM

<b>💎 Total Bonus:</b> ${(bonus.total / 1000000).toFixed(2)} XLM

<b>🎯 Come back tomorrow for more!</b>
Play daily to increase your streak bonus!
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Now', 'play_now')],
        [Markup.button.callback('📊 View Stats', 'view_stats')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(bonusMessage, keyboard);
      
      this.logger.info(`Daily bonus claimed: User ${userId}, Amount ${(bonus.total / 1000000).toFixed(2)} XLM`);
    } catch (error) {
      this.logger.error('Error in daily bonus command:', error);
      await ctx.reply('❌ Failed to claim bonus. Please try again.');
    }
  }

  private async handleReferral(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const referralCode = await this.userService.getReferralCode(userId);
      const stats = await this.userService.getUserStats(userId);
      
      const referralMessage = `
🔗 <b>Your Referral Code</b>

<b>📋 Code:</b> <code>${referralCode}</code>

<b>👥 Referrals:</b> ${stats.referralsCount}
<b>💰 Referral Rewards:</b> ${(stats.referralRewards / 1000000).toFixed(2)} XLM

<b>🎯 How it works:</b>
• Share your referral code with friends
• When they join and play, you get 0.5% of their bets
• They get a welcome bonus too!

<b>📱 Share Options:</b>
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('📱 Share on Telegram', `share_telegram_${referralCode}`)],
        [Markup.button.callback('🐦 Share on Twitter', `share_twitter_${referralCode}`)],
        [Markup.button.callback('💬 Share on Discord', `share_discord_${referralCode}`)],
        [Markup.button.callback('📋 Copy Code', `copy_code_${referralCode}`)],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(referralMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in referral command:', error);
      await ctx.reply('❌ Failed to get referral code. Please try again.');
    }
  }

  private async handleShare(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const stats = await this.userService.getUserStats(userId);
      
      const shareMessage = `
🚀 <b>Share FlapCoin & Earn Bonuses!</b>

<b>📊 Your Stats:</b>
• Games Played: ${stats.totalGames}
• Highest Score: ${stats.highestScore} pipes
• Total Won: ${(stats.totalWon / 1000000).toFixed(2)} XLM

<b>💰 Viral Rewards:</b>
• Share on Telegram: +0.1% bonus
• Share on Twitter: +0.1% bonus
• Share on Discord: +0.1% bonus
• Maximum: 2% total bonus

<b>🎯 Share your achievements and earn more!</b>
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('📱 Share on Telegram', 'share_telegram')],
        [Markup.button.callback('🐦 Share on Twitter', 'share_twitter')],
        [Markup.button.callback('💬 Share on Discord', 'share_discord')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(shareMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in share command:', error);
      await ctx.reply('❌ Failed to load share options. Please try again.');
    }
  }

  private async handleHelp(ctx: Context): Promise<void> {
    const helpMessage = `
❓ <b>FlapCoin Help</b>

<b>🎮 Commands:</b>
/start - Welcome message and main menu
/play - Start a new game
/stats - View your statistics
/leaderboard - See top players
/bonus - Claim daily bonus
/referral - Get your referral code
/share - Share and earn bonuses
/balance - Check your XLM balance
/deposit - Get deposit address
/withdraw - Withdraw XLM
/help - Show this help message

<b>🎯 How to Play:</b>
1. Choose your bet amount
2. Tap to make your bird flap
3. Pass through pipes to increase multiplier
4. Avoid hitting pipes or ground
5. Earn XLM based on your score!

<b>💰 Earning XLM:</b>
• Higher scores = bigger multipliers
• Daily bonuses with streak multipliers
• Referral rewards (0.5% per referral)
• Viral sharing bonuses (1% per share)

<b>🚀 Pro Tips:</b>
• Play daily for streak bonuses
• Invite friends for referral rewards
• Share achievements for viral bonuses
• Practice timing your flaps
• Watch for pipe patterns

<b>🔒 Security:</b>
• All transactions on Stellar blockchain
• Secure smart contracts
• No private keys stored
• Transparent and verifiable

Need more help? Contact @flapcoin_support
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Now', 'play_now')],
        [Markup.button.callback('💰 Claim Daily Bonus', 'daily_bonus')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(helpMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in help command:', error);
      await ctx.reply('❌ Failed to load help. Please try again.');
    }
  }

  private async handleBalance(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const balance = await this.stellarService.getBalance(userId);
      
      const balanceMessage = `
💰 <b>Your XLM Balance</b>

<b>💎 Available:</b> ${balance.toFixed(2)} XLM

<b>💳 Deposit Options:</b>
• Use /deposit to get your address
• Send XLM to your address
• Minimum deposit: 0.1 XLM

<b>🎁 Free XLM:</b>
• Use /bonus for daily rewards
• Invite friends for referral bonuses
• Share achievements for viral bonuses
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('💳 Deposit XLM', 'deposit')],
        [Markup.button.callback('🎁 Claim Daily Bonus', 'daily_bonus')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(balanceMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in balance command:', error);
      await ctx.reply('❌ Failed to load balance. Please try again.');
    }
  }

  private async handleDeposit(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const address = await this.stellarService.getDepositAddress(userId);
      
      const depositMessage = `
💳 <b>Deposit XLM</b>

<b>📍 Your Address:</b>
<code>${address}</code>

<b>📋 Instructions:</b>
1. Copy the address above
2. Send XLM to this address
3. Wait for confirmation (usually 1-2 minutes)
4. Your balance will update automatically

<b>⚠️ Important:</b>
• Only send XLM to this address
• Minimum deposit: 0.1 XLM
• Network: Stellar (XLM)
• Do not send other cryptocurrencies

<b>🎁 Need free XLM to start?</b>
Use /bonus to claim your daily reward!
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('📋 Copy Address', `copy_address_${address}`)],
        [Markup.button.callback('🎁 Claim Daily Bonus', 'daily_bonus')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await ctx.replyWithHTML(depositMessage, keyboard);
    } catch (error) {
      this.logger.error('Error in deposit command:', error);
      await ctx.reply('❌ Failed to get deposit address. Please try again.');
    }
  }

  private async handleWithdraw(ctx: Context): Promise<void> {
    const userId = ctx.from!.id;
    
    try {
      const balance = await this.stellarService.getBalance(userId);
      
      if (balance < 0.1) {
        await ctx.reply('💰 Minimum withdrawal amount is 0.1 XLM');
        return;
      }

      const withdrawMessage = `
💸 <b>Withdraw XLM</b>

<b>💰 Available Balance:</b> ${balance.toFixed(2)} XLM
<b>💸 Minimum Withdrawal:</b> 0.1 XLM

<b>📋 Instructions:</b>
1. Send your withdrawal address
2. Specify the amount to withdraw
3. Confirm the transaction
4. Wait for processing (usually 1-2 minutes)

<b>⚠️ Important:</b>
• Only withdraw to valid Stellar addresses
• Withdrawal fee: 0.01 XLM
• Processing time: 1-2 minutes
• Double-check the address before confirming

<b>📱 Send your withdrawal address to continue...</b>
      `;

      await ctx.replyWithHTML(withdrawMessage);
    } catch (error) {
      this.logger.error('Error in withdraw command:', error);
      await ctx.reply('❌ Failed to process withdrawal. Please try again.');
    }
  }

  // Callback query handlers
  private async handleReferralAction(ctx: Context): Promise<void> {
    const referralCode = ctx.match![1];
    await ctx.answerCbQuery(`Referral code: ${referralCode}`);
  }

  private async handleShareAction(ctx: Context): Promise<void> {
    const shareType = ctx.match![1];
    await ctx.answerCbQuery(`Sharing on ${shareType}...`);
  }

  // Public methods
  public async startBot(): Promise<void> {
    try {
      await this.bot.launch();
      this.logger.info('Telegram bot started successfully');
    } catch (error) {
      this.logger.error('Failed to start bot:', error);
      throw error;
    }
  }

  public async stopBot(): Promise<void> {
    try {
      await this.bot.stop();
      this.logger.info('Telegram bot stopped');
    } catch (error) {
      this.logger.error('Failed to stop bot:', error);
    }
  }

  public async sendGameResult(userId: number, gameId: string, score: number, multiplier: number, winnings: number): Promise<void> {
    try {
      const resultMessage = `
🎉 <b>Game Complete!</b>

<b>🎯 Score:</b> ${score} pipes
<b>🔥 Multiplier:</b> ${multiplier.toFixed(1)}x
<b>💰 Winnings:</b> ${winnings.toFixed(2)} XLM

${winnings > 0 ? '🎊 Congratulations! You won!' : '😔 Better luck next time!'}

<b>🚀 Want to play again?</b>
      `;

      const keyboard = Markup.inlineKeyboard([
        [Markup.button.callback('🎮 Play Again', 'play_now')],
        [Markup.button.callback('📊 View Stats', 'view_stats')],
        [Markup.button.callback('🏆 Leaderboard', 'view_leaderboard')],
        [Markup.button.callback('🏠 Back to Menu', 'main_menu')],
      ]);

      await this.bot.telegram.sendMessage(userId, resultMessage, { 
        parse_mode: 'HTML',
        reply_markup: keyboard.reply_markup 
      });

      // Remove active session
      this.activeSessions.delete(userId);
      
      this.logger.info(`Game result sent: User ${userId}, Score ${score}, Winnings ${winnings.toFixed(2)} XLM`);
    } catch (error) {
      this.logger.error('Failed to send game result:', error);
    }
  }

  public async sendViralReward(userId: number, reward: number, shareType: string): Promise<void> {
    try {
      const rewardMessage = `
🚀 <b>Viral Reward Earned!</b>

<b>📱 Platform:</b> ${shareType}
<b>💰 Reward:</b> ${(reward / 1000000).toFixed(2)} XLM

<b>🎯 Keep sharing to earn more!</b>
Each share gives you additional bonuses!
      `;

      await this.bot.telegram.sendMessage(userId, rewardMessage, { parse_mode: 'HTML' });
      
      this.logger.info(`Viral reward sent: User ${userId}, Platform ${shareType}, Reward ${(reward / 1000000).toFixed(2)} XLM`);
    } catch (error) {
      this.logger.error('Failed to send viral reward:', error);
    }
  }
}
