export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: Date;
  context?: string;
  data?: any;
  error?: Error;
}

export class Logger {
  private context: string;
  private logLevel: LogLevel;

  constructor(context: string, logLevel: LogLevel = LogLevel.INFO) {
    this.context = context;
    this.logLevel = this.getLogLevelFromEnv();
  }

  private getLogLevelFromEnv(): LogLevel {
    const envLevel = process.env.LOG_LEVEL?.toLowerCase();
    switch (envLevel) {
      case 'error':
        return LogLevel.ERROR;
      case 'warn':
        return LogLevel.WARN;
      case 'info':
        return LogLevel.INFO;
      case 'debug':
        return LogLevel.DEBUG;
      default:
        return LogLevel.INFO;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.ERROR, LogLevel.WARN, LogLevel.INFO, LogLevel.DEBUG];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex <= currentLevelIndex;
  }

  private formatMessage(level: LogLevel, message: string, data?: any): string {
    const timestamp = new Date().toISOString();
    const contextStr = this.context ? `[${this.context}]` : '';
    const levelStr = level.toUpperCase().padEnd(5);
    
    let formattedMessage = `${timestamp} ${levelStr} ${contextStr} ${message}`;
    
    if (data) {
      formattedMessage += `\n${JSON.stringify(data, null, 2)}`;
    }
    
    return formattedMessage;
  }

  private log(level: LogLevel, message: string, data?: any, error?: Error): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const formattedMessage = this.formatMessage(level, message, data);
    
    // Console output
    switch (level) {
      case LogLevel.ERROR:
        console.error(formattedMessage);
        if (error) {
          console.error(error.stack);
        }
        break;
      case LogLevel.WARN:
        console.warn(formattedMessage);
        break;
      case LogLevel.INFO:
        console.info(formattedMessage);
        break;
      case LogLevel.DEBUG:
        console.debug(formattedMessage);
        break;
    }

    // In production, you might want to send logs to external services
    if (process.env.NODE_ENV === 'production') {
      this.sendToExternalService(level, message, data, error);
    }
  }

  private sendToExternalService(level: LogLevel, message: string, data?: any, error?: Error): void {
    // This is where you would integrate with external logging services
    // like Sentry, LogRocket, DataDog, etc.
    
    if (level === LogLevel.ERROR && error) {
      // Send error to Sentry or similar service
      // Sentry.captureException(error);
    }
  }

  public error(message: string, data?: any, error?: Error): void {
    this.log(LogLevel.ERROR, message, data, error);
  }

  public warn(message: string, data?: any): void {
    this.log(LogLevel.WARN, message, data);
  }

  public info(message: string, data?: any): void {
    this.log(LogLevel.INFO, message, data);
  }

  public debug(message: string, data?: any): void {
    this.log(LogLevel.DEBUG, message, data);
  }

  // Convenience methods for common logging patterns
  public logUserAction(userId: number, action: string, data?: any): void {
    this.info(`User ${userId} performed action: ${action}`, data);
  }

  public logGameEvent(gameId: string, event: string, data?: any): void {
    this.info(`Game ${gameId} event: ${event}`, data);
  }

  public logTransaction(txHash: string, type: string, amount: number, data?: any): void {
    this.info(`Transaction ${txHash} (${type}): ${amount} XLM`, data);
  }

  public logApiCall(method: string, url: string, statusCode: number, duration?: number): void {
    const message = `${method} ${url} - ${statusCode}`;
    const data = duration ? { duration: `${duration}ms` } : undefined;
    this.info(message, data);
  }

  public logPerformance(operation: string, duration: number, data?: any): void {
    this.info(`Performance: ${operation} took ${duration}ms`, data);
  }

  public logSecurity(event: string, data?: any): void {
    this.warn(`Security event: ${event}`, data);
  }

  // Method to create child loggers with additional context
  public child(additionalContext: string): Logger {
    const childLogger = new Logger(`${this.context}:${additionalContext}`, this.logLevel);
    return childLogger;
  }

  // Method to set log level dynamically
  public setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  // Method to get current log level
  public getLogLevel(): LogLevel {
    return this.logLevel;
  }

  // Method to check if a level is enabled
  public isLevelEnabled(level: LogLevel): boolean {
    return this.shouldLog(level);
  }
}
