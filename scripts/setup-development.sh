#!/bin/bash

# FLAPCOIN - Development Setup Script
# Script para configurar o ambiente de desenvolvimento completo

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🎮 FLAPCOIN Development Setup${NC}"
echo ""

# Check Node.js version
echo -e "${YELLOW}📋 Checking Node.js version...${NC}"
NODE_VERSION=$(node --version)
echo "Node.js version: $NODE_VERSION"

# Check if version is 18 or higher
MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$MAJOR_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js 18+ required. Current version: $NODE_VERSION${NC}"
    echo "Please install Node.js 18+ from https://nodejs.org/"
    exit 1
fi

echo -e "${GREEN}✅ Node.js version compatible${NC}"

# Check Stellar CLI
echo -e "${YELLOW}📋 Checking Stellar CLI...${NC}"
if command -v stellar &> /dev/null; then
    STELLAR_VERSION=$(stellar --version)
    echo "Stellar CLI version: $STELLAR_VERSION"
    echo -e "${GREEN}✅ Stellar CLI found${NC}"
else
    echo -e "${RED}❌ Stellar CLI not found${NC}"
    echo "Installing Stellar CLI..."
    
    # Install based on OS
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        curl -L -o stellar-cli.tar.gz https://github.com/stellar/stellar-cli/releases/download/v20.0.0/stellar-cli-20.0.0-x86_64-apple-darwin.tar.gz
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        curl -L -o stellar-cli.tar.gz https://github.com/stellar/stellar-cli/releases/download/v20.0.0/stellar-cli-20.0.0-x86_64-unknown-linux-gnu.tar.gz
    else
        echo -e "${RED}❌ Unsupported OS. Please install Stellar CLI manually.${NC}"
        exit 1
    fi
    
    tar -xzf stellar-cli.tar.gz
    sudo mv stellar /usr/local/bin/
    rm stellar-cli.tar.gz
    
    echo -e "${GREEN}✅ Stellar CLI installed${NC}"
fi

# Install frontend dependencies
echo -e "${YELLOW}📦 Installing frontend dependencies...${NC}"
cd frontend
npm install

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Frontend dependencies installed${NC}"
else
    echo -e "${RED}❌ Failed to install frontend dependencies${NC}"
    exit 1
fi

# Build contracts
echo -e "${YELLOW}🔨 Building Soroban contracts...${NC}"
cd ../contracts
stellar contract build

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Contracts built successfully${NC}"
else
    echo -e "${RED}❌ Failed to build contracts${NC}"
    exit 1
fi

# Create development environment file
echo -e "${YELLOW}⚙️  Creating development environment file...${NC}"
cd ../frontend

cat > .env.development << EOF
# FLAPCOIN Development Environment
REACT_APP_STELLAR_NETWORK=testnet
REACT_APP_STELLAR_RPC_URL=https://soroban-testnet.stellar.org:443
REACT_APP_STELLAR_PASSPHRASE=Test SDF Network ; September 2015
REACT_APP_FLAPCOIN_CONTRACT_ID=
REACT_APP_FLAPCOIN_ISSUER=
REACT_APP_MIN_BET_XLM=1000000
REACT_APP_MAX_BET_XLM=100000000
REACT_APP_GAME_FEE_PERCENT=5
REACT_APP_ENABLE_DEBUG=true
EOF

echo -e "${GREEN}✅ Environment file created${NC}"

# Test frontend build
echo -e "${YELLOW}🧪 Testing frontend build...${NC}"
npm run build

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Frontend builds successfully${NC}"
    rm -rf build  # Clean up test build
else
    echo -e "${RED}❌ Frontend build failed${NC}"
    exit 1
fi

cd ..

echo ""
echo -e "${GREEN}🎉 Development environment setup completed!${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Deploy contracts: ./scripts/deploy-contracts.sh testnet"
echo "2. Start frontend: cd frontend && npm start"
echo "3. Open http://localhost:3000 in your browser"
echo "4. Install Freighter wallet extension"
echo ""
echo -e "${BLUE}Useful commands:${NC}"
echo "• Deploy contracts: ./scripts/deploy-contracts.sh [network]"
echo "• Start frontend: cd frontend && npm start"
echo "• Build contracts: cd contracts && stellar contract build"
echo "• Run tests: cd frontend && npm test"
