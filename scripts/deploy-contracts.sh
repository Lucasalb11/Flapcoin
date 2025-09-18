#!/bin/bash

# FLAPCOIN - Deploy Contracts Script
# Script para deploy dos contratos Soroban na rede Stellar

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NETWORK=${1:-testnet}
CONTRACT_DIR="./contracts"
BUILD_DIR="./target/wasm32-unknown-unknown/release"

echo -e "${BLUE}🚀 FLAPCOIN Contract Deployment${NC}"
echo -e "${YELLOW}Network: $NETWORK${NC}"
echo ""

# Check if stellar CLI is installed
if ! command -v stellar &> /dev/null; then
    echo -e "${RED}❌ Stellar CLI not found. Please install it first.${NC}"
    echo "Install: curl -L https://github.com/stellar/stellar-cli/releases/download/v20.0.0-rc.4.1/stellar-cli-20.0.0-rc.4.1-x86_64-unknown-linux-gnu.tar.gz | tar -xz"
    exit 1
fi

# Navigate to contracts directory
cd $CONTRACT_DIR

echo -e "${YELLOW}🔨 Building contracts...${NC}"
stellar contract build

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Build failed${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Build successful${NC}"

# Deploy FLAPCOIN Game Contract
echo -e "${YELLOW}📦 Deploying FLAPCOIN Game Contract...${NC}"

GAME_CONTRACT_ID=$(stellar contract deploy \
    --wasm ${BUILD_DIR}/hello_world.wasm \
    --source alice \
    --network $NETWORK)

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Game Contract deployed successfully${NC}"
    echo -e "${BLUE}Contract ID: $GAME_CONTRACT_ID${NC}"
    
    # Save contract ID to env file
    echo "FLAPCOIN_GAME_CONTRACT_ID=$GAME_CONTRACT_ID" > ../frontend/.env.local
    echo "STELLAR_NETWORK=$NETWORK" >> ../frontend/.env.local
    
    echo -e "${GREEN}✅ Environment variables updated${NC}"
else
    echo -e "${RED}❌ Deployment failed${NC}"
    exit 1
fi

# Initialize contract if needed
echo -e "${YELLOW}🎮 Initializing game contract...${NC}"

stellar contract invoke \
    --id $GAME_CONTRACT_ID \
    --source alice \
    --network $NETWORK \
    -- \
    initialize

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Contract initialized successfully${NC}"
else
    echo -e "${YELLOW}⚠️  Contract initialization failed (might already be initialized)${NC}"
fi

echo ""
echo -e "${GREEN}🎉 Deployment completed successfully!${NC}"
echo -e "${BLUE}Game Contract ID: $GAME_CONTRACT_ID${NC}"
echo -e "${YELLOW}Network: $NETWORK${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Update your frontend environment variables"
echo "2. Test the contract in Stellar Laboratory"
echo "3. Run the frontend: cd frontend && npm start"
