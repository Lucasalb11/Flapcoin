import React, { useState, useEffect } from 'react';
import './App.css';

// Telegram WebApp types
declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        ready(): void;
        expand(): void;
        initDataUnsafe: {
          user?: {
            id: number;
            first_name: string;
            username?: string;
          };
        };
      };
    };
  }
}

function App() {
  const [gameStats, setGameStats] = useState({
    score: 0,
    multiplier: 0,
    potentialWinnings: 0,
  });
  
  const [betAmount, setBetAmount] = useState<number>(1.0);
  const [walletBalance] = useState<number>(50.0);
  const [isGameActive, setIsGameActive] = useState<boolean>(false);
  const [telegramUser, setTelegramUser] = useState<any>(null);

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();
      
      if (tg.initDataUnsafe.user) {
        setTelegramUser(tg.initDataUnsafe.user);
      }
    }
  }, []);

  const handleStartGame = () => {
    setIsGameActive(true);
    
    // Simulate game progression
    let score = 0;
    let multiplier = 0;
    
    const interval = setInterval(() => {
      score++;
      multiplier += 0.1;
      
      setGameStats({
        score,
        multiplier,
        potentialWinnings: betAmount * multiplier
      });
      
      if (score >= 5) {
        clearInterval(interval);
        setIsGameActive(false);
        alert(`🎉 Game Over! You won ${(betAmount * multiplier).toFixed(2)} XLM`);
      }
    }, 1000);
  };

  return (
    <div className="App">
      <header className="app-header">
        <div className="user-info">
          <span className="user-name">
            {telegramUser ? `👋 ${telegramUser.first_name}` : '👋 Player'}
          </span>
          <div className="wallet-balance">
            💰 {walletBalance.toFixed(2)} XLM
          </div>
        </div>
      </header>

      {isGameActive && (
        <div className="game-stats">
          <div className="stat-item">
            <span className="stat-label">Score</span>
            <span className="stat-value">{gameStats.score}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Multiplier</span>
            <span className="stat-value">{gameStats.multiplier.toFixed(1)}x</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Potential Win</span>
            <span className="stat-value">{gameStats.potentialWinnings.toFixed(2)} XLM</span>
          </div>
        </div>
      )}

      <main className="game-container">
        <div className="game-canvas">
          <div className="game-placeholder">
            <div className="bird-emoji">🐦</div>
            <h2>FlapBird</h2>
            <p className="bet-display">Bet: {betAmount.toFixed(1)} XLM</p>
            {!isGameActive ? (
              <button onClick={handleStartGame} className="start-button">
                🎮 Start Game
              </button>
            ) : (
              <div className="game-active">
                <div className="progress-indicator">
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{ width: `${(gameStats.score / 5) * 100}%` }}
                    ></div>
                  </div>
                  <p>Game Running... Score: {gameStats.score}/5</p>
                  <p>Multiplier: {gameStats.multiplier.toFixed(1)}x</p>
                  <p>Winning: {gameStats.potentialWinnings.toFixed(2)} XLM</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {!isGameActive && (
        <div className="bet-controls">
          <h3>Set Your Bet</h3>
          <div className="bet-selector">
            <button 
              onClick={() => setBetAmount(Math.max(1, betAmount - 0.5))}
              disabled={betAmount <= 1}
              className="bet-button"
            >
              -
            </button>
            <span className="bet-amount">{betAmount.toFixed(1)} XLM</span>
            <button 
              onClick={() => setBetAmount(Math.min(10, betAmount + 0.5))}
              disabled={betAmount >= 10}
              className="bet-button"
            >
              +
            </button>
          </div>
          <div className="bet-presets">
            {[1, 2.5, 5, 10].map(amount => (
              <button
                key={amount}
                onClick={() => setBetAmount(amount)}
                className={`preset-button ${amount === betAmount ? 'active' : ''}`}
              >
                {amount} XLM
              </button>
            ))}
          </div>
          <div className="game-info">
            <p>🎯 Pass pipes to increase multiplier up to 10x</p>
            <p>💰 Earn XLM rewards based on your performance</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;