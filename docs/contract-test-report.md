# Contract Test Report — AgentRadar

Tanggal: 2026-11-23 ~22:40 WIB
Repo: `~/workspace/binance-hackathon-agent-radar/`
Kontrak: `contracts/AgentRadar.sol` (Solidity 0.8.24, Foundry 1.10.0, solc 0.8.24, optimizer 200 runs, EVM Cancun)

## 1. Hasil unit test — 19/19 PASS ✅

Perintah: `forge test` (dari root repo)

| Test | Hasil |
|---|---|
| `test_RegistryAddressStored` | PASS |
| `test_HasAgentIdView` | PASS |
| `test_ConstructorRevertsOnZeroRegistry` | PASS |
| `test_NonHolderCheckInReverts` | PASS |
| `test_NonHolderClaimRadarReverts` | PASS |
| `test_NonHolderCannotClaimEvenAfterHolderClaims` | PASS |
| `test_HolderCheckInSucceeds` (event `CheckIn` benar) | PASS |
| `test_CheckInDoesNotAffectOtherHolders` | PASS |
| `test_SecondCheckInWithin24hReverts` (`CheckInCooldownActive`) | PASS |
| `test_CheckInOneSecondBeforeCooldownEndsReverts` | PASS |
| `test_CheckInAfterExactly24hSucceeds` | PASS |
| `test_CheckInAfter25hSucceeds` | PASS |
| `test_HolderClaimRadarSucceeds` (event `RadarClaim` benar) | PASS |
| `test_ClaimDifferentMintIdsSucceeds` | PASS |
| `test_ClaimSameMintIdByDifferentHolderSucceeds` | PASS |
| `test_DoubleClaimSameMintIdReverts` (`AlreadyClaimed`) | PASS |
| `test_DoubleClaimRevertsEvenAfterOtherClaims` | PASS |
| `test_ContractHasNoPayableFallback` (kirim BNB ke kontrak gagal) | PASS |
| `test_MintIdZeroIsAcceptedAsPlainRecord` | PASS |

Satu kegagalan awal adalah **bug di test, bukan di kontrak**
(`vm.prank` terhabiskan oleh view call di dalam argumen `expectRevert`);
diperbaiki, lalu 19/19 PASS. Build hanya menyisakan lint warning
(`block.timestamp` — memang inti dari cooldown 24 jam).

Cakupan yang diminta tugas, semua teruji: gating non-holder ditolak,
cooldown check-in 24 jam (termasuk batas 1 detik sebelum dan tepat 24 jam),
klaim ganda ditolak, event ter-emit dengan argumen benar.

## 2. Gas (ukur lokal, `forge test --gas-report`)

| Operasi | Gas |
|---|---|
| Deploy `AgentRadar` | **412.092** |
| Deploy `MockAgentId` (testnet saja) | 122.259 |
| `checkIn` — pertama / berikutnya | 72.600 / 26.640 |
| `claimRadar` — pertama / berikutnya | 73.512 / 26.943 |

## 3. Estimasi biaya mainnet (chain 56)

Deploy = 412.092 gas. Harga gas BSC saat cek (23 Nov 2026, dari tracker
publik): live ~0,05 gwei; rata-rata harian 22 Nov 1,745 gwei (BscScan via
ycharts). Estimasi deploy:

| Gas price | Biaya deploy |
|---|---|
| 0,05 gwei (live saat cek) | 0,0000206 BNB |
| 1 gwei | 0,000412 BNB |
| 3 gwei | 0,001236 BNB |
| 5 gwei | 0,002060 BNB |
| 10 gwei | 0,004121 BNB |

**Bukan blocker:** saldo wallet Deny terakhir tercatat ~0,00776 BNB —
deploy muat bahkan di 10 gwei (0,004121 BNB). Cek ulang saldo + gas price
live saat deploy; estimasi ini bukan quote.

