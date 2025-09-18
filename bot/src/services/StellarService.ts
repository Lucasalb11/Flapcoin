import { StellarSDK } from 'stellar-sdk';
import { Logger } from '../utils/Logger';
import { config } from '../config/environment';

export interface StellarAccount {
  publicKey: string;
  secretKey: string;
  balance: number;
}

export interface Transaction {
  hash: string;
  amount: number;
  from: string;
  to: string;
  timestamp: number;
  type: 'deposit' | 'withdrawal' | 'game_win' | 'bonus';
}

export class StellarService {
  private server: any;
  private logger: Logger;
  private accounts: Map<number, StellarAccount> = new Map();

  constructor() {
    this.server = new StellarSDK.Server(config.stellar.horizonUrl);
    this.logger = new Logger('StellarService');
  }

  /**
   * Get or create Stellar account for user
   */
  public async getAccount(userId: number): Promise<StellarAccount> {
    if (this.accounts.has(userId)) {
      return this.accounts.get(userId)!;
    }

    try {
      // Generate new keypair
      const keypair = StellarSDK.Keypair.random();
      const account: StellarAccount = {
        publicKey: keypair.publicKey(),
        secretKey: keypair.secret(),
        balance: 0,
      };

      // Fund account with friendbot (testnet only)
      if (config.stellar.network === 'testnet') {
        await this.fundAccount(account.publicKey);
      }

      this.accounts.set(userId, account);
      this.logger.info(`Created account for user ${userId}: ${account.publicKey}`);
      
      return account;
    } catch (error) {
      this.logger.error('Failed to create account:', error);
      throw error;
    }
  }

  /**
   * Get user balance
   */
  public async getBalance(userId: number): Promise<number> {
    try {
      const account = await this.getAccount(userId);
      const accountInfo = await this.server.loadAccount(account.publicKey);
      
      const xlmAsset = accountInfo.balances.find((balance: any) => 
        balance.asset_type === 'native'
      );
      
      const balance = xlmAsset ? parseFloat(xlmAsset.balance) : 0;
      
      // Update cached balance
      account.balance = balance;
      this.accounts.set(userId, account);
      
      return balance;
    } catch (error) {
      this.logger.error('Failed to get balance:', error);
      return 0;
    }
  }

  /**
   * Get deposit address for user
   */
  public async getDepositAddress(userId: number): Promise<string> {
    const account = await this.getAccount(userId);
    return account.publicKey;
  }

  /**
   * Send XLM to another account
   */
  public async sendPayment(
    fromUserId: number, 
    toAddress: string, 
    amount: number, 
    memo?: string
  ): Promise<string> {
    try {
      const fromAccount = await this.getAccount(fromUserId);
      const fromKeypair = StellarSDK.Keypair.fromSecret(fromAccount.secretKey);
      
      // Load account
      const account = await this.server.loadAccount(fromAccount.publicKey);
      
      // Create transaction
      const transaction = new StellarSDK.TransactionBuilder(account, {
        fee: StellarSDK.BASE_FEE,
        networkPassphrase: config.stellar.networkPassphrase,
      })
        .addOperation(
          StellarSDK.Operation.payment({
            destination: toAddress,
            asset: StellarSDK.Asset.native(),
            amount: amount.toString(),
          })
        )
        .addMemo(memo ? StellarSDK.Memo.text(memo) : StellarSDK.Memo.none())
        .setTimeout(30)
        .build();

      // Sign transaction
      transaction.sign(fromKeypair);
      
      // Submit transaction
      const result = await this.server.submitTransaction(transaction);
      
      this.logger.info(`Payment sent: ${amount} XLM from ${fromAccount.publicKey} to ${toAddress}`);
      
      return result.hash;
    } catch (error) {
      this.logger.error('Failed to send payment:', error);
      throw error;
    }
  }

