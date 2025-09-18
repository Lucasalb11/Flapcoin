import { TelegramService } from './services/TelegramService';
import { GameService } from './services/GameService';
import { UserService } from './services/UserService';
import { StellarService } from './services/StellarService';
import { Logger } from './utils/Logger';
import { config } from './config/environment';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

export class FlapCoinBot {
  private telegramService: TelegramService;
  private gameService: GameService;
  private userService: UserService;
  private stellarService: StellarService;
  private logger: Logger;
  private app: express.Application;
  private server: any;

  constructor() {
    this.logger = new Logger('FlapCoinBot');
    this.telegramService = new TelegramService();
    this.gameService = new GameService();
    this.userService = new UserService();
    this.stellarService = new StellarService();
    this.app = express();
    
    this.setupExpress();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupExpress(): void {
    // Security middleware
    this.app.use(helmet());
    
    // CORS configuration
    this.app.use(cors({
      origin: config.webApp.url,
      credentials: true,
    }));
    
    // Compression middleware
    this.app.use(compression());
    
    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.security.rateLimitWindow,
      max: config.security.rateLimitMax,
      message: 'Too many requests from this IP, please try again later.',
    });
    this.app.use(limiter);
    
    // Logging middleware
    this.app.use(morgan('combined'));
    
    // Body parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    
    this.logger.info('Express middleware configured');
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0',
        environment: config.env,
      });
    });

    // API routes
    this.app.use('/api/v1', this.createApiRoutes());
    
    // Webhook endpoint for Telegram
    this.app.post('/webhook/telegram', this.handleTelegramWebhook.bind(this));
    
    // Game result submission endpoint
    this.app.post('/api/v1/game/submit', this.handleGameSubmission.bind(this));
    
    // User stats endpoint
    this.app.get('/api/v1/user/:userId/stats', this.handleUserStats.bind(this));
    
    // Leaderboard endpoint
    this.app.get('/api/v1/leaderboard', this.handleLeaderboard.bind(this));
    
    // Daily bonus endpoint
    this.app.post('/api/v1/user/:userId/bonus', this.handleDailyBonus.bind(this));
    
    // Referral endpoint
    this.app.get('/api/v1/user/:userId/referral', this.handleReferral.bind(this));
    
    // Viral share endpoint
    this.app.post('/api/v1/user/:userId/share', this.handleViralShare.bind(this));
    
    this.logger.info('API routes configured');
  }

  private createApiRoutes(): express.Router {
    const router = express.Router();
    
    // Game routes
    router.post('/game/create', this.handleCreateGame.bind(this));
    router.get('/game/:gameId', this.handleGetGame.bind(this));
    
    // User routes
    router.get('/user/:userId', this.handleGetUser.bind(this));
    router.post('/user/:userId/update', this.handleUpdateUser.bind(this));
    
    // Stellar routes
    router.get('/stellar/balance/:userId', this.handleGetBalance.bind(this));
    router.post('/stellar/deposit/:userId', this.handleDeposit.bind(this));
    router.post('/stellar/withdraw/:userId', this.handleWithdraw.bind(this));
    
    return router;
  }

  private async handleTelegramWebhook(req: express.Request, res: express.Response): Promise<void> {
    try {
      // Verify webhook secret if configured
      if (config.telegram.webhookSecret) {
        const signature = req.headers['x-telegram-bot-api-secret-token'];
        if (signature !== config.telegram.webhookSecret) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
      }
      
      // Process webhook data
      const update = req.body;
      this.logger.debug('Received Telegram webhook', update);
      
      // Handle the update (this would be processed by the TelegramService)
      // For now, just acknowledge receipt
      res.json({ status: 'ok' });
    } catch (error) {
      this.logger.error('Error handling Telegram webhook:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  private async handleGameSubmission(req: express.Request, res: express.Response): Promise<void> {
    try {
      const { gameId, score, multiplier } = req.body;
      
      if (!gameId || typeof score !== 'number' || typeof multiplier !== 'number') {
        res.status(400).json({ error: 'Invalid game data' });
        return;
      }
      
      const result = await this.gameService.submitGameResult(gameId, score, multiplier);
      
      // Send result to Telegram user
      await this.telegramService.sendGameResult(
        result.userId,
        result.gameId,
        result.score,
        result.multiplier,
        result.winnings
      );
      
      res.json({
        success: true,
        result: {
          gameId: result.gameId,
          score: result.score,
          multiplier: result.multiplier,
          winnings: result.winnings,
        },
      });
    } catch (error) {
      this.logger.error('Error handling game submission:', error);
      res.status(500).json({ error: 'Failed to process game result' });
    }
  }

  private async handleUserStats(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const stats = await this.userService.getUserStats(userId);
      
      res.json({
        success: true,
        stats,
      });
    } catch (error) {
      this.logger.error('Error getting user stats:', error);
      res.status(500).json({ error: 'Failed to get user stats' });
    }
  }

  private async handleLeaderboard(req: express.Request, res: express.Response): Promise<void> {
    try {
      const leaderboard = await this.gameService.getLeaderboard();
      
      res.json({
        success: true,
        leaderboard,
      });
    } catch (error) {
      this.logger.error('Error getting leaderboard:', error);
      res.status(500).json({ error: 'Failed to get leaderboard' });
    }
  }

  private async handleDailyBonus(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const bonus = await this.gameService.claimDailyBonus(userId);
      
      res.json({
        success: true,
        bonus,
      });
    } catch (error) {
      this.logger.error('Error claiming daily bonus:', error);
      res.status(500).json({ error: 'Failed to claim daily bonus' });
    }
  }

  private async handleReferral(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const referralCode = await this.userService.getReferralCode(userId);
      const referralStats = await this.userService.getReferralStats(userId);
      
      res.json({
        success: true,
        referralCode,
        stats: referralStats,
      });
    } catch (error) {
      this.logger.error('Error getting referral info:', error);
      res.status(500).json({ error: 'Failed to get referral info' });
    }
  }

  private async handleViralShare(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const { shareType } = req.body;
      
      if (!shareType) {
        res.status(400).json({ error: 'Share type is required' });
        return;
      }
      
      const reward = await this.gameService.submitViralShare(userId, shareType);
      
      // Send reward notification to Telegram user
      await this.telegramService.sendViralReward(userId, reward, shareType);
      
      res.json({
        success: true,
        reward,
      });
    } catch (error) {
      this.logger.error('Error processing viral share:', error);
      res.status(500).json({ error: 'Failed to process viral share' });
    }
  }

  private async handleCreateGame(req: express.Request, res: express.Response): Promise<void> {
    try {
      const { userId, betAmount, referralCode } = req.body;
      
      if (!userId || !betAmount) {
        res.status(400).json({ error: 'User ID and bet amount are required' });
        return;
      }
      
      const gameId = await this.gameService.createGame(userId, betAmount, referralCode);
      
      res.json({
        success: true,
        gameId,
      });
    } catch (error) {
      this.logger.error('Error creating game:', error);
      res.status(500).json({ error: 'Failed to create game' });
    }
  }

  private async handleGetGame(req: express.Request, res: express.Response): Promise<void> {
    try {
      const { gameId } = req.params;
      const game = this.gameService.getGame(gameId);
      
      if (!game) {
        res.status(404).json({ error: 'Game not found' });
        return;
      }
      
      res.json({
        success: true,
        game,
      });
    } catch (error) {
      this.logger.error('Error getting game:', error);
      res.status(500).json({ error: 'Failed to get game' });
    }
  }

  private async handleGetUser(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const user = await this.userService.getUser(userId);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      
      res.json({
        success: true,
        user,
      });
    } catch (error) {
      this.logger.error('Error getting user:', error);
      res.status(500).json({ error: 'Failed to get user' });
    }
  }

  private async handleUpdateUser(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const updates = req.body;
      
      await this.userService.updateUserStats(userId, updates);
      
      res.json({
        success: true,
        message: 'User updated successfully',
      });
    } catch (error) {
      this.logger.error('Error updating user:', error);
      res.status(500).json({ error: 'Failed to update user' });
    }
  }

  private async handleGetBalance(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const balance = await this.stellarService.getBalance(userId);
      
      res.json({
        success: true,
        balance,
      });
    } catch (error) {
      this.logger.error('Error getting balance:', error);
      res.status(500).json({ error: 'Failed to get balance' });
    }
  }

  private async handleDeposit(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const address = await this.stellarService.getDepositAddress(userId);
      
      res.json({
        success: true,
        address,
      });
    } catch (error) {
      this.logger.error('Error getting deposit address:', error);
      res.status(500).json({ error: 'Failed to get deposit address' });
    }
  }

  private async handleWithdraw(req: express.Request, res: express.Response): Promise<void> {
    try {
      const userId = parseInt(req.params.userId);
      const { address, amount } = req.body;
      
      if (!address || !amount) {
        res.status(400).json({ error: 'Address and amount are required' });
        return;
      }
      
      const txHash = await this.stellarService.withdraw(userId, address, amount);
      
      res.json({
        success: true,
        txHash,
      });
    } catch (error) {
      this.logger.error('Error processing withdrawal:', error);
      res.status(500).json({ error: 'Failed to process withdrawal' });
    }
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not found',
        path: req.path,
        method: req.method,
      });
    });
    
    // Global error handler
    this.app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
      this.logger.error('Unhandled error:', error);
      
      res.status(500).json({
        error: 'Internal server error',
        message: config.isDevelopment ? error.message : 'Something went wrong',
      });
    });
  }

  public async start(): Promise<void> {
    try {
      // Start Telegram bot
      await this.telegramService.startBot();
      
      // Start Express server
      this.server = this.app.listen(config.webApp.port, () => {
        this.logger.info(`FlapCoin Bot started on port ${config.webApp.port}`);
        this.logger.info(`Environment: ${config.env}`);
        this.logger.info(`Web App URL: ${config.webApp.url}`);
      });
      
      // Setup cleanup tasks
      this.setupCleanupTasks();
      
      this.logger.info('FlapCoin Bot started successfully');
    } catch (error) {
      this.logger.error('Failed to start FlapCoin Bot:', error);
      throw error;
    }
  }

  public async stop(): Promise<void> {
    try {
      // Stop Telegram bot
      await this.telegramService.stopBot();
      
      // Stop Express server
      if (this.server) {
        this.server.close();
      }
      
      this.logger.info('FlapCoin Bot stopped');
    } catch (error) {
      this.logger.error('Error stopping FlapCoin Bot:', error);
    }
  }

  private setupCleanupTasks(): void {
    // Clean up old games every hour
    setInterval(() => {
      this.gameService.cleanupOldGames();
    }, 60 * 60 * 1000);
    
    // Clean up old user data every day
    setInterval(() => {
      this.userService.cleanupOldData();
    }, 24 * 60 * 60 * 1000);
  }

  // Graceful shutdown
  public setupGracefulShutdown(): void {
    const shutdown = async (signal: string) => {
      this.logger.info(`Received ${signal}, shutting down gracefully...`);
      
      try {
        await this.stop();
        process.exit(0);
      } catch (error) {
        this.logger.error('Error during shutdown:', error);
        process.exit(1);
      }
    };
    
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }
}

// Start the bot if this file is run directly
if (require.main === module) {
  const bot = new FlapCoinBot();
  
  // Setup graceful shutdown
  bot.setupGracefulShutdown();
  
  // Start the bot
  bot.start().catch((error) => {
    console.error('Failed to start bot:', error);
    process.exit(1);
  });
}
