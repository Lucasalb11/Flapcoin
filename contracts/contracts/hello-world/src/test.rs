#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, Ledger, LedgerInfo}, 
    Address, Env, BytesN
};

// Test fixtures
fn create_test_env() -> (Env, Address, Address) {
    let env = Env::default();
    let admin = Address::generate(&env);
    let player = Address::generate(&env);
    
    // Set ledger info for timestamp testing
    env.ledger().with_mut(|li| {
        li.timestamp = 1000000;
        li.sequence_number = 1000;
    });
    
    (env, admin, player)
}

fn setup_contract(env: &Env, admin: &Address) -> Address {
    let contract_id = env.register_contract(None, FlapcoinContract);
    let client = FlapcoinContractClient::new(env, &contract_id);
    
    // Initialize contract
    client.initialize(admin);
    
    contract_id
}

#[test]
fn test_initialize() {
    let (env, admin, _) = create_test_env();
    let contract_id = env.register_contract(None, FlapcoinContract);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    // Test successful initialization
    client.initialize(&admin);
    
    // Verify contract stats
    let stats = client.get_contract_stats();
    assert_eq!(stats.0, 0i128); // house_balance
    assert_eq!(stats.1, 0i128); // total_volume
    assert_eq!(stats.2, 300u32); // house_edge (3%)
    assert_eq!(stats.3, 0u64); // total_games
}

#[test]
#[should_panic(expected = "HostError: Error(Contract, #1103)")]
fn test_initialize_twice() {
    let (env, admin, _) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    // Try to initialize again - should panic
    client.initialize(&admin);
}

#[test]
fn test_start_game() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 5_000_000i128; // 0.5 XLM
    
    // Start a game
    let game_id = client.start_game(&player, &bet_amount);
    assert_eq!(game_id, 1u64);
    
    // Verify game state
    let game_state = client.get_game(&game_id);
    assert_eq!(game_state.player, player);
    assert_eq!(game_state.bet_amount, bet_amount);
    assert_eq!(game_state.is_active, true);
    assert_eq!(game_state.tubes_passed, 0u32);
    
    // Verify contract stats updated
    let stats = client.get_contract_stats();
    assert_eq!(stats.1, bet_amount); // total_volume
    assert_eq!(stats.3, 1u64); // total_games
}

#[test]
#[should_panic(expected = "HostError: Error(Contract, #1200)")]
fn test_start_game_bet_too_low() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 500_000i128; // 0.05 XLM - below minimum
    client.start_game(&player, &bet_amount);
}

#[test]
#[should_panic(expected = "HostError: Error(Contract, #1201)")]
fn test_start_game_bet_too_high() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 200_000_000i128; // 20 XLM - above maximum
    client.start_game(&player, &bet_amount);
}

#[test]
fn test_submit_result() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 10_000_000i128; // 1 XLM
    
    // Start a game
    let game_id = client.start_game(&player, &bet_amount);
    
    // Create game proof
    let game_proof = GameProof {
        game_id,
        tubes_passed: 15u32,
        game_hash: BytesN::from_array(&env, &[0u8; 32]),
        timestamp: env.ledger().timestamp(),
    };
    
    // Submit result
    let payout = client.submit_result(&game_id, &15u32, &game_proof);
    
    // Verify payout (15 tubes = 1.0x multiplier, minus house edge)
    let expected_payout = (bet_amount * 100) / 100; // 1.0x
    let house_cut = (expected_payout * 300) / 10000; // 3% house edge
    let expected_net_payout = expected_payout - house_cut;
    assert_eq!(payout, expected_net_payout);
    
    // Verify game is no longer active
    let game_state = client.get_game(&game_id);
    assert_eq!(game_state.is_active, false);
    assert_eq!(game_state.tubes_passed, 15u32);
    
    // Verify player stats updated
    let player_stats = client.get_player_stats(&player);
    assert_eq!(player_stats.total_games, 1u32);
    assert_eq!(player_stats.highest_score, 15u32);
    assert_eq!(player_stats.total_bet, bet_amount);
    assert_eq!(player_stats.total_won, payout);
}

#[test]
fn test_payout_calculation() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 10_000_000i128; // 1 XLM
    
    // Test different score ranges
    let test_cases = vec![
        (2u32, 0i128),           // No payout
        (5u32, 4_850_000i128),   // 0.5x minus house edge
        (10u32, 7_760_000i128),  // 0.8x minus house edge
        (15u32, 9_700_000i128),  // 1.0x minus house edge
        (20u32, 11_640_000i128), // 1.2x minus house edge
        (25u32, 14_550_000i128), // 1.5x minus house edge
        (50u32, 97_000_000i128), // 10.0x minus house edge
    ];
    
    for (tubes_passed, expected_payout) in test_cases {
        let game_id = client.start_game(&player, &bet_amount);
        
        let game_proof = GameProof {
            game_id,
            tubes_passed,
            game_hash: BytesN::from_array(&env, &[0u8; 32]),
            timestamp: env.ledger().timestamp(),
        };
        
        let payout = client.submit_result(&game_id, &tubes_passed, &game_proof);
        assert_eq!(payout, expected_payout, "Failed for {} tubes", tubes_passed);
    }
}

#[test]
fn test_emergency_stop() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    // Emergency stop
    let result = client.emergency_stop();
    assert_eq!(result, true);
    
    // Resume operations
    let result = client.resume_operations();
    assert_eq!(result, true);
}

#[test]
fn test_admin_functions() {
    let (env, admin, _) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    // Update house edge
    let result = client.update_house_edge(&500u32); // 5%
    assert_eq!(result, true);
    
    let stats = client.get_contract_stats();
    assert_eq!(stats.2, 500u32);
    
    // Update bet limits
    let result = client.update_bet_limits(&2_000_000i128, &50_000_000i128);
    assert_eq!(result, true);
}

#[test]
fn test_player_stats_progression() {
    let (env, admin, player) = create_test_env();
    let contract_id = setup_contract(&env, &admin);
    let client = FlapcoinContractClient::new(&env, &contract_id);
    
    let bet_amount = 10_000_000i128;
    
    // Play multiple games
    for score in [5u32, 15u32, 25u32] {
        let game_id = client.start_game(&player, &bet_amount);
        
        let game_proof = GameProof {
            game_id,
            tubes_passed: score,
            game_hash: BytesN::from_array(&env, &[0u8; 32]),
            timestamp: env.ledger().timestamp(),
        };
        
        client.submit_result(&game_id, &score, &game_proof);
    }
    
    // Check final stats
    let stats = client.get_player_stats(&player);
    assert_eq!(stats.total_games, 3u32);
    assert_eq!(stats.highest_score, 25u32);
    assert_eq!(stats.total_bet, bet_amount * 3);
    assert!(stats.total_won > 0);
}

// Mock client for testing
soroban_sdk::contractimport!(
    file = "../../../target/wasm32-unknown-unknown/release/hello_world.wasm"
);
pub type FlapcoinContractClient<'a> = Client<'a>;