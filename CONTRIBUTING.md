# Contributing to Billions

Thank you for your interest in contributing to **Billions** — the open-source Decentralized Escrow Service built on Stellar Soroban. This project is a Drips Wave 4 flagship submission by [iron-money](https://github.com/iron-money), and we want it to become a genuine public good for the Stellar ecosystem.

Every contribution, no matter how small, moves the needle. This guide will help you get set up and submit your first PR in minutes.

---

## Table of Contents

1. [Code of Conduct](#code-of-conduct)
2. [How You Can Contribute](#how-you-can-contribute)
3. [Development Setup](#development-setup)
4. [Project Structure](#project-structure)
5. [Contribution Workflow](#contribution-workflow)
6. [Issue Labels & Complexity](#issue-labels--complexity)
7. [Commit Conventions](#commit-conventions)
8. [Testing Standards](#testing-standards)
9. [PR Review Process](#pr-review-process)
10. [Good First Issues](#good-first-issues)

---

## Code of Conduct

We follow the [Contributor Covenant](https://www.contributor-covenant.org/version/2/1/code_of_conduct/). Be respectful, constructive, and inclusive. Harassment of any kind will not be tolerated.

---

## How You Can Contribute

| Area | Examples |
|---|---|
| 🦀 **Rust / Smart Contract** | Implement deadline-based refunds, platform fee logic, multi-escrow batching |
| 🌐 **Frontend (Next.js)** | Improve UX, add mobile responsiveness, build dispute resolution UI |
| ⚙️ **Backend (Fastify)** | Add Horizon event indexing, WebSocket live updates, Postgres migration |
| 📝 **Documentation** | Improve README, add JSDoc, write usage guides |
| 🐛 **Bug Reports** | File detailed issues with reproduction steps |
| 🧪 **Tests** | Add Soroban unit tests, API integration tests, frontend E2E tests |
| 🔐 **Security** | Review the smart contract for edge cases (see responsible disclosure below) |

---

## Development Setup

### Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| Node.js | ≥ 20 | Frontend + Backend runtime |
| npm | ≥ 10 | Package management |
| Rust | stable | Smart contract compilation |
| `wasm32-unknown-unknown` target | latest | WASM compilation |
| Soroban CLI | ≥ 21 | Contract deployment & testing |
| Freighter Extension | latest | Wallet for frontend testing |

### Installation

```bash
# 1. Fork the repo on GitHub, then clone your fork
git clone https://github.com/<YOUR_USERNAME>/Billions.git
cd Billions

# 2. Add the upstream remote
git remote add upstream https://github.com/iron-money/Billions.git

# 3. Install Rust (if not already installed)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32-unknown-unknown

# 4. Install Soroban CLI
cargo install --locked soroban-cli

# 5. Install Node.js dependencies
npm install

# 6. Configure environment
cp .env.example .env
```

### Running the Stack

```bash
# Start everything in watch mode (recommended)
npm run dev
# Backend:  http://localhost:3001
# Frontend: http://localhost:3000

# Run smart contract tests
cd packages/contracts
cargo test

# Type-check TypeScript
npm run lint
```

---

## Project Structure

```
Billions/
├── packages/
│   ├── contracts/                   # Rust workspace
│   │   ├── Cargo.toml               # Workspace manifest
│   │   ├── deploy.sh                # Testnet deploy script
│   │   └── contracts/
│   │       └── escrow/
│   │           ├── Cargo.toml       # Crate manifest
│   │           └── src/
│   │               └── lib.rs       # ← Smart contract (start here)
│   │
│   ├── backend/                     # Fastify API
│   │   └── src/
│   │       ├── index.ts             # Server entry point
│   │       ├── routes/
│   │       │   └── escrows.ts       # ← API route handlers
│   │       ├── lib/
│   │       │   ├── escrowStore.ts   # ← JSON data store
│   │       │   └── xdrHandler.ts    # ← Stellar SDK XDR utils
│   │       └── types/
│   │           └── escrow.ts        # ← Shared TypeScript types
│   │
│   └── frontend/                    # Next.js 14
│       └── src/
│           ├── app/
│           │   ├── layout.tsx       # Root layout + SEO
│           │   ├── page.tsx         # ← Main dashboard page
│           │   └── globals.css      # Design system CSS
│           ├── components/
│           │   ├── WalletHeader.tsx # ← Freighter connect button
│           │   ├── EscrowList.tsx   # ← Active escrow cards
│           │   ├── CreateEscrowForm.tsx # ← Form to register escrow
│           │   └── StatsBar.tsx     # ← Summary stat cards
│           └── types/
│               └── escrow.ts        # ← Frontend type definitions
│
├── .env.example                     # Environment variable template
├── turbo.json                       # Turborepo pipeline
├── package.json                     # Workspace root
├── README.md                        # Project overview
└── CONTRIBUTING.md                  # ← You are here
```

---

## Contribution Workflow

```bash
# 1. Sync your fork with upstream
git fetch upstream
git checkout main
git merge upstream/main

# 2. Create a feature branch (use the issue number if available)
git checkout -b feat/123-deadline-refund

# 3. Make your changes, then test
npm run lint      # TypeScript check
cargo test        # Smart contract tests (from packages/contracts)

# 4. Commit following our conventions (see below)
git commit -m "feat(contracts): add deadline-based auto-refund"

# 5. Push and open a PR against iron-money/Billions main
git push origin feat/123-deadline-refund
```

Fill in the PR template. Link the issue number (e.g., `Closes #123`).

---

## Issue Labels & Complexity

We use three complexity labels to help you self-select the right first issue:

| Label | Description | Examples |
|---|---|---|
| `trivial` | < 30 min, no deep understanding required | Add doc comments, fix typos, add a missing env var, improve error messages |
| `medium` | Core feature work, 1-4 hours | Platform fee mechanism, frontend dispute UI, Horizon event polling, Postgres migration |
| `high` | Security-critical or architectural | Non-linear vesting curves, multi-party dispute resolution, formal verification |

> **Security issues:** Do **not** file a public issue. Email the maintainer directly at the address in the GitHub profile, or use [GitHub private security advisories](https://github.com/iron-money/Billions/security/advisories/new).

---

## Commit Conventions

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short description>

[optional body]

[optional footer: Closes #N]
```

| Type | When to use |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `refactor` | Code change that neither adds features nor fixes bugs |
| `test` | Adding or updating tests |
| `chore` | Maintenance tasks (dep bumps, tooling) |

**Scopes:** `contracts`, `backend`, `frontend`, `root`, `ci`

**Examples:**
```
feat(contracts): add deadline-based auto-refund
fix(backend): handle missing escrow correctly in PATCH route
docs(readme): expand API endpoint table
test(contracts): add dispute-then-refund scenario
```

---

## Testing Standards

### Smart Contract (Rust)
- All new public functions must have at least one happy-path test and one panic test.
- Use `env.mock_all_auths()` in tests.
- Follow the existing `Setup` harness pattern in `lib.rs`.
- Run: `cargo test` from `packages/contracts/`.

### Backend (TypeScript)
- Route handlers should have integration-style tests against the JSON store.
- Happy path + 404 path minimum.
- Follow the existing route structure.

### Frontend (Next.js)
- Component logic is currently tested via manual review on testnet.
- Future: Playwright E2E tests are a `medium` open issue.

---

## PR Review Process

1. Open a PR against `main` in `iron-money/Billions`.
2. A maintainer will review within **48 hours** (usually sooner).
3. Address any review comments in the same branch.
4. Once approved, the maintainer squash-merges your PR.
5. Your contribution will be credited in the release notes.

---

## Good First Issues

Look for issues labelled [`good first issue`](https://github.com/iron-money/Billions/issues?q=is%3Aissue+label%3A%22good+first+issue%22) on the repository. These are explicitly chosen to be welcoming to first-time contributors.

Some ideas for first contributions:
- **[trivial]** Add a `GET /escrows?buyer=<address>` query param filter to the backend.
- **[trivial]** Improve mobile layout on the dashboard `EscrowList` component.
- **[trivial]** Add JSDoc comments to all exported TypeScript types.
- **[medium]** Implement the `deadline` field in the Soroban contract so the buyer can auto-refund after expiry.
- **[medium]** Add a Postgres adapter as an alternative to the JSON store (keep the `EscrowStore` interface identical).

---

Thank you for helping make decentralized escrow infrastructure a reality on Stellar! 🚀

**Repository:** [https://github.com/iron-money/Billions](https://github.com/iron-money/Billions)
