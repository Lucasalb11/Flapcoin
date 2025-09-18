
# 📋 FLAPCOIN - Documentação Técnica

## 🏗️ Arquitetura do Sistema

### Visão Geral
FLAPCOIN é uma dApp (Decentralized Application) construída na rede Stellar, combinando:
- Frontend React para interface do usuário
- Smart contracts Soroban para lógica de negócio
- Freighter Wallet para autenticação e transações

### Componentes Principais

```mermaid
graph TD
    A[Frontend React] --> B[Freighter Wallet]
    A --> C[Stellar SDK]
    C --> D[Soroban RPC]
    D --> E[Game Contract]
    D --> F[Token Contract]
    E --> G[Stellar Network]
    F --> G
```

## 🔗 Integração Stellar

### Configuração da Rede

```typescript
// Configuração para Testnet
const server = new StellarSdk.SorobanRpc.Server(
  'https://soroban-testnet.stellar.org:443'
);

// Configuração para Mainnet
const server = new StellarSdk.SorobanRpc.Server(
  'https://soroban-mainnet.stellar.org:443'
);
```

### Estrutura do Account
- **Public Key**: Identificador único do jogador
- **Secret Key**: Armazenado apenas na Freighter Wallet
- **XLM Balance**: Saldo para apostas
- **FLAPCOIN Balance**: Tokens de recompensa

## 🎮 Game Logic

### Estado do Jogo

```typescript
interface GameState {
  isPlaying: boolean;
  score: number;
  birdPosition: { x: number; y: number };
  pipes: Pipe[];
  gameSpeed: number;
  currentBet: number;
}
```

### Mecânica de Física

```typescript
// Configurações de física
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const PIPE_SPEED = 3;
const PIPE_GAP = 120;

// Atualização do frame
function updateBird(bird: Bird, dt: number) {
  bird.velocity += GRAVITY * dt;
  bird.y += bird.velocity * dt;
  bird.rotation = Math.min(90, bird.velocity * 3);
}
```

### Sistema de Colisão

```typescript
function checkCollision(bird: Bird, pipe: Pipe): boolean {
  const birdBounds = {
    x: bird.x - BIRD_SIZE/2,
    y: bird.y - BIRD_SIZE/2,
    width: BIRD_SIZE,
    height: BIRD_SIZE
  };
  
  const pipeBounds = {
    x: pipe.x,
    y: 0,
    width: PIPE_WIDTH,
    height: pipe.topHeight
  };
  
  return rectangleCollision(birdBounds, pipeBounds);
}
```

## 💰 Sistema de Apostas

### Estrutura de Apostas

```rust
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GameSession {
    pub player: Address,
    pub bet_amount: i128,
    pub start_time: u64,
    pub is_active: bool,
    pub final_score: Option<u32>,
}
```

### Cálculo de Recompensas

```rust
pub fn calculate_reward(score: u32, bet_amount: i128) -> i128 {
    match score {
        0..=5 => 0,                           // Perda total
        6..=10 => bet_amount / 2,             // 50% de volta
        11..=20 => bet_amount,                // 100% de volta
        21..=30 => bet_amount * 15 / 10,      // 1.5x
        31..=40 => bet_amount * 2,            // 2x
        41..=50 => bet_amount * 3,            // 3x
        _ => bet_amount * 5,                  // 5x para 50+
    }
}
```

### Validação de Apostas

```rust
pub fn validate_bet(amount: i128) -> Result<(), GameError> {
    if amount < MIN_BET {
        return Err(GameError::BetTooLow);
    }
    if amount > MAX_BET {
        return Err(GameError::BetTooHigh);
    }
    Ok(())
}
```

## 🔐 Smart Contracts

### Game Contract Interface

```rust
#[contract]
pub struct GameContract;

#[contractimpl]
impl GameContract {
    // Inicia nova partida
    pub fn start_game(
        env: Env,
        player: Address,
        bet_amount: i128
    ) -> Result<u64, GameError>;
    
    // Finaliza partida e calcula recompensas
    pub fn end_game(
        env: Env,
        session_id: u64,
        final_score: u32
    ) -> Result<i128, GameError>;
    
    // Obtém estatísticas do jogador
    pub fn get_player_stats(
        env: Env,
        player: Address
    ) -> PlayerStats;
    
    // Obtém leaderboard global
    pub fn get_leaderboard(
        env: Env,
        limit: u32
    ) -> Vec<LeaderboardEntry>;
}
```

### Estruturas de Dados

```rust
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PlayerStats {
    pub total_games: u32,
    pub highest_score: u32,
    pub total_bet: i128,
    pub total_won: i128,
    pub current_streak: u32,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LeaderboardEntry {
    pub player: Address,
    pub highest_score: u32,
    pub total_games: u32,
    pub total_won: i128,
}
```

## 🎨 Frontend Architecture

### Component Hierarchy

```
App
├── WalletProvider
├── GameProvider
│   ├── GameCanvas
│   ├── GameUI
│   │   ├── ScoreDisplay
│   │   ├── BetInput
│   │   └── GameControls
│   └── GameOverModal
├── Leaderboard
└── Footer
```

### State Management (Zustand)

```typescript
interface GameStore {
  // Estado
  gameState: GameState;
  wallet: WalletConnection;
  player: Player | null;
  
  // Ações
  startGame: (betAmount: number) => Promise<void>;
  endGame: (score: number) => Promise<void>;
  connectWallet: () => Promise<boolean>;
  updateScore: (score: number) => void;
}

const useGameStore = create<GameStore>((set, get) => ({
  // implementação...
}));
```

### Canvas Rendering

