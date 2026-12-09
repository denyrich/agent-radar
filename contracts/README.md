# AgentRadar — Contracts

Entry kontrak untuk **Binance Agent ID Hackathon** (submit 18 Nov → 9 Des 2026 08:00 UTC).

## DISCLAIMER — BACA DULU

**Produk ini BUKAN trading. Produk ini TIDAK menjanjikan return, yield,
profit, passive income, atau keuntungan finansial apa pun.**

Kontrak ini tidak memindahkan dana: tidak memegang BNB, token, atau NFT,
tidak punya fungsi payable, tidak punya fungsi transfer, dan tidak pernah
meminta approval token dari siapa pun. Ini hanya log aktivitas on-chain
(check-in harian + catatan klaim radar) yang gerbangnya adalah kepemilikan
Agent ID.

## File

| File | Isi |
|---|---|
| `AgentRadar.sol` | Kontrak utama + interface `IERC721Minimal` |
| `MockAgentId.sol` | Mock registry Agent ID — **TESTNET/TEST SAJA, jangan pernah deploy ke mainnet** |
| `test/AgentRadar.t.sol` | 19 unit test Foundry |
| `abi.json` | ABI hasil compile `AgentRadar` |

## Desain

- **Tanpa owner, tanpa admin, tanpa pauser, tanpa upgrade — sepenuhnya immutable.**
- **Tanpa transfer nilai, tanpa approval, tanpa backdoor.**
- Gerbang tulis: `balanceOf(msg.sender) > 0` di registry Agent ID resmi
  (SPACE ID, ERC-721 non-transferable). Tidak ada alamat yang di-hardcode
  sebagai pengecualian — termasuk deployer.
- Alamat registry diset sekali di constructor sebagai `immutable`:
  - Mainnet (chain 56): `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`
  - Testnet (chain 97): registry resmi tidak ada di testnet, jadi deploy
    memakai `MockAgentId` sebagai stand-in (lihat `script/Deploy.s.sol`).

## Fungsi

### Tulis (hanya holder Agent ID)

- `checkIn()` — check-in harian, maksimal 1x per 24 jam per alamat
  (cooldown on-chain `CHECKIN_COOLDOWN = 1 days`). Emit `CheckIn(holder, timestamp)`.
- `claimRadar(uint256 mintId)` — mencatat klaim item radar `mintId`
  (ID dari daftar kurasi off-chain di frontend; **tidak ada validasi
  on-chain terhadap mint itu**). Satu klaim per `(holder, mintId)`; klaim
  ganda revert `AlreadyClaimed`. Emit `RadarClaim(holder, mintId, timestamp)`.

### Baca

- `hasAgentId(address) → bool`
- `getCheckInCount(address) → uint256`
- `getClaimCount(address) → uint256`
- `lastCheckIn(address) → uint256` (getter mapping publik)
- `hasClaimed(address, uint256) → bool` (getter mapping publik)
- `agentIdRegistry() → address`, `CHECKIN_COOLDOWN() → 86400`

### Error

- `NotAgentIdHolder()` — pemanggil tidak pegang Agent ID.
- `CheckInCooldownActive(uint256 nextAllowedAt)` — check-in sebelum 24 jam berlalu.
- `AlreadyClaimed(uint256 mintId)` — pasangan (holder, mintId) sudah diklaim.

## Tooling

Foundry 1.10.0 (`forge`, `cast`), solc 0.8.24, optimizer on (200 runs),
EVM Cancun. Konfigurasi: `foundry.toml` di root repo.

```bash
forge build
forge test            # 19 test, semua harus PASS sebelum deploy
forge test --gas-report
```

## Gas (ukur lokal, `forge test --gas-report`)

| Operasi | Gas |
|---|---|
| Deploy `AgentRadar` | 412.092 |
| Deploy `MockAgentId` (testnet saja) | 122.259 |
| `checkIn` pertama / berikutnya | 72.600 / 26.640 |
| `claimRadar` pertama / berikutnya | 73.512 / 26.943 |

Estimasi biaya mainnet (deploy 412.092 gas): 0,05 gwei → 0,0000206 BNB;
1 gwei → 0,000412 BNB; 3 gwei → 0,001236 BNB; 5 gwei → 0,002060 BNB.
Lihat `docs/contract-test-report.md` dan `docs/deploy-mainnet-README.md`.
