# Deploy Mainnet — AgentRadar (BSC chain 56)

**STATUS: BELUM DI-DEPLOY. Jangan jalankan langkah di bawah ini sebelum
Deny menyetujui secara eksplisit.** Dokumen ini hanya persiapan.

## Prasyarat (cek sebelum deploy)

1. **Persetujuan Deny** untuk deploy mainnet + biaya gasnya.
2. **Saldo wallet Deny** dicek ulang di mainnet. Terakhir tercatat
   ~0,00776 BNB (20 Nov 2026) — estimasi deploy di bawah ini muat di saldo
   itu, tapi verifikasi saldo live sebelum deploy.
3. **Kontrak sudah live + terverifikasi di BSC testnet** (chain 97) dan uji
   on-chain testnet (`checkIn` + `claimRadar`) sudah dicatat di
   `docs/contract-test-report.md`. Saat dokumen ini ditulis, testnet masih
   tertunda (lihat blocker di laporan itu).
4. **BscScan API key** (akun BscScan gratis) untuk verifikasi source —
   simpan sebagai env var `BSCSCAN_API_KEY`, jangan taruh di file/repo.
5. **Private key deploy** = key wallet Deny sendiri (Binance Agentic
   Wallet). **Tidak ada private key di dokumen/repo ini.** Cara key itu
   dipakai saat deploy mengikuti flow aman yang Deny setujui — jangan
   paste private key ke chat/file.

## Yang di-deploy

- Satu kontrak: `AgentRadar` (`contracts/AgentRadar.sol`).
- Constructor arg = registry resmi Agent ID (SPACE ID, ERC-721):
  `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`
  (script otomatis memakai alamat ini saat chainid 56 — JANGAN ubah).
- TIDAK ada mock di mainnet. TIDAK ada kontrak lain.

## Estimasi biaya (bukan quote — cek gas price live saat deploy)

Deploy = **412.092 gas** (diukur lokal, `forge test --gas-report`).

| Gas price | Biaya deploy |
|---|---|
| 0,05 gwei | 0,0000206 BNB |
| 1 gwei | 0,000412 BNB |
| 3 gwei | 0,001236 BNB |
| 5 gwei | 0,002060 BNB |
| 10 gwei | 0,004121 BNB |

Dengan saldo ~0,00776 BNB, deploy muat sampai ~18 gwei. Cek gas price
live (mis. BscScan gas tracker) dan hitung ulang sebelum kirim transaksi.
Sisakan BNB untuk interaksi setelah deploy bila perlu.

## Langkah deploy

```bash
cd ~/workspace/binance-hackathon-agent-radar

# 1. Pastikan build + test bersih
forge build
forge test            # harus 19/19 PASS

# 2. Cek gas price + saldo wallet live (ganti ALAMAT_WALLET)
cast gas-price --rpc-url https://bsc-dataseed.bnbchain.org
cast balance ALAMAT_WALLET --rpc-url https://bsc-dataseed.bnbchain.org

# 3. Dry-run dulu (tanpa broadcast) — pastikan script menunjuk registry resmi
forge script script/Deploy.s.sol:DeployAgentRadar --rpc-url bsc

# 4. Deploy (butuh PRIVATE_KEY sebagai env var; JANGAN commit/echo key)
PRIVATE_KEY="<key deployer>" \
  forge script script/Deploy.s.sol:DeployAgentRadar \
    --rpc-url bsc --broadcast

# 5. Catat alamat kontrak + tx hash deploy dari output, lalu verifikasi
#    source di BscScan (butuh BSCSCAN_API_KEY):
BSCSCAN_API_KEY="<key bscscan>" \
  forge verify-contract ALAMAT_KONTRAK contracts/AgentRadar.sol:AgentRadar \
    --chain 56 \
    --constructor-args $(cast abi-encode "constructor(address)" 0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
```

## Verifikasi setelah deploy (wajib dicatat)

- [ ] Alamat kontrak mainnet + tx hash deploy + gas aktual + biaya BNB aktual
- [ ] Source terverifikasi di BscScan (status "Verified", open-source)
- [ ] `agentIdRegistry()` di kontrak = `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`
- [ ] `hasAgentId(0xc667458829D86Cee86E0D365b33000B8113456E5)` = true (wallet Deny)
- [ ] `checkIn()` dari wallet Deny berhasil 1x, event `CheckIn` ter-emit
- [ ] Semua hasil dicatat di `docs/contract-test-report.md`

## Setelah deploy — pengingat hackathon

- Submit proyek via form resmi Binance sebelum **9 Des 2026 15:00 WIB**,
  dengan alamat kontrak mainnet + link BscScan terverifikasi.
- Innovation Award butuh **≥30 alamat pemegang Agent ID** berinteraksi
  dengan kontrak selama Submission Period — distribusi/promosi adalah
  tanggung jawab Deny (post X, channel Telegram, komunitas).
- Produk ini BUKAN trading dan TIDAK menjanjikan return — jaga klaim itu
  di semua materi promosi (red line = diskualifikasi).
