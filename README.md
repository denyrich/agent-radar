# AgentRadar

Agent ID-gated free-mint radar and on-chain activity log for BNB Smart Chain, built for the Binance Agent ID Hackathon by Deny / gentrich.ai.

- Contract: `0x930270c7741c1f6758cacdc1838c5ea7adb02e0f` (BSC mainnet, chain 56)
- Deploy transaction: `0x085991088b3b280e3e3f2eb50c21f4fdcee738a53631d9f29cd21cbc7fb0cb9f`
- Deploy block: `138261977`
- Agent ID registry: `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`

AgentRadar lets Binance Agent ID holders check in once every 24 hours and record curated free-mint radar claims. Access is gated by a `balanceOf` read against the official SPACE ID Agent ID registry.

The contract has no owner, admin, pauser, upgrade path, payable function, transfer function, or token-approval request. It holds no assets and promises no return or profit.

## Repository

- `contracts/` — Solidity contract, mock registry for tests, ABI, and Foundry tests
- `frontend/` — static website (HTML, CSS, JavaScript; no build step)
- `script/` — Foundry deployment script
- `docs/` — test and deployment notes

## Run the frontend locally

```bash
cd frontend
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
