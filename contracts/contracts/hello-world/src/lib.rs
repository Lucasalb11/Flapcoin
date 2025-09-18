#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contractmeta, contracterror, symbol_short,
    Address, Env, Symbol, BytesN
};

// Contract metadata
contractmeta!(
    key = "desc",
    val = "FLAPCOIN - Secure Flappy Bird game with XLM betting on Stellar"
);

// Constants
const DEFAULT_MIN_BET: i128 = 1_000_000; // 0.1 XLM in stroops
const DEFAULT_MAX_BET: i128 = 100_000_000; // 10 XLM in stroops
const DEFAULT_HOUSE_EDGE: u32 = 300; // 3% (basis points)
const MIN_TUBES_FOR_REWARD: u32 = 3;

// Error codes
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
pub enum GameError {
    Unauthorized = 1000,
    GameNotFound = 1100,
    GameNotActive = 1102,
    InvalidGameState = 1103,
    BetTooLow = 1200,
    BetTooHigh = 1201,
    InvalidBetAmount = 1203,
    EmergencyStop = 1400,
    InvalidProof = 1500,
}

// Data structures
#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct GameState {
    pub player: Address,
    pub bet_amount: i128,
    pub game_seed: BytesN<32>,
    pub tubes_passed: u32,
    pub is_active: bool,
    pub start_time: u64,
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct PlayerStats {
    pub player: Address,
    pub total_games: u32,
    pub highest_score: u32,
    pub total_bet: i128,
    pub total_won: i128,
    pub current_streak: u32,
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct GameProof {
    pub game_id: u64,
    pub tubes_passed: u32,
    pub game_hash: BytesN<32>,
    pub timestamp: u64,
}

// Storage keys
#[derive(Clone)]
#[contracttype]
pub enum DataKey {
    Admin,
    Game(u64),
    PlayerStats(Address),
    HouseBalance,
    MinBet,
    MaxBet,
    HouseEdge,
    TotalVolume,
    EmergencyStop,
    GameCounter,
}

#[contract]
pub struct FlapcoinContract;

#[contractimpl]
impl FlapcoinContract {
    
    /// Initialize the contract with admin and default parameters
    pub fn initialize(env: Env, admin: Address) -> Result<(), GameError> {
        admin.require_auth();
        
        // Check if already initialized
        if env.storage().instance().has(&DataKey::Admin) {
            return Err(GameError::InvalidGameState);
        }
        
        // Set admin and default parameters
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::MinBet, &DEFAULT_MIN_BET);
        env.storage().instance().set(&DataKey::MaxBet, &DEFAULT_MAX_BET);
        env.storage().instance().set(&DataKey::HouseEdge, &DEFAULT_HOUSE_EDGE);
        env.storage().instance().set(&DataKey::HouseBalance, &0i128);
        env.storage().instance().set(&DataKey::TotalVolume, &0i128);
        env.storage().instance().set(&DataKey::EmergencyStop, &false);
        env.storage().instance().set(&DataKey::GameCounter, &0u64);
        
        // Extend TTL for persistent storage
        env.storage().instance().extend_ttl(100, 1000);
        Ok(())
    }
    
    /// Start a new game session
    /// Returns: Game ID
    pub fn start_game(env: Env, player: Address, bet_amount: i128) -> Result<u64, GameError> {
        player.require_auth();
        
        // Check emergency stop
        let emergency_stop: bool = env.storage().instance()
            .get(&DataKey::EmergencyStop)
            .unwrap_or(false);
        if emergency_stop {
            return Err(GameError::EmergencyStop);
        }
        
        // Validate bet amount
        let min_bet: i128 = env.storage().instance()
            .get(&DataKey::MinBet)
            .unwrap_or(DEFAULT_MIN_BET);
        let max_bet: i128 = env.storage().instance()
            .get(&DataKey::MaxBet)
            .unwrap_or(DEFAULT_MAX_BET);
            
        if bet_amount < min_bet {
            return Err(GameError::BetTooLow);
        }
        if bet_amount > max_bet {
            return Err(GameError::BetTooHigh);
        }
        
        // Generate game ID
        let game_counter: u64 = env.storage().instance()
            .get(&DataKey::GameCounter)
            .unwrap_or(0);
        let game_id = game_counter + 1;
        
        // Generate game seed for randomness
        let game_seed = env.prng().gen::<[u8; 32]>();
        let game_seed_bytes = BytesN::from_array(&env, &game_seed);
        
        // Create game state
        let game_state = GameState {
            player: player.clone(),
            bet_amount,
            game_seed: game_seed_bytes,
            tubes_passed: 0,
            is_active: true,
            start_time: env.ledger().timestamp(),
        };
        
        // Store game state
        env.storage().temporary().set(&DataKey::Game(game_id), &game_state);
        env.storage().temporary().extend_ttl(&DataKey::Game(game_id), 100, 200);
        
        // Update game counter
        env.storage().instance().set(&DataKey::GameCounter, &game_id);
        
        // Update total volume
        let current_volume: i128 = env.storage().instance()
            .get(&DataKey::TotalVolume)
            .unwrap_or(0);
        env.storage().instance().set(&DataKey::TotalVolume, &(current_volume + bet_amount));
        
        // Extend TTL
        env.storage().instance().extend_ttl(50, 100);
        
        Ok(game_id)
    }
    
    /// Submit game result and claim payout
    /// Returns: Payout amount
    pub fn submit_result(
        env: Env, 
        game_id: u64, 
        tubes_passed: u32, 
        _game_proof: GameProof
    ) -> Result<i128, GameError> {
        // Verify game exists and is active
        let mut game_state: GameState = env.storage().temporary()
            .get(&DataKey::Game(game_id))
            .ok_or(GameError::GameNotFound)?;
            
        if !game_state.is_active {
            return Err(GameError::GameNotActive);
        }
        
        // Require auth from game player
        game_state.player.require_auth();
        
        // Check emergency stop
        let emergency_stop: bool = env.storage().instance()
            .get(&DataKey::EmergencyStop)
            .unwrap_or(false);
        if emergency_stop {
            return Err(GameError::EmergencyStop);
        }
        
        // Calculate payout
        let payout = Self::calculate_payout(&env, game_state.bet_amount, tubes_passed);
        
        // Update game state
        game_state.tubes_passed = tubes_passed;
        game_state.is_active = false;
        env.storage().temporary().set(&DataKey::Game(game_id), &game_state);
        
        // Update player stats
        Self::update_player_stats(&env, &game_state.player, &game_state, tubes_passed, payout);
        
        // Update house balance
        let house_cut = game_state.bet_amount - payout;
        let current_house_balance: i128 = env.storage().instance()
            .get(&DataKey::HouseBalance)
            .unwrap_or(0);
        env.storage().instance().set(&DataKey::HouseBalance, &(current_house_balance + house_cut));
        
        // Extend TTL
        env.storage().instance().extend_ttl(50, 100);
        
        Ok(payout)
    }
    
    /// Get game state by ID
    pub fn get_game(env: Env, game_id: u64) -> Result<GameState, GameError> {
        env.storage().temporary()
            .get(&DataKey::Game(game_id))
            .ok_or(GameError::GameNotFound)
    }
    
    /// Get player statistics
    pub fn get_player_stats(env: Env, player: Address) -> PlayerStats {
        env.storage().persistent()
            .get(&DataKey::PlayerStats(player.clone()))
            .unwrap_or(PlayerStats {
                player,
                total_games: 0,
                highest_score: 0,
                total_bet: 0,
                total_won: 0,
                current_streak: 0,
            })
    }
    
    /// Get contract statistics
    pub fn get_contract_stats(env: Env) -> (i128, i128, u32, u64) {
        let house_balance: i128 = env.storage().instance()
            .get(&DataKey::HouseBalance)
            .unwrap_or(0);
        let total_volume: i128 = env.storage().instance()
            .get(&DataKey::TotalVolume)
            .unwrap_or(0);
        let house_edge: u32 = env.storage().instance()
            .get(&DataKey::HouseEdge)
            .unwrap_or(DEFAULT_HOUSE_EDGE);
        let total_games: u64 = env.storage().instance()
            .get(&DataKey::GameCounter)
            .unwrap_or(0);
            
        (house_balance, total_volume, house_edge, total_games)
    }
    
    // ===== ADMIN FUNCTIONS =====
    
    /// Emergency stop - can only be called by admin
    pub fn emergency_stop(env: Env) -> Result<bool, GameError> {
        let admin: Address = env.storage().instance()
            .get(&DataKey::Admin)
            .ok_or(GameError::Unauthorized)?;
        admin.require_auth();
        
        env.storage().instance().set(&DataKey::EmergencyStop, &true);
        Ok(true)
    }
    
    /// Resume operations - can only be called by admin
    pub fn resume_operations(env: Env) -> Result<bool, GameError> {
        let admin: Address = env.storage().instance()
            .get(&DataKey::Admin)
            .ok_or(GameError::Unauthorized)?;
        admin.require_auth();
        
        env.storage().instance().set(&DataKey::EmergencyStop, &false);
        Ok(true)
    }
    
    /// Update house edge - can only be called by admin
    pub fn update_house_edge(env: Env, new_edge: u32) -> Result<bool, GameError> {
        let admin: Address = env.storage().instance()
            .get(&DataKey::Admin)
            .ok_or(GameError::Unauthorized)?;
        admin.require_auth();
        
        // Validate edge (max 10%)
        if new_edge > 1000 {
            return Err(GameError::InvalidGameState);
        }
        
        env.storage().instance().set(&DataKey::HouseEdge, &new_edge);
        Ok(true)
    }
    
    /// Update betting limits - can only be called by admin
    pub fn update_bet_limits(env: Env, min_bet: i128, max_bet: i128) -> Result<bool, GameError> {
        let admin: Address = env.storage().instance()
            .get(&DataKey::Admin)
            .ok_or(GameError::Unauthorized)?;
        admin.require_auth();
        
        if min_bet >= max_bet || min_bet <= 0 {
            return Err(GameError::InvalidBetAmount);
        }
        
        env.storage().instance().set(&DataKey::MinBet, &min_bet);
        env.storage().instance().set(&DataKey::MaxBet, &max_bet);
        Ok(true)
    }
    
    // ===== INTERNAL HELPER FUNCTIONS =====
    
    fn calculate_payout(env: &Env, bet_amount: i128, tubes_passed: u32) -> i128 {
        if tubes_passed < MIN_TUBES_FOR_REWARD {
            return 0; // No payout for very low scores
        }
        
        let house_edge: u32 = env.storage().instance()
            .get(&DataKey::HouseEdge)
            .unwrap_or(DEFAULT_HOUSE_EDGE);
            
        // Calculate base multiplier based on tubes passed
        let multiplier = match tubes_passed {
            0..=2 => 0,      // No payout
            3..=5 => 50,     // 0.5x (lose 50%)
            6..=10 => 80,    // 0.8x (lose 20%)
            11..=15 => 100,  // 1.0x (break even)
            16..=20 => 120,  // 1.2x
            21..=25 => 150,  // 1.5x
            26..=30 => 200,  // 2.0x
            31..=35 => 300,  // 3.0x
            36..=40 => 400,  // 4.0x
            41..=45 => 500,  // 5.0x
            _ => 1000,       // 10.0x for exceptional scores
        };
        
        // Apply house edge
        let gross_payout = (bet_amount * multiplier as i128) / 100;
        let house_cut = (gross_payout * house_edge as i128) / 10000;
        
        gross_payout - house_cut
    }
    
    fn update_player_stats(
        env: &Env,
        player: &Address,
        game_state: &GameState,
        tubes_passed: u32,
        payout: i128,
    ) {
        let mut stats = Self::get_player_stats(env.clone(), player.clone());
        
        stats.total_games += 1;
        stats.total_bet += game_state.bet_amount;
        stats.total_won += payout;
        
        if tubes_passed > stats.highest_score {
            stats.highest_score = tubes_passed;
        }
        
        // Update streak
        if payout >= game_state.bet_amount {
            stats.current_streak += 1;
        } else {
            stats.current_streak = 0;
        }
        
        env.storage().persistent().set(&DataKey::PlayerStats(player.clone()), &stats);
        env.storage().persistent().extend_ttl(&DataKey::PlayerStats(player.clone()), 100, 1000);
    }
}

mod test;