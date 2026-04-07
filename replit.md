# Gasless Web3 Escrow Hub

## Overview

A decentralized freelance escrow platform with Web2-level UX built on Starknet Sepolia. Supports two work modes: **contracts** (milestone-based, time-bound, partial releases) and **jobs** (recurring weekly/monthly salary, full budget escrowed). Role-based dashboards for clients and freelancers. Funds held in USDC with custodial PostgreSQL backend.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Blockchain**: Starknet Sepolia testnet
- **Wallet connection**: `@starknet-io/get-starknet` (supports Braavos, ArgentX, any Starknet wallet)
- **Escrow model**: Custodial backend (PostgreSQL holds escrow state; no Cairo contract required)
- **Smart contracts**: Cairo 2.x contracts written in `contracts/` (optional on-chain upgrade path)

## Architecture

- `artifacts/escrow-hub` — React + Vite frontend (served at `/`)
- `artifacts/api-server` — Express API backend (served at `/api`)
- `contracts/` — Cairo 2.x smart contracts (EscrowHub)
- `lib/db` — Drizzle ORM + PostgreSQL schema
- `lib/api-spec` — OpenAPI spec (source of truth)
- `lib/api-client-react` — Generated React Query hooks
- `lib/api-zod` — Generated Zod validation schemas

## Blockchain Integration

### Wallet Connection (`@starknet-io/get-starknet`)
- `src/contexts/WalletContext.tsx` — React wallet context using `get-starknet`'s wallet picker
  - `connect()` opens a modal listing all installed Starknet wallets (Braavos, ArgentX, etc.)
  - Silent reconnect on page load via `localStorage` + `modalMode: "neverAsk"`
  - Exposes: `address`, `walletName`, `walletIcon`, `connect`, `disconnect`
- `src/hooks/use-blockchain-action.ts` — Thin wrapper for API mutations with loading + toast state

### Escrow Model (Custodial)
All escrow logic lives in the PostgreSQL backend (REST API). The wallet provides user identity only.
Actions (deposit, submit, approve, dispute) all go through `POST /api/contracts/:id/...` endpoints.

### Cairo Smart Contract
- `contracts/src/escrow_hub.cairo` — Full EscrowHub contract (Cairo 2.x)
- `contracts/src/interfaces.cairo` — `EscrowContract`, `EscrowMilestone`, `IEscrowHub` interface
- `contracts/src/lib.cairo` — Module root
- `contracts/Scarb.toml` — Scarb build config (OpenZeppelin v0.20.0 deps)
- `contracts/DEPLOY.md` — Step-by-step deploy guide (Scarb + Starkli)

### Environment Variables for Full Blockchain Mode
Set these in Replit Secrets:
```
VITE_ESCROW_CONTRACT_ADDRESS=<deployed_contract_address_on_sepolia>
VITE_USDC_ADDRESS=0x053b40a647cedfca6ca84f542a0fe36736031905a9639a7f19a3c1e66bfd5080
```
When `VITE_ESCROW_CONTRACT_ADDRESS` is set, the app switches fully to on-chain mode:
all transactions go through the Starknet contract, gasless via AVNU.

### Fallback / Demo Mode
When the contract address is not set, all actions fall back to the REST API backed by PostgreSQL. The app still shows "demo mode" messaging in contract detail pages.

### Cartridge Preset Error
The browser console shows `Error loading config escrow-hub` — this is benign. Cartridge is trying to load a registered app preset from `x.cartridge.gg`. To fix this in production, register the app at https://docs.cartridge.gg and use the registered preset name.

## Database Schema

- `contracts` — Escrow contracts with status, amounts, parties
- `milestones` — Individual milestone steps within contracts
- `activity` — Activity feed / audit trail

## Key API Endpoints

- `GET /api/contracts` — List contracts (filter by walletAddress, role)
- `POST /api/contracts` — Create a new contract
- `GET /api/contracts/:id` — Get contract with milestones
- `POST /api/contracts/:id/deposit` — Deposit funds
- `POST /api/contracts/:id/dispute` — Raise a dispute
- `POST /api/contracts/:id/milestones/:index/submit` — Submit milestone
- `POST /api/contracts/:id/milestones/:index/approve` — Approve & release funds
- `GET /api/dashboard/summary` — Dashboard stats
- `GET /api/dashboard/activity` — Recent activity feed

## Pages

- `/` — Landing page with hero and feature overview
- `/auth` — Sign in (Cartridge Controller via Starkzap; social/passkey)
- `/dashboard` — Active contracts, stats, and recent activity
- `/contract/new` — Multi-step contract creation form
- `/contract/:id` — Contract detail with milestone tracker and blockchain action buttons

## Cairo Contract Entrypoints

```
create_contract(freelancer, token, total_amount, titles[], amounts[]) → contract_id
deposit_funds(contract_id)           — ERC-20 approve + transferFrom (batched)
submit_milestone(id, index, proof)   — proof hash stored on-chain
approve_milestone(id, index)         — releases milestone amount to freelancer
raise_dispute(id)                    — freezes the contract
resolve_dispute(id, to_freelancer)   — owner-only: directs remaining funds
```

## Demo Wallet Addresses

- Demo client: `0xDemo...User1`
- Demo freelancer: `0xDemo...Free1`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Cairo / Starknet Commands (requires Scarb + Starkli)

```bash
cd contracts && scarb build              # compile to Sierra + CASM
starkli declare target/dev/...json ...  # declare class on Sepolia
starkli deploy <CLASS_HASH> <OWNER> ... # deploy instance
```

See `contracts/DEPLOY.md` for full step-by-step instructions.
