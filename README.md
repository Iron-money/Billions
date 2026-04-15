# Billions — Decentralized Escrow Service on Stellar

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Built on Stellar](https://img.shields.io/badge/Built%20on-Stellar-black?style=flat-square&logo=stellar)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Smart%20Contracts-Soroban-purple?style=flat-square)](https://soroban.stellar.org)
[![Drips Wave 4](https://img.shields.io/badge/Drips-Wave%204-orange?style=flat-square)](https://drips.network)

**Trustless, on-chain escrow for Stellar freelancers, merchants, and DAO contributors.**

[GitHub Repository](https://github.com/iron-money/Billions) · [Stellar Testnet](https://soroban-testnet.stellar.org) · [iron-money Organization](https://github.com/iron-money)

</div>

---

## Table of Contents

1. [Why Billions?](#why-billions)
2. [Architecture](#architecture)
   - [Layer 1: Smart Contracts (Rust / Soroban)](#layer-1-smart-contracts-rust--soroban)
   - [Layer 2: Backend API (Node.js / Fastify)](#layer-2-backend-api-nodejs--fastify)
   - [Layer 3: Frontend Dashboard (Next.js 14)](#layer-3-frontend-dashboard-nextjs-14)
   - [Turborepo Dependency Tree](#turborepo-dependency-tree)
3. [Quick Start (Reviewers)](#quick-start-reviewers)
4. [Package Scripts Reference](#package-scripts-reference)
5. [Contract Function Reference](#contract-function-reference)
6. [API Endpoints](#api-endpoints)
7. [Environment Variables](#environment-variables)
8. [Deploying to Testnet](#deploying-to-testnet)
9. [Roadmap](#roadmap)
10. [Contributing](#contributing)
11. [License](#license)

---

## Why Billions?

> **Problem:** Millions of dollars of freelance work, digital goods, and DAO contributor payments on Stellar happen based entirely on trust. A buyer pays. The seller disappears. Or the buyer refuses to pay on delivery. There is no neutral, automated arbiter.

> **Solution:** Billions provides a **trustless on-chain escrow vault** — a Soroban smart contract that holds funds until a verifiable outcome is reached. No intermediary holds the keys; the code is the contract.

### Real-World Use Cases

| Scenario | How Billions Helps |
|---|---|
| **Freelance Development** | Client deposits XLM/USDC before work starts. Contract releases to dev on completion. |
| **Digital Goods (NFTs, SaaS licenses)** | Buyer deposits; seller delivers off-chain link; buyer confirms → auto-release. |
| **DAO Contributor Grants** | DAO treasury deposits milestone payment; arbiter DAO multisig releases on milestone completion. |
| **P2P OTC Trades** | Two parties agree on price; escrow acts as atomic swap guarantee. |
| **Service Providers** | Designers, content creators, consultants — all can receive guaranteed payment. |

### Why Stellar / Soroban?

- **Sub-cent transaction fees** — escrow becomes economically viable for small payments.
- **5-second finality** — no waiting for block confirmations.
- **Native asset support** — XLM, USDC, any Stellar Asset (SAC).
- **Soroban's CEI pattern** — the contract enforces **Checks-Effects-Interactions** to prevent reentrancy attacks.
- **Freighter wallet** — frictionless, browser-based signing; no seed phrase exposure.

---

## Architecture

Billions is structured as a **Turborepo monorepo** with three independent, deployable packages:

```
Billions/
├── packages/
│   ├── contracts/          # Rust / Soroban — on-chain escrow vault
│   │   └── contracts/
│   │       └── escrow/     # The core Escrow smart contract
│   ├── backend/            # Node.js / Fastify — off-chain indexing & coordination
│   └── frontend/           # Next.js 14 — user interface & Freighter integration
├── turbo.json              # Turborepo pipeline
└── package.json            # Workspace root
```

### Layer 1: Smart Contracts (Rust / Soroban)

**Path:** `packages/contracts/contracts/escrow/src/lib.rs`

The heart of the system. A Soroban smart contract compiled to WASM and deployed on-chain. It owns the funds and exposes a minimal surface area:

| Function | Caller | Description |
|---|---|---|
| `initialize()` | Arbiter (signs) | Sets buyer, seller, arbiter, token, amount. Creates Escrow in `Pending` state. |
| `deposit()` | Buyer | Transfers `amount` tokens from buyer into the contract vault. State → `Funded`. |
| `release()` | Buyer **or** Arbiter | Sends funds to seller. State → `Released`. |
| `refund()` | Seller **or** Arbiter | Returns funds to buyer. State → `Refunded`. |
| `dispute()` | Buyer **or** Seller | Flags the escrow for arbiter resolution. State → `Disputed`. |
| `get_escrow()` | Anyone (read-only) | Returns the full `EscrowData` struct. |

**Security properties:**
- All state mutations use the **Checks-Effects-Interactions** pattern.
- `release()` and `refund()` are intentionally asymmetric authorization:
  - The *buyer* can release (they are satisfied).
  - The *seller* can refund (they void the deal).
  - Only the *arbiter* can act on a disputed escrow.
- Zero unsafe Rust and no `std` dependencies in the main contract build.

### Layer 2: Backend API (Node.js / Fastify)

**Path:** `packages/backend/src/`

A lightweight **Fastify** API that provides off-chain coordination. Stellar indexers like Horizon and Soroban RPC are stateless — a persistent off-chain store is needed to maintain a queryable history of escrows.

**Key design decisions:**
- **JSON file database** (`src/data/escrows.json`) — zero infrastructure for grant reviewers. Swap for Postgres in production by replacing `EscrowStore`.
- **`@stellar/stellar-sdk`** for XDR decoding — a `/decode-xdr` endpoint lets reviewers inspect any raw Stellar transaction.
- **RESTful resource model** — escrows are first-class resources with full CRUD.

### Layer 3: Frontend Dashboard (Next.js 14)

**Path:** `packages/frontend/src/`

A **Next.js 14** App Router dashboard with:
- **Freighter wallet integration** via `@stellar/freighter-api` — connect, read public key, sign transactions.
- **Active Escrow view** — fetches all escrows where the connected key is buyer, seller, or arbiter.
- **Create Escrow form** — registers a newly initialized on-chain escrow with the backend.
- **Premium dark UI** — glassmorphism cards, animated status badges, and a responsive layout.

### Turborepo Dependency Tree

```
contracts  ──(no JS cross-deps)──┐
backend    ──(no cross-deps)─────┤──> turbo run build (parallel)
frontend   ──(no cross-deps)─────┘
```

Because there are no JavaScript cross-package dependencies between the three layers, Turborepo can build and run all three simultaneously. The `^build` dependency in `turbo.json` only applies within each package (e.g., a package's own dependencies).

```json
// turbo.json — pipeline summary
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "dist/**"] },
    "dev":   { "persistent": true, "cache": false },
    "test":  { "cache": false }
  }
}
```

---

## Quick Start (Reviewers)

> **Prerequisites:** Node.js ≥ 20, npm ≥ 10, Rust + `wasm32-unknown-unknown` target, Soroban CLI ≥ 21, [Freighter browser extension](https://www.freighter.app/).

### 1. Clone the repository

```bash
git clone https://github.com/iron-money/Billions.git
cd Billions
```

### 2. Install all dependencies

```bash
npm install
```

This installs all workspace packages in a single command via npm workspaces.

### 3. Configure environment

```bash
cp .env.example .env
# Edit .env to set your deployed contract ID after testnet deployment
```

### 4. Run the full stack in development mode

```bash
npm run dev
```

Turborepo launches **backend** (port 3001) and **frontend** (port 3000) in parallel.

```
🚀  Billions Escrow API   →  http://localhost:3001
🌐  Billions Dashboard     →  http://localhost:3000
```

### 5. Build for production

```bash
npm run build
```

### 6. Run unit tests (Soroban contract)

```bash
cd packages/contracts
cargo test
```

---

## Package Scripts Reference

| Command | Description |
|---|---|
| `npm run dev` | Start backend + frontend in parallel watch mode |
| `npm run build` | Production build all packages |
| `npm run lint` | TypeScript type-check all packages |
| `npm run test` | Run test suites across all packages |
| `npm run clean` | Remove all build artifacts and `node_modules` |

---

## Contract Function Reference

```rust
// Initialize a new escrow (arbiter must sign)
initialize(buyer: Address, seller: Address, arbiter: Address,
           token: Address, amount: i128) -> u64

// Buyer deposits funds
deposit(escrow_id: u64)

// Buyer or arbiter releases funds to seller
release(escrow_id: u64, caller: Address)

// Seller or arbiter refunds buyer
refund(escrow_id: u64, caller: Address)

// Buyer or seller raises a dispute
dispute(escrow_id: u64, caller: Address)

// Read-only query
get_escrow(escrow_id: u64) -> EscrowData
```

---

## API Endpoints

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Description |
|---|---|---|
| `GET` | `/escrows` | List all escrows (optional `?status=` filter) |
| `POST` | `/escrows` | Register a new on-chain escrow |
| `GET` | `/escrows/:id` | Get a single escrow by UUID |
| `GET` | `/escrows/party/:publicKey` | Get pending escrows for a public key |
| `PATCH` | `/escrows/:id/status` | Update status after on-chain state change |
| `POST` | `/escrows/decode-xdr` | Decode a raw Stellar XDR string |
| `GET` | `/health` | Health check |

---

## Environment Variables

| Variable | Package | Description |
|---|---|---|
| `PORT` | backend | API server port (default: 3001) |
| `STELLAR_NETWORK` | backend | `testnet` or `mainnet` |
| `ESCROW_CONTRACT_ID` | backend | Deployed contract address |
| `NEXT_PUBLIC_STELLAR_NETWORK` | frontend | Network for Freighter |
| `NEXT_PUBLIC_API_URL` | frontend | Backend base URL |
| `NEXT_PUBLIC_ESCROW_CONTRACT_ID` | frontend | Deployed contract address |

---

## Deploying to Testnet

```bash
# 1. Create or import a Soroban identity
soroban keys generate deployer --network testnet

# 2. Fund the identity with test XLM
soroban keys fund deployer --network testnet

# 3. Run the deploy script
cd packages/contracts
chmod +x deploy.sh
./deploy.sh deployer

# 4. Copy the printed CONTRACT_ID into .env
# ESCROW_CONTRACT_ID=CXXXXXXX...
```

---

## Roadmap

- [x] Core Escrow contract (initialize, deposit, release, refund, dispute)
- [x] Backend indexing API with JSON store
- [x] Freighter dashboard (Active Escrows + Create form)
- [ ] Deadline-based auto-refund (on-chain timer)
- [ ] Multi-token support (USDC, custom SACs)
- [ ] Platform fee mechanism (basis-point configurable)
- [ ] Horizon event streaming for real-time status updates
- [ ] Mobile-responsive improvements
- [ ] Mainnet deployment guide

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All contributions are welcome!

---

## License

MIT © 2025 [iron-money](https://github.com/iron-money)
