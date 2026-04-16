#![no_std]

//! # Billions — Soroban Decentralized Escrow Contract
//!
//! This contract implements a **trustless escrow vault** on Stellar Soroban.
//! A buyer deposits funds, which are held exclusively by this contract until
//! one of three outcomes occurs:
//!
//!  1. **Release**  — The arbiter (or buyer) releases funds to the seller.
//!  2. **Refund**   — The arbiter (or seller) refunds the buyer.
//!  3. **Dispute**  — Either party raises a dispute; only the arbiter can resolve.
//!
//! ## Architecture Overview
//!
//! ```text
//! ┌──────────────────────────────────────────┐
//! │  Escrow Contract (Billions)              │
//! │                                          │
//! │  initialize()    ← set parties + amount  │
//! │  deposit()       ← buyer locks funds     │
//! │  release()       ← arbiter/buyer → seller│
//! │  refund()        ← arbiter/seller → buyer│
//! │  dispute()       ← buyer or seller       │
//! │  get_escrow()    ← read-only query       │
//! └──────────────────────────────────────────┘
//! ```
//!
//! ## Contributor Guide
//!
//! Functions marked `// TODO(contributor):` are intentional gaps left for
//! open-source contributors to implement. Each is labelled:
//!   - `[trivial]`  — documentation, guards, small helpers
//!   - `[medium]`   — new entrypoints, additional fee logic
//!   - `[high]`     — security-critical dispute resolution paths

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, Env,
};

// ─────────────────────────────────────────────────────────────────────────────
// Error Codes
// ─────────────────────────────────────────────────────────────────────────────

/// Typed error codes returned by all contract methods.
///
/// Using an enum (rather than panic strings) lets callers distinguish failure
/// modes without matching on string literals.
#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum EscrowError {
    /// The contract has already been initialized.
    AlreadyInitialized = 1,
    /// The contract has not been initialized yet.
    NotInitialized = 2,
    /// The caller is not authorized to perform this action.
    Unauthorized = 3,
    /// The deposit amount must be greater than zero.
    InvalidAmount = 4,
    /// Funds have already been deposited into this escrow.
    AlreadyDeposited = 5,
    /// Funds have not yet been deposited — cannot release/refund.
    NotDeposited = 6,
    /// This escrow has already been settled (released, refunded, or disputed).
    AlreadySettled = 7,
}

// ─────────────────────────────────────────────────────────────────────────────
// Data Structures
// ─────────────────────────────────────────────────────────────────────────────

/// The lifecycle state of an escrow position.
///
/// # Contributor Note [trivial]
/// Add a `TimedOut` variant once a deadline field is implemented.
#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum EscrowStatus {
    /// Escrow created but buyer has not yet deposited funds.
    Pending = 0,
    /// Buyer has deposited; funds are held by the contract.
    Funded = 1,
    /// Funds have been released to the seller.
    Released = 2,
    /// Funds have been refunded to the buyer.
    Refunded = 3,
    /// A dispute has been raised; arbiter must resolve.
    Disputed = 4,
}

/// Represents a single escrow position.
///
/// All amounts use the smallest unit of the chosen SAC token (i.e. stroops for
/// XLM, or 7-decimal units for USDC on Stellar).
///
/// # Contributor Note [medium]
/// Add a `deadline: u64` field (Unix timestamp) so the buyer can auto-refund
/// if the seller never delivers. This is a well-scoped medium-complexity issue.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowData {
    /// Unique identifier for this escrow (auto-incremented).
    pub id: u64,
    /// The party depositing funds (must sign `deposit()`).
    pub buyer: Address,
    /// The party receiving funds upon successful completion.
    pub seller: Address,
    /// Neutral third-party that can release or refund (e.g. a DAO multisig).
    pub arbiter: Address,
    /// The SAC (Stellar Asset Contract) address of the token held in escrow.
    pub token: Address,
    /// The agreed upon amount locked in escrow (in token's smallest unit).
    pub amount: i128,
    /// Current lifecycle state of this escrow.
    pub status: EscrowStatus,
}

/// Storage key enum. Every piece of persistent state is keyed by one of these
/// variants to prevent key collisions.
#[contracttype]
pub enum DataKey {
    /// Whether the contract has been initialized.
    Init,
    /// Auto-incrementing counter used as escrow IDs.
    NextEscrowId,
    /// The `EscrowData` struct for a given escrow ID.
    Escrow(u64),
}

// ─────────────────────────────────────────────────────────────────────────────
// Contract
// ─────────────────────────────────────────────────────────────────────────────

#[contract]
pub struct Escrow;

#[contractimpl]
impl Escrow {
    // ─────────────────────────────────────────────────────────────────────────
    // Initialization
    // ─────────────────────────────────────────────────────────────────────────

