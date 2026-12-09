# AgentRadar — Frontend

Situs statis (tanpa build step, tanpa framework) untuk entry **Binance Agent ID Hackathon**
— radar free mint di BNB Smart Chain khusus pemegang Agent ID.

> **Bukan trading. Tidak menjanjikan return, profit, atau passive income.**
> Situs ini tidak pernah meminta seed phrase, private key, pairing code, atau API secret.
> Tidak ada QR login, tidak ada auto-kirim transaksi, tidak ada token approval.
> Semua transaksi hanya terjadi setelah pengguna menyetujuinya sendiri di wallet mereka.

## File

| File | Isi |
|---|---|
| `index.html` | Struktur halaman + copy disclaimer |
| `app.js` | Semua logika (config, connect wallet, holder check, check-in, klaim, leaderboard) |
| `style.css` | Gaya (dark, responsif, tanpa font eksternal) |

Satu-satunya dependensi eksternal: **Ethers.js v6.13.0** dari CDN yang dipin
(`https://cdn.jsdelivr.net/npm/ethers@6.13.0/dist/ethers.umd.min.js`).

## Menjalankan lokal

```bash
cd frontend
python3 -m http.server 8080
# buka http://localhost:8080
```

## Konfigurasi (di `app.js`, bagian CONFIG)

- `CONTRACT_ADDRESS` — kontrak AgentRadar di BSC mainnet:
  `0x930270c7741c1f6758cacdc1838c5ea7adb02e0f`.
- `DEPLOY_BLOCK` — `138261977`.
- `REGISTRY_ADDRESS` — registry Agent ID resmi (SPACE ID, ERC-721):
  `0x60b9262456de011f7d15a54cdd8c48baaa8b022f` (BSC mainnet, chain 56).
- `PUBLIC_RPC_URL` — RPC publik hanya untuk baca.

## Fitur

1. **Connect Wallet** — `window.ethereum`, `eth_requestAccounts`; cek + tombol pindah
   ke BSC Mainnet (chain 56) bila jaringan salah.
2. **Status Agent ID** — `balanceOf` di registry resmi; tampil ya/tidak.
3. **Check-In Harian** — memanggil `checkIn()` di kontrak (cooldown 24 jam on-chain);
   menampilkan jumlah check-in, klaim, dan waktu check-in berikutnya.
4. **Radar Free Mint** — daftar statis kurasi awal (5 contoh, berlabel jelas
   "contoh kurasi awal"); tombol **Klaim** memanggil `claimRadar(mintId)` yang hanya
   mencatat klaim di kontrak — NFT-nya tetap di-mint di situs proyek masing-masing.
5. **Leaderboard** — membaca event `CheckIn` / `RadarClaim` via `eth_getLogs`
   (chunk 9.000 blok, jendela ~50.000 blok terakhir), top 10 alamat.

## Yang masih kurang (di luar frontend)

- [x] Deploy kontrak `AgentRadar` ke BSC mainnet
- [ ] Verifikasi source di BscScan
- [x] Isi `CONTRACT_ADDRESS` (dan `DEPLOY_BLOCK`) di `app.js`
- [ ] Hosting + domain untuk website proyek (dibutuhkan saat submit hackathon)
- [ ] Submit via form survey Binance sebelum **9 Des 2026 15:00 WIB**
- [ ] Distribusi: ≥30 alamat pemegang Agent ID berinteraksi (syarat Innovation Award)
