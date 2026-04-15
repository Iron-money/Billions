#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh — Build and deploy the Escrow contract to Stellar Testnet
# Usage: ./deploy.sh [IDENTITY_NAME]
#   IDENTITY_NAME  — soroban CLI identity to sign with (default: "deployer")
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

IDENTITY="${1:-deployer}"
NETWORK="testnet"
RPC_URL="https://soroban-testnet.stellar.org"
NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
WASM_PATH="./target/wasm32-unknown-unknown/release/escrow.wasm"
OPTIMIZED_WASM="./target/wasm32-unknown-unknown/release/escrow.optimized.wasm"

echo "════════════════════════════════════════════════════"
echo "  Billions — Escrow Contract Deployer"
echo "  Network  : ${NETWORK}"
echo "  Identity : ${IDENTITY}"
echo "════════════════════════════════════════════════════"

# ── Step 1: Build the contract ────────────────────────────────────────────────
echo ""
echo "📦  Building WASM contract..."
cargo build --target wasm32-unknown-unknown --release

# ── Step 2: Optimize (requires soroban CLI >= 21) ─────────────────────────────
echo "🔧  Optimizing WASM..."
soroban contract optimize --wasm "${WASM_PATH}" --wasm-out "${OPTIMIZED_WASM}"

# ── Step 3: Deploy to testnet ─────────────────────────────────────────────────
echo "🚀  Deploying to ${NETWORK}..."
CONTRACT_ID=$(soroban contract deploy \
  --wasm "${OPTIMIZED_WASM}" \
  --source "${IDENTITY}" \
  --network "${NETWORK}" \
  --rpc-url "${RPC_URL}" \
  --network-passphrase "${NETWORK_PASSPHRASE}")

echo ""
echo "✅  Contract deployed successfully!"
echo "════════════════════════════════════════════════════"
echo "  CONTRACT_ID=${CONTRACT_ID}"
echo "════════════════════════════════════════════════════"
echo ""
echo "📝  Next steps:"
echo "   1. Copy the CONTRACT_ID above into your .env files:"
echo "      ESCROW_CONTRACT_ID=${CONTRACT_ID}"
echo "   2. Call initialize() to set up your first escrow:"
echo "      soroban contract invoke \\"
echo "        --id ${CONTRACT_ID} \\"
echo "        --source ${IDENTITY} \\"
echo "        --network ${NETWORK} \\"
echo "        -- initialize \\"
echo "        --buyer  <BUYER_ADDRESS> \\"
echo "        --seller <SELLER_ADDRESS> \\"
echo "        --arbiter <ARBITER_ADDRESS> \\"
echo "        --token  <SAC_TOKEN_ADDRESS> \\"
echo "        --amount 1000000000"
echo ""