  /**
   * Withdraw XLM to external address
   */
  public async withdraw(userId: number, toAddress: string, amount: number): Promise<string> {
    try {
      // Validate address
      if (!StellarSDK.StrKey.isValidEd25519PublicKey(toAddress)) {
        throw new Error('Invalid Stellar address');
      }

      // Check balance
      const balance = await this.getBalance(userId);
      if (balance < amount + 0.01) { // Include fee
        throw new Error('Insufficient balance');
      }

      // Send payment
      const txHash = await this.sendPayment(userId, toAddress, amount, 'FlapCoin Withdrawal');
      
      this.logger.info(`Withdrawal processed: ${amount} XLM from user ${userId} to ${toAddress}`);
      
      return txHash;
    } catch (error) {
      this.logger.error('Failed to process withdrawal:', error);
      throw error;
    }
  }

  /**
   * Fund account with friendbot (testnet only)
   */
  private async fundAccount(publicKey: string): Promise<void> {
    try {
      const response = await fetch(`https://friendbot.stellar.org?addr=${publicKey}`);
      if (!response.ok) {
        throw new Error('Failed to fund account with friendbot');
      }
      this.logger.info(`Account funded: ${publicKey}`);
    } catch (error) {
      this.logger.error('Failed to fund account:', error);
      throw error;
    }
  }

  /**
   * Get transaction history for user
   */
  public async getTransactionHistory(userId: number, limit: number = 10): Promise<Transaction[]> {
    try {
      const account = await this.getAccount(userId);
      const transactions = await this.server.transactions()
        .forAccount(account.publicKey)
        .order('desc')
        .limit(limit)
        .call();

      return transactions.records.map((tx: any) => ({
        hash: tx.hash,
        amount: parseFloat(tx.operations.records[0]?.amount || '0'),
        from: tx.source_account,
        to: tx.operations.records[0]?.to || '',
        timestamp: new Date(tx.created_at).getTime(),
        type: this.determineTransactionType(tx),
      }));
    } catch (error) {
      this.logger.error('Failed to get transaction history:', error);
      return [];
    }
  }

  /**
   * Determine transaction type based on memo
   */
  private determineTransactionType(tx: any): Transaction['type'] {
    const memo = tx.memo;
    if (!memo) return 'deposit';
    
    const memoText = memo.toString().toLowerCase();
    if (memoText.includes('game')) return 'game_win';
    if (memoText.includes('bonus')) return 'bonus';
    if (memoText.includes('withdrawal')) return 'withdrawal';
    
    return 'deposit';
  }

  /**
   * Check if address is valid
   */
  public isValidAddress(address: string): boolean {
    return StellarSDK.StrKey.isValidEd25519PublicKey(address);
  }

  /**
   * Get account info
   */
  public async getAccountInfo(address: string): Promise<any> {
    try {
      return await this.server.loadAccount(address);
    } catch (error) {
      this.logger.error('Failed to get account info:', error);
      return null;
    }
  }

  /**
   * Create payment operation for smart contract
   */
  public async createPaymentOperation(
    fromUserId: number,
    toAddress: string,
    amount: number,
    memo?: string
  ): Promise<any> {
    try {
      const fromAccount = await this.getAccount(fromUserId);
      
      return StellarSDK.Operation.payment({
        source: fromAccount.publicKey,
        destination: toAddress,
        asset: StellarSDK.Asset.native(),
        amount: amount.toString(),
      });
    } catch (error) {
      this.logger.error('Failed to create payment operation:', error);
      throw error;
    }
  }

  /**
   * Estimate transaction fee
   */
  public getTransactionFee(): number {
    return StellarSDK.BASE_FEE / 1000000; // Convert stroops to XLM
  }

  /**
   * Get network info
   */
  public async getNetworkInfo(): Promise<any> {
    try {
      return await this.server.root();
    } catch (error) {
      this.logger.error('Failed to get network info:', error);
      return null;
    }
  }
}