```typescript
class GameRenderer {
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  
  renderFrame(gameState: GameState) {
    this.clearCanvas();
    this.renderBackground();
    this.renderPipes(gameState.pipes);
    this.renderBird(gameState.bird);
    this.renderUI(gameState);
  }
  
  private renderBird(bird: Bird) {
    this.ctx.save();
    this.ctx.translate(bird.x, bird.y);
    this.ctx.rotate(bird.rotation * Math.PI / 180);
    this.ctx.drawImage(this.assets.bird, -16, -12, 32, 24);
    this.ctx.restore();
  }
}
```

## 🌐 API Endpoints

### Stellar RPC Methods

```typescript
// Obter informações da conta
const account = await server.getAccount(publicKey);

// Submeter transação
const transaction = new StellarSdk.TransactionBuilder(account, {
  fee: StellarSdk.BASE_FEE,
  networkPassphrase: StellarSdk.Networks.TESTNET
});

// Invocar contract
const contract = new StellarSdk.Contract(contractId);
const operation = contract.call(
  'start_game',
  StellarSdk.Address.fromString(publicKey),
  StellarSdk.nativeToScVal(betAmount, { type: 'i128' })
);
```

### Error Handling

```typescript
async function handleContractCall<T>(
  operation: () => Promise<T>
): Promise<Result<T, string>> {
  try {
    const result = await operation();
    return { success: true, data: result };
  } catch (error) {
    console.error('Contract call failed:', error);
    
    if (error.code === 'transaction_failed') {
      return { success: false, error: 'Transaction failed' };
    }
    
    return { success: false, error: 'Unknown error' };
  }
}
```

## 🧪 Testing Strategy

### Unit Tests (Frontend)

```typescript
describe('GameLogic', () => {
  test('bird jumps correctly', () => {
    const bird = new Bird(100, 200);
    bird.jump();
    expect(bird.velocity).toBe(-12);
  });
  
  test('collision detection works', () => {
    const bird = new Bird(100, 100);
    const pipe = new Pipe(100, 50, 200);
    expect(checkCollision(bird, pipe)).toBe(true);
  });
});
```

### Integration Tests (Contracts)

```rust
#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_start_game() {
        let env = Env::default();
        let contract = GameContract;
        
        let player = Address::generate(&env);
        let bet_amount = 1_000_000; // 0.1 XLM
        
        let session_id = contract.start_game(
            env.clone(),
            player.clone(),
            bet_amount
        ).unwrap();
        
        assert!(session_id > 0);
    }
    
    #[test]
    fn test_reward_calculation() {
        let reward = calculate_reward(25, 1_000_000);
        assert_eq!(reward, 1_500_000); // 1.5x multiplier
    }
}
```

## 📊 Performance Optimization

### Frontend Optimizations

```typescript
// Memoização de componentes
const GameCanvas = React.memo(({ gameState }: Props) => {
  return <canvas ref={canvasRef} width={800} height={600} />;
});

// Debounce para inputs
const debouncedBetUpdate = useMemo(
  () => debounce((amount: number) => setBetAmount(amount), 300),
  []
);

// Lazy loading de componentes
const Leaderboard = lazy(() => import('./Leaderboard'));
```

### Canvas Optimizations

```typescript
class OptimizedRenderer {
  private offscreenCanvas: OffscreenCanvas;
  private dirtyRegions: Rectangle[] = [];
  
  render(gameState: GameState) {
    // Apenas redesenha regiões modificadas
    this.dirtyRegions.forEach(region => {
      this.renderRegion(region, gameState);
    });
    
    this.dirtyRegions = [];
  }
  
  markDirty(region: Rectangle) {
    this.dirtyRegions.push(region);
  }
}
```

## 🚀 Deployment

### Build Process

```bash
# 1. Build contracts
cd contracts
stellar contract build

# 2. Deploy to testnet
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/game.wasm \
  --source alice \
  --network testnet

# 3. Build frontend
cd ../frontend
npm run build

# 4. Deploy to hosting provider
npm run deploy
```

### Environment Configuration

```typescript
// config/stellar.ts
export const getStellarConfig = () => {
  const network = process.env.REACT_APP_STELLAR_NETWORK || 'testnet';
  
  const configs = {
    testnet: {
      rpcUrl: 'https://soroban-testnet.stellar.org:443',
      passphrase: 'Test SDF Network ; September 2015',
      friendbotUrl: 'https://friendbot.stellar.org'
    },
    mainnet: {
      rpcUrl: 'https://soroban-mainnet.stellar.org:443',
      passphrase: 'Public Global Stellar Network ; September 2015',
      friendbotUrl: null
    }
  };
  
  return configs[network];
};
```

## 🔍 Monitoring & Analytics

### Error Tracking

```typescript
// utils/monitoring.ts
export const trackError = (error: Error, context: any) => {
  console.error('Error:', error, context);
  
  // Send to monitoring service
  if (process.env.NODE_ENV === 'production') {
    analytics.track('error', {
      message: error.message,
      stack: error.stack,
      context
    });
  }
};
```

### Game Analytics

```typescript
export const trackGameEvent = (event: GameEvent) => {
  analytics.track(event.type, {
    timestamp: Date.now(),
    ...event.payload
  });
};

// Uso
trackGameEvent({
  type: 'GAME_END',
  payload: { score: 25, reward: 1500000 }
});
```

---

Esta documentação técnica fornece uma visão abrangente da arquitetura, implementação e melhores práticas do FLAPCOIN. Para informações específicas sobre deployment ou desenvolvimento, consulte os scripts na pasta `/scripts/`.