Biaya per panggilan user di mainnet (3 gwei): `checkIn` pertama
0,000218 BNB, berikutnya 0,000080 BNB; `claimRadar` pertama 0,000221 BNB,
berikutnya 0,000081 BNB. Di 0,05 gwei, ~60x lebih murah.

## 4. Testnet (chain 97) — ⛔ BELUM LIVE, blocker approval

**Status: kontrak + test selesai, TAPI deploy testnet belum jalan.**

Yang sudah siap:
- Keypair testnet BARU (khusus testnet, dibuat dengan `cast wallet new`,
  tidak memakai key Deny atau key dari file user mana pun):
  - Alamat: `0x1D0234f60E935dcF07BCF6604d0687e7bAb7D575`
  - Private key tersimpan di `~/.agent-radar-testnet.key.json` (mode 600,
    di luar repo). **Jangan pernah dipakai di mainnet.**
  - Saldo tBNB: belum terverifikasi (lihat blocker di bawah).
- Deploy script: `script/Deploy.s.sol` — di testnet deploy `MockAgentId`,
  mint 1 mock Agent ID ke deployer, lalu deploy `AgentRadar` ke mock itu.

**Blocker:** percobaan cek saldo tBNB via RPC testnet
(`cast balance` ke `https://data-seed-prebsc-1-s1.bnbchain.org:8545`)
timed out setelah ~45 detik dan approval untuk aksi itu tidak dijawab
tepat waktu, jadi sesuai instruksi langkah itu TIDAK diulangi. Akibatnya
yang masih tertunda dan butuh langkah dari koordinator / agen utama:

1. **Approval / akses RPC testnet** — ulangi cek saldo + deploy dengan
   akses jaringan yang sudah disetujui.
2. **Faucet tBNB** — klaim untuk `0x1D0234f60E935dcF07BCF6604d0687e7bAb7D575`
   di https://testnet.bnbchain.org/faucet-smart (1x per 24 jam; halaman
   faucet berat-JS, form klaim tidak terbaca lewat fetch teks — kemungkinan
   butuh browser/captcha). Alternatif yang tercantum di halaman itu:
   faucet QuickNode dan Chainstack.
3. **Deploy testnet + verifikasi BscScan testnet** — setelah ada tBNB:
   `forge script script/Deploy.s.sol --rpc-url bsc_testnet --broadcast`,
   lalu `forge verify-contract` (butuh `BSCSCAN_API_KEY` — akun BscScan
   gratis; belum ada key di sesi ini, `foundry.toml` sudah diwiring
   untuk `api-testnet.bscscan.com`).
4. **Uji on-chain testnet** — `checkIn` + `claimRadar` dari deployer
   (pemegang mock Agent ID), catat tx hash + gas aktual.

Yang dicatat di sini akan dilengkapi setelah langkah 1–4 selesai:
alamat kontrak testnet, tx hash deploy, gas aktual, hasil uji on-chain.

## 5. Mainnet — JANGAN deploy dulu

Mainnet TIDAK di-deploy (sesuai tugas). Script deploy mainnet sudah siap
(`script/Deploy.s.sol`, otomatis pakai registry resmi
`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F` saat chainid 56) — lihat
`docs/deploy-mainnet-README.md`. Deploy mainnet hanya SETELAH persetujuan
Deny.

## 6. Kepatuhan red lines (dari laporan hackathon)

- ✅ Tanpa owner/admin/backdoor — kontrak immutable, tanpa fungsi owner-only.
- ✅ Tanpa transfer nilai, tanpa approval, tanpa payable/fallback.
- ✅ Gate tulis = `balanceOf > 0` di registry resmi; tanpa pengecualian alamat.
- ✅ NatSpec + README menyatakan jelas: BUKAN trading, TIDAK menjanjikan return.
- ✅ Source open (repo + verifikasi BscScan direncanakan), tanpa brand Binance/BNB yang ditiru.
- ✅ Tidak ada pengumpulan seed phrase / private key / API secret.
- ✅ `mintId` off-chain, tanpa validasi on-chain; tanpa manipulasi volume.