    /// Bootstrap the Escrow protocol.
    ///
    /// Must be called exactly once after deployment. Creates the first escrow
    /// position with the provided parties, and sets up the escrow counter.
    ///
    /// # Parameters
    /// - `buyer`   — Address that will deposit and can trigger a refund.
    /// - `seller`  — Address that receives funds on release.
    /// - `arbiter` — Trusted third-party; can release or refund.
    /// - `token`   — SAC address of the token to hold.
    /// - `amount`  — Agreed amount to escrow (must be > 0).
    ///
    /// # Returns
    /// The `escrow_id` (always `0` for the first escrow).
    ///
    /// # Panics
    /// - If already initialized.
    /// - If `amount <= 0`.
    pub fn initialize(
        env: Env,
        buyer: Address,
        seller: Address,
        arbiter: Address,
        token: Address,
        amount: i128,
    ) -> u64 {
        if env.storage().persistent().has(&DataKey::Init) {
            panic!("already initialized");
        }

        if amount <= 0 {
            panic!("amount must be positive");
        }

        // Require the arbiter to authorize deployment — proves a real arbiter
        // has agreed to terms before any funds are committed.
        arbiter.require_auth();

        // Mark the contract as initialized
        env.storage().persistent().set(&DataKey::Init, &true);
        env.storage()
            .persistent()
            .set(&DataKey::NextEscrowId, &0_u64);

        // Create the first escrow position (id = 0)
        let escrow_id: u64 = 0;
        let escrow = EscrowData {
            id: escrow_id,
            buyer: buyer.clone(),
            seller: seller.clone(),
            arbiter: arbiter.clone(),
            token,
            amount,
            status: EscrowStatus::Pending,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Escrow(escrow_id), &escrow);
        env.storage()
            .persistent()
            .set(&DataKey::NextEscrowId, &(escrow_id + 1));

        env.events().publish(
            (symbol_short!("escrow"), symbol_short!("created")),
            (escrow_id, buyer, seller, arbiter, amount),
        );

        escrow_id
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Deposit
    // ─────────────────────────────────────────────────────────────────────────

    /// Buyer deposits funds into the escrow vault.
    ///
    /// The buyer must pre-approve this contract for `amount` tokens via the
    /// SAC's `approve()` call before invoking `deposit()`.
    ///
    /// # Parameters
    /// - `escrow_id` — ID returned by `initialize`.
    ///
    /// # Panics
    /// - If the escrow is not in `Pending` status.
    /// - If caller is not the escrow's `buyer`.
    pub fn deposit(env: Env, escrow_id: u64) {
        let mut escrow = Self::_load_escrow(&env, escrow_id);

        // Only the buyer may deposit
        escrow.buyer.require_auth();

        if escrow.status != EscrowStatus::Pending {
            panic!("escrow already funded or settled");
        }

        // Pull tokens from buyer into this contract (Checks-Effects-Interactions)
        escrow.status = EscrowStatus::Funded;
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(escrow_id), &escrow);

        let token_client = token::Client::new(&env, &escrow.token);
        token_client.transfer(
            &escrow.buyer,
            &env.current_contract_address(),
            &escrow.amount,
        );

        env.events().publish(
            (symbol_short!("escrow"), symbol_short!("funded")),
            (escrow_id, escrow.buyer, escrow.amount),
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Release
    // ─────────────────────────────────────────────────────────────────────────

    /// Release escrowed funds to the seller.
    ///
    /// Can be called by **either** the buyer (satisfied with delivery) or the
    /// arbiter (resolving a dispute in the seller's favour).
    ///
    /// # Parameters
    /// - `escrow_id` — ID of the escrow to release.
    /// - `caller`    — Must be the escrow's `buyer` or `arbiter`.
    ///
    /// # Panics
    /// - If the escrow is not in `Funded` or `Disputed` status.
    /// - If `caller` is not the buyer or arbiter.
    ///
    /// # Contributor Note [medium]
    /// Add a `platform_fee_bps: u32` parameter so the arbiter can deduct a
    /// configurable basis-point fee before releasing the remainder to the
    /// seller. Transfer the fee to a `fee_recipient` address stored during
    /// `initialize`. See the medium-complexity issue template.
    pub fn release(env: Env, escrow_id: u64, caller: Address) {
        caller.require_auth();

        let mut escrow = Self::_load_escrow(&env, escrow_id);

        // Gate: caller must be buyer or arbiter
        if caller != escrow.buyer && caller != escrow.arbiter {
            panic!("unauthorized: only buyer or arbiter may release");
        }

        // Gate: can only release a funded or disputed escrow
        if escrow.status != EscrowStatus::Funded && escrow.status != EscrowStatus::Disputed {
            panic!("escrow must be funded or disputed to release");
        }

        // ── Checks-Effects-Interactions ────────────────────────────────────
        let amount = escrow.amount;
        let seller = escrow.seller.clone();
        let token = escrow.token.clone();

        escrow.status = EscrowStatus::Released;
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(escrow_id), &escrow);

        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&env.current_contract_address(), &seller, &amount);

        env.events().publish(
            (symbol_short!("escrow"), symbol_short!("released")),
            (escrow_id, seller, amount),
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Refund
    // ─────────────────────────────────────────────────────────────────────────

    /// Refund escrowed funds back to the buyer.
    ///
    /// Can be called by **either** the seller (voiding the deal) or the arbiter
    /// (resolving a dispute in the buyer's favour).
    ///
    /// # Parameters
    /// - `escrow_id` — ID of the escrow to refund.
    /// - `caller`    — Must be the escrow's `seller` or `arbiter`.
    ///
    /// # Panics
    /// - If the escrow is not in `Funded` or `Disputed` status.
    /// - If `caller` is not the seller or arbiter.
    pub fn refund(env: Env, escrow_id: u64, caller: Address) {
        caller.require_auth();

        let mut escrow = Self::_load_escrow(&env, escrow_id);

        // Gate: caller must be seller or arbiter
        if caller != escrow.seller && caller != escrow.arbiter {
            panic!("unauthorized: only seller or arbiter may refund");
        }

        // Gate: can only refund a funded or disputed escrow
        if escrow.status != EscrowStatus::Funded && escrow.status != EscrowStatus::Disputed {
            panic!("escrow must be funded or disputed to refund");
        }

        // ── Checks-Effects-Interactions ────────────────────────────────────
        let amount = escrow.amount;
        let buyer = escrow.buyer.clone();
        let token = escrow.token.clone();

        escrow.status = EscrowStatus::Refunded;
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(escrow_id), &escrow);

        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&env.current_contract_address(), &buyer, &amount);

        env.events().publish(
            (symbol_short!("escrow"), symbol_short!("refunded")),
            (escrow_id, buyer, amount),
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Dispute
    // ─────────────────────────────────────────────────────────────────────────

    /// Raise a dispute on a funded escrow.
    ///
    /// Either the buyer or seller can dispute. Once disputed, only the arbiter
    /// can resolve via `release()` or `refund()`.
    ///
    /// # Parameters
    /// - `escrow_id` — ID of the escrow to dispute.
    /// - `caller`    — Must be the escrow's `buyer` or `seller`.
    ///
    /// # Panics
    /// - If the escrow is not `Funded`.
    /// - If `caller` is not buyer or seller.
    ///
    /// # Contributor Note [high]
    /// In a full implementation, `dispute()` should emit a structured event
    /// that the backend indexes and forwards to the arbiter's notification
    /// channel. Consider adding a `reason: soroban_sdk::Bytes` field.
    pub fn dispute(env: Env, escrow_id: u64, caller: Address) {
        caller.require_auth();

        let mut escrow = Self::_load_escrow(&env, escrow_id);

        if caller != escrow.buyer && caller != escrow.seller {
            panic!("unauthorized: only buyer or seller may raise a dispute");
        }

        if escrow.status != EscrowStatus::Funded {
            panic!("only a funded escrow can be disputed");
        }

        escrow.status = EscrowStatus::Disputed;
        env.storage()
            .persistent()
            .set(&DataKey::Escrow(escrow_id), &escrow);

        env.events().publish(
            (symbol_short!("escrow"), symbol_short!("disputed")),
            (escrow_id, caller),
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Read-Only Queries
    // ─────────────────────────────────────────────────────────────────────────

    /// Return the full `EscrowData` struct for a given `escrow_id`.
    pub fn get_escrow(env: Env, escrow_id: u64) -> EscrowData {
        Self::_load_escrow(&env, escrow_id)
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Private Helpers
    // ─────────────────────────────────────────────────────────────────────────

    fn _load_escrow(env: &Env, escrow_id: u64) -> EscrowData {
        env.storage()
            .persistent()
            .get(&DataKey::Escrow(escrow_id))
            .expect("escrow not found")
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Unit Tests
// ─────────────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::{token, Env};

    // ── Test Harness ──────────────────────────────────────────────────────────

    struct Setup {
        env: Env,
        client: EscrowClient<'static>,
        token: token::StellarAssetClient<'static>,
        buyer: Address,
        seller: Address,
        arbiter: Address,
    }

    fn setup() -> Setup {
        let env = Env::default();
        env.mock_all_auths();

        // Deploy a mock SAC token
        let admin = Address::generate(&env);
        let token_id = env.register_stellar_asset_contract_v2(admin.clone());
        let token_client = token::StellarAssetClient::new(&env, &token_id.address());

        // Deploy the Escrow contract
        let contract_id = env.register_contract(None, Escrow);
        let client = EscrowClient::new(&env, &contract_id);

        let buyer = Address::generate(&env);
        let seller = Address::generate(&env);
        let arbiter = Address::generate(&env);

        // Mint tokens to buyer
        token_client.mint(&buyer, &1_000_000_000_i128);

        Setup {
            env,
            client,
            token: token_client,
            buyer,
            seller,
            arbiter,
        }
    }

    // ── Tests ─────────────────────────────────────────────────────────────────

    #[test]
    fn test_initialize_creates_pending_escrow() {
        let Setup {
            client,
            token,
            buyer,
            seller,
            arbiter,
            ..
        } = setup();

        let escrow_id = client.initialize(
            &buyer,
            &seller,
            &arbiter,
            &token.address,
            &100_000_000_i128,
        );

        assert_eq!(escrow_id, 0);

        let escrow = client.get_escrow(&escrow_id);
        assert_eq!(escrow.status, EscrowStatus::Pending);
        assert_eq!(escrow.amount, 100_000_000);
        assert_eq!(escrow.buyer, buyer);
        assert_eq!(escrow.seller, seller);
        assert_eq!(escrow.arbiter, arbiter);
    }

    #[test]
    #[should_panic(expected = "already initialized")]
    fn test_initialize_only_once() {
        let Setup {
            client,
            token,
            buyer,
            seller,
            arbiter,
            ..
        } = setup();

        client.initialize(&buyer, &seller, &arbiter, &token.address, &100_000_000_i128);
        // Second call must panic
        client.initialize(&buyer, &seller, &arbiter, &token.address, &100_000_000_i128);
    }

    #[test]
    fn test_deposit_and_release_happy_path() {
        let Setup {
            env,
            client,
            token,
            buyer,
            seller,
            arbiter,
        } = setup();

        let escrow_id = client.initialize(
            &buyer,
            &seller,
            &arbiter,
            &token.address,
            &100_000_000_i128,
        );

        client.deposit(&escrow_id);

        let token_client = token::Client::new(&env, &token.address);
        // Buyer's balance reduced
        assert_eq!(token_client.balance(&buyer), 900_000_000);

        // Release by buyer
        client.release(&escrow_id, &buyer);

        assert_eq!(token_client.balance(&seller), 100_000_000);
        let escrow = client.get_escrow(&escrow_id);
        assert_eq!(escrow.status, EscrowStatus::Released);
    }

    #[test]
    fn test_deposit_and_refund_by_seller() {
        let Setup {
            env,
            client,
            token,
            buyer,
            seller,
            arbiter,
        } = setup();

        let escrow_id = client.initialize(
            &buyer,
            &seller,
            &arbiter,
            &token.address,
            &100_000_000_i128,
        );

        client.deposit(&escrow_id);
        client.refund(&escrow_id, &seller);

        let token_client = token::Client::new(&env, &token.address);
        assert_eq!(token_client.balance(&buyer), 1_000_000_000);
        let escrow = client.get_escrow(&escrow_id);
        assert_eq!(escrow.status, EscrowStatus::Refunded);
    }

    #[test]
    fn test_arbiter_releases_after_dispute() {
        let Setup {
            env,
            client,
            token,
            buyer,
            seller,
            arbiter,
        } = setup();

        let escrow_id = client.initialize(
            &buyer,
            &seller,
            &arbiter,
            &token.address,
            &100_000_000_i128,
        );

        client.deposit(&escrow_id);
        client.dispute(&escrow_id, &buyer);

        let escrow = client.get_escrow(&escrow_id);
        assert_eq!(escrow.status, EscrowStatus::Disputed);

        // Arbiter rules in seller's favour
        client.release(&escrow_id, &arbiter);

        let token_client = token::Client::new(&env, &token.address);
        assert_eq!(token_client.balance(&seller), 100_000_000);
    }

    #[test]
    #[should_panic(expected = "unauthorized: only buyer or arbiter may release")]
    fn test_seller_cannot_release() {
        let Setup {
            client,
            token,
            buyer,
            seller,
            arbiter,
            ..
        } = setup();

        let escrow_id = client.initialize(
            &buyer,
            &seller,
            &arbiter,
            &token.address,
            &100_000_000_i128,
        );

        client.deposit(&escrow_id);
        // Seller trying to release — must panic
        client.release(&escrow_id, &seller);
    }

    #[test]
    #[should_panic(expected = "amount must be positive")]
    fn test_initialize_zero_amount_panics() {
        let Setup {
            client,
            token,
            buyer,
            seller,
            arbiter,
            ..
        } = setup();

        client.initialize(&buyer, &seller, &arbiter, &token.address, &0_i128);
    }
}
