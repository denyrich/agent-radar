/* AgentRadar — frontend static, tanpa build step.
 *
 * KEAMANAN (aturan hackathon, jangan dilanggar):
 * - TIDAK ADA input private key / seed phrase / pairing code / API secret.
 * - TIDAK ADA QR login. TIDAK ADA auto-kirim transaksi. TIDAK ADA token approval.
 * - Setiap transaksi hanya terjadi setelah user menyetujuinya sendiri di wallet.
 * - Kontrak AgentRadar TIDAK memindahkan aset: tidak ada fungsi payable/transfer.
 */

"use strict";

/* ================= CONFIG ================= */

// Deploy BSC mainnet (chain 56), 2026-12-09.
const CONTRACT_ADDRESS = "0x930270c7741c1f6758cacdc1838c5ea7adb02e0f";

// Blok deploy kontrak (untuk leaderboard).
const DEPLOY_BLOCK = 138261977;

// Registry Agent ID resmi (SPACE ID, ERC-721, non-transferable) — BSC mainnet.
const REGISTRY_ADDRESS = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const BSC_CHAIN_ID = 56;
const BSC_CHAIN_ID_HEX = "0x38";

// RPC publik hanya untuk baca (read-only). Tidak ada kunci/secret di sini.
const PUBLIC_RPC_URL = "https://bsc-dataseed.binance.org/";

// ABI kontrak AgentRadar (salinan dari contracts/abi.json).
const AGENT_RADAR_ABI = [
  { type: "function", name: "CHECKIN_COOLDOWN", inputs: [], outputs: [{ name: "", type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "agentIdRegistry", inputs: [], outputs: [{ name: "", type: "address" }], stateMutability: "view" },
  { type: "function", name: "checkIn", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "checkInCount", inputs: [{ name: "holder", type: "address" }], outputs: [{ name: "count", type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "claimCount", inputs: [{ name: "holder", type: "address" }], outputs: [{ name: "count", type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "claimRadar", inputs: [{ name: "mintId", type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "getCheckInCount", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "getClaimCount", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }], stateMutability: "view" },
  { type: "function", name: "hasAgentId", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "bool" }], stateMutability: "view" },
  { type: "function", name: "hasClaimed", inputs: [{ name: "holder", type: "address" }, { name: "mintId", type: "uint256" }], outputs: [{ name: "claimed", type: "bool" }], stateMutability: "view" },
  { type: "function", name: "lastCheckIn", inputs: [{ name: "holder", type: "address" }], outputs: [{ name: "timestamp", type: "uint256" }], stateMutability: "view" },
  { type: "event", name: "CheckIn", inputs: [{ name: "holder", type: "address", indexed: true }, { name: "timestamp", type: "uint256", indexed: false }], anonymous: false },
  { type: "event", name: "RadarClaim", inputs: [{ name: "holder", type: "address", indexed: true }, { name: "mintId", type: "uint256", indexed: true }, { name: "timestamp", type: "uint256", indexed: false }], anonymous: false },
  { type: "error", name: "AlreadyClaimed", inputs: [{ name: "mintId", type: "uint256" }] },
  { type: "error", name: "CheckInCooldownActive", inputs: [{ name: "nextAllowedAt", type: "uint256" }] },
  { type: "error", name: "NotAgentIdHolder", inputs: [] }
];

// Minimal ABI registry Agent ID (hanya balanceOf).
const REGISTRY_ABI = ["function balanceOf(address owner) view returns (uint256)"];

/* ================= DAFTAR RADAR (statis, contoh kurasi awal) ================= */
// ID di sini = mintId yang dicatat on-chain lewat claimRadar(mintId).
// Daftar ini CONTOH kurasi awal — status mint bisa berubah; selalu verifikasi
// di situs proyek sebelum klaim. Klaim di AgentRadar hanya mencatat di kontrak;
// NFT-nya tetap di-mint di situs proyek masing-masing.
const RADAR_ITEMS = [
  { id: 1, name: "Agent Cash — Free Print", site: "https://cashpress.us/ore-press", desc: "Print token CASH gratis (jatah pertama) untuk pemegang Agent ID di BSC." },
  { id: 2, name: "VIRTUAL — AI Virtual", site: "https://aivirtual.fun", desc: "Mint token VIRTUAL gratis di BSC; pool dibuka setelah target share tercapai." },
  { id: 3, name: "DROID", site: "https://droidbnb.vercel.app", desc: "Klaim token DROID gratis di BSC; non-transferable sampai pool dibuka." },
  { id: 4, name: "PXIO Miners", site: "https://pxio.fun", desc: "Mint miner NFT gratis (pool terbatas) di BSC; hasil mining berupa token PXIO." },
  { id: 5, name: "Pokechain", site: "https://pokechain.trade", desc: "Mint pertama gratis di BSC; mint berikutnya berbayar — hanya yang gratis yang masuk radar ini." }
];

/* ================= STATE ================= */
let browserProvider = null;
let signer = null;
let account = null;
let isHolder = false;
let readProvider = null;

const $ = (id) => document.getElementById(id);

function shortAddr(addr) {
  return addr ? addr.slice(0, 6) + "…" + addr.slice(-4) : "";
}

function fmtTime(ts) {
  if (!ts || Number(ts) === 0) return "belum pernah";
  return new Date(Number(ts) * 1000).toLocaleString("id-ID");
}

function getReadProvider() {
  if (!readProvider) readProvider = new ethers.JsonRpcProvider(PUBLIC_RPC_URL);
  return readProvider;
}

function getRadarReadContract() {
  if (!CONTRACT_ADDRESS) return null;
  return new ethers.Contract(CONTRACT_ADDRESS, AGENT_RADAR_ABI, getReadProvider());
}

async function getRadarWriteContract() {
  if (!CONTRACT_ADDRESS) return null;
  if (!browserProvider) throw new Error("Wallet belum terhubung.");
  return new ethers.Contract(CONTRACT_ADDRESS, AGENT_RADAR_ABI, await browserProvider.getSigner());
}

/* ================= WALLET ================= */
async function connectWallet() {
  const statusEl = $("wallet-status");
  if (typeof window.ethereum === "undefined") {
    statusEl.textContent = "Tidak ada wallet browser yang terdeteksi. Pasang wallet (mis. MetaMask) lalu muat ulang halaman.";
    return;
  }
  try {
    browserProvider = new ethers.BrowserProvider(window.ethereum);
    const accounts = await browserProvider.send("eth_requestAccounts", []);
    account = accounts[0];
    signer = await browserProvider.getSigner();
    statusEl.textContent = "Terhubung: " + account;
    await refreshNetwork();
    await refreshHolderStatus();
    await refreshMyStats();
    renderRadarList();
  } catch (err) {
    statusEl.textContent = "Koneksi dibatalkan atau gagal: " + shortError(err);
  }
}

async function refreshNetwork() {
  const netEl = $("network-status");
  const switchBtn = $("btn-switch-network");
  if (!browserProvider) return;
  try {
    const net = await browserProvider.getNetwork();
    if (Number(net.chainId) === BSC_CHAIN_ID) {
      netEl.textContent = "Jaringan: BSC Mainnet (chain 56) ✓";
      switchBtn.hidden = true;
    } else {
      netEl.textContent = "Jaringan: chain " + net.chainId + " — untuk transaksi AgentRadar, pindah ke BSC Mainnet (56).";
      switchBtn.hidden = false;
    }
  } catch (err) {
    netEl.textContent = "Tidak bisa membaca jaringan: " + shortError(err);
  }
}

async function switchNetwork() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BSC_CHAIN_ID_HEX }]
    });
    await refreshNetwork();
  } catch (err) {
    // 4902 = chain belum ditambahkan di wallet pengguna.
    if (err && err.code === 4902) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: BSC_CHAIN_ID_HEX,
            chainName: "BNB Smart Chain Mainnet",
            nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
            rpcUrls: ["https://bsc-dataseed.binance.org/"],
            blockExplorerUrls: ["https://bscscan.com"]
          }]
        });
        await refreshNetwork();
      } catch (e2) {
        $("network-status").textContent = "Gagal menambah jaringan BSC: " + shortError(e2);
      }
    } else {
      $("network-status").textContent = "Gagal pindah jaringan: " + shortError(err);
    }
  }
}

/* ================= STATUS HOLDER ================= */
async function refreshHolderStatus() {
  const statusEl = $("holder-status");
  const detailEl = $("holder-detail");
  if (!account) {
    statusEl.textContent = "Hubungkan wallet untuk memeriksa status Agent ID kamu.";
    detailEl.textContent = "";
    isHolder = false;
    return;
  }
  try {
    const registry = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, getReadProvider());
    const bal = await registry.balanceOf(account);
    isHolder = bal > 0n;
    if (isHolder) {
      statusEl.textContent = "Ya — kamu pemegang Agent ID (" + bal.toString() + " ID). Kamu bisa check-in dan mencatat klaim.";
    } else {
      statusEl.textContent = "Tidak — alamat ini belum memegang Agent ID. Check-in dan klaim hanya untuk pemegang Agent ID.";
    }
    detailEl.textContent = "Dicek dari registry resmi untuk alamat " + shortAddr(account) + ".";
  } catch (err) {
    statusEl.textContent = "Gagal memeriksa status Agent ID: " + shortError(err);
    detailEl.textContent = "";
    isHolder = false;
  }
  updateActionButtons();
}

async function refreshMyStats() {
  const statsEl = $("checkin-stats");
  const contract = getRadarReadContract();
  if (!account) { statsEl.textContent = ""; return; }
  if (!contract) {
    statsEl.textContent = "Kontrak AgentRadar belum di-deploy — statistik on-chain akan muncul setelah CONTRACT_ADDRESS diisi.";
    return;
  }
  try {
    const [ci, cl, last] = await Promise.all([
      contract.getCheckInCount(account),
      contract.getClaimCount(account),
      contract.lastCheckIn(account)
    ]);
    const cooldown = await contract.CHECKIN_COOLDOWN();
    const next = Number(last) + Number(cooldown);
    const now = Math.floor(Date.now() / 1000);
    let nextText = "kamu bisa check-in sekarang.";
    if (Number(last) !== 0 && now < next) {
      nextText = "check-in berikutnya: " + fmtTime(next) + ".";
    }
    statsEl.textContent =
      "Check-in kamu: " + ci.toString() + "x • Klaim radar: " + cl.toString() +
      " • Check-in terakhir: " + fmtTime(last) + " • " + nextText;
  } catch (err) {
    statsEl.textContent = "Gagal membaca statistik: " + shortError(err);
  }
  updateActionButtons();
}

function updateActionButtons() {
  const checkinBtn = $("btn-checkin");
  if (!CONTRACT_ADDRESS) {
    checkinBtn.disabled = true;
    checkinBtn.textContent = "Check-In (kontrak belum di-deploy)";
    return;
  }
  checkinBtn.disabled = !(account && isHolder);
  checkinBtn.textContent = "Check-In";
  renderRadarList();
}

/* ================= CHECK-IN ================= */
async function doCheckIn() {
  const statusEl = $("checkin-status");
  statusEl.className = "status";
  if (!CONTRACT_ADDRESS) { statusEl.textContent = "Kontrak belum di-deploy."; return; }
  if (!account || !isHolder) { statusEl.textContent = "Hanya pemegang Agent ID yang bisa check-in."; return; }
  const btn = $("btn-checkin");
  btn.disabled = true;
  statusEl.textContent = "Menunggu konfirmasi kamu di wallet…";
  try {
    const contract = await getRadarWriteContract();
    const tx = await contract.checkIn();
    statusEl.textContent = "Transaksi dikirim (" + tx.hash + "). Menunggu konfirmasi…";
    const receipt = await tx.wait();
    if (receipt.status === 1) {
      statusEl.className = "status ok";
      statusEl.textContent = "Check-in berhasil ✓ Tx: " + receipt.hash;
    } else {
      statusEl.className = "status err";
      statusEl.textContent = "Transaksi gagal di-chain (status 0). Tx: " + receipt.hash;
    }
  } catch (err) {
    statusEl.className = "status err";
    statusEl.textContent = "Check-in gagal: " + shortError(err);
  } finally {
    btn.disabled = false;
    await refreshMyStats();
    await loadLeaderboard();
  }
}

/* ================= RADAR LIST + KLAIM ================= */
function renderRadarList() {
  const listEl = $("radar-list");
  listEl.innerHTML = "";
  for (const item of RADAR_ITEMS) {
    const li = document.createElement("li");
    const title = document.createElement("h3");
    title.textContent = item.name;
    const desc = document.createElement("p");
    desc.textContent = item.desc;
    const link = document.createElement("p");
    const a = document.createElement("a");
    a.href = item.site;
    a.target = "_blank";
    a.rel = "noopener";
    a.className = "site-link";
    a.textContent = item.site;
    link.appendChild(a);
    const tag = document.createElement("p");
    tag.className = "muted small";
    tag.textContent = "Contoh kurasi awal • ID radar: " + item.id;
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.textContent = "Klaim (catat di kontrak)";
    btn.dataset.mintId = String(item.id);
    btn.addEventListener("click", () => doClaim(item.id, btn));
    // Tombol nonaktif sampai kontrak ada + wallet terhubung + holder.
    btn.disabled = !(CONTRACT_ADDRESS && account && isHolder);
    const status = document.createElement("p");
    status.className = "status";
    status.id = "claim-status-" + item.id;
    li.append(title, desc, link, tag, btn, status);
    listEl.appendChild(li);
  }
  // Refresh status "sudah diklaim" per item (async, tanpa memblokir render).
  refreshClaimedStates();
}

async function refreshClaimedStates() {
  const contract = getRadarReadContract();
  if (!contract || !account) return;
  for (const item of RADAR_ITEMS) {
    try {
      const claimed = await contract.hasClaimed(account, item.id);
      const statusEl = $("claim-status-" + item.id);
      const btn = document.querySelector('button[data-mint-id="' + item.id + '"]');
      if (claimed) {
        if (statusEl) statusEl.textContent = "Sudah kamu klaim ✓ (tercatat on-chain).";
        if (btn) { btn.disabled = true; btn.textContent = "Sudah Diklaim"; }
      }
    } catch (err) {
      // Biarkan tombol tetap bisa dicoba; error baca bukan alasan memblokir.
    }
  }
}

async function doClaim(mintId, btn) {
  const statusEl = $("claim-status-" + mintId);
  if (!CONTRACT_ADDRESS) return;
  if (!account || !isHolder) {
    if (statusEl) statusEl.textContent = "Hanya pemegang Agent ID yang bisa mencatat klaim.";
    return;
  }
  btn.disabled = true;
  if (statusEl) { statusEl.className = "status"; statusEl.textContent = "Menunggu konfirmasi kamu di wallet…"; }
  try {
    const contract = await getRadarWriteContract();
    const tx = await contract.claimRadar(mintId);
    if (statusEl) statusEl.textContent = "Transaksi dikirim (" + tx.hash + "). Menunggu konfirmasi…";
    const receipt = await tx.wait();
    if (receipt.status === 1) {
      if (statusEl) { statusEl.className = "status ok"; statusEl.textContent = "Klaim tercatat ✓ Tx: " + receipt.hash; }
      btn.textContent = "Sudah Diklaim";
    } else {
      if (statusEl) { statusEl.className = "status err"; statusEl.textContent = "Transaksi gagal di-chain (status 0). Tx: " + receipt.hash; }
      btn.disabled = false;
    }
  } catch (err) {
    if (statusEl) { statusEl.className = "status err"; statusEl.textContent = "Klaim gagal: " + shortError(err); }
    btn.disabled = false;
  } finally {
    await refreshMyStats();
    await loadLeaderboard();
  }
}

/* ================= LEADERBOARD ================= */
async function loadLeaderboard() {
  const bodyEl = $("leaderboard-body");
  const noteEl = $("leaderboard-note");
  const infoEl = $("leaderboard-info");
  const contract = getRadarReadContract();
  if (!contract) {
    infoEl.textContent = "Kontrak AgentRadar belum di-deploy — leaderboard akan muncul setelah CONTRACT_ADDRESS diisi.";
    bodyEl.innerHTML = '<tr><td colspan="4" class="muted">Kontrak belum di-deploy.</td></tr>';
    noteEl.textContent = "";
    return;
  }
  bodyEl.innerHTML = '<tr><td colspan="4" class="muted">Memuat…</td></tr>';
  try {
    const provider = getReadProvider();
    const latest = await provider.getBlockNumber();
    const chunk = 9000; // di bawah batas eth_getLogs kebanyakan RPC publik
    const windowBlocks = 50000; // ~42 jam terakhir di BSC
    const from = DEPLOY_BLOCK > 0 ? DEPLOY_BLOCK : Math.max(0, latest - windowBlocks);
    const counts = new Map(); // addr -> {checkins, claims}
    const add = (addr, key) => {
      const row = counts.get(addr) || { checkins: 0, claims: 0 };
      row[key] += 1;
      counts.set(addr, row);
    };
    for (let start = from; start <= latest; start += chunk) {
      const end = Math.min(start + chunk - 1, latest);
      try {
        const [cis, cls] = await Promise.all([
          contract.queryFilter(contract.filters.CheckIn(), start, end),
          contract.queryFilter(contract.filters.RadarClaim(), start, end)
        ]);
        for (const e of cis) add(e.args.holder.toLowerCase(), "checkins");
        for (const e of cls) add(e.args.holder.toLowerCase(), "claims");
      } catch (err) {
        // Satu chunk gagal (mis. batas RPC) — lanjut dengan data yang ada.
        noteEl.textContent = "Sebagian data event tidak terbaca (batas RPC). Data yang tampil mungkin belum lengkap.";
      }
    }
    const rows = [...counts.entries()]
      .map(([addr, c]) => ({ addr, ...c }))
      .sort((a, b) => (b.checkins + b.claims) - (a.checkins + a.claims) || b.checkins - a.checkins)
      .slice(0, 10);
    if (rows.length === 0) {
      bodyEl.innerHTML = '<tr><td colspan="4" class="muted">Belum ada check-in atau klaim pada jendela blok ini.</td></tr>';
    } else {
      bodyEl.innerHTML = "";
      rows.forEach((r, i) => {
        const tr = document.createElement("tr");
        const rank = document.createElement("td"); rank.textContent = String(i + 1);
        const addr = document.createElement("td");
        const a = document.createElement("a");
        a.href = "https://bscscan.com/address/" + r.addr;
        a.target = "_blank"; a.rel = "noopener";
        a.textContent = shortAddr(r.addr);
        addr.appendChild(a);
        const ci = document.createElement("td"); ci.className = "num"; ci.textContent = String(r.checkins);
        const cl = document.createElement("td"); cl.className = "num"; cl.textContent = String(r.claims);
        tr.append(rank, addr, ci, cl);
        bodyEl.appendChild(tr);
      });
    }
    infoEl.textContent = "Dibaca dari event CheckIn dan RadarClaim di kontrak AgentRadar.";
    if (!noteEl.textContent) {
      noteEl.textContent = "Jendela data: blok " + from.toLocaleString("id-ID") + "–" + latest.toLocaleString("id-ID") +
        (DEPLOY_BLOCK > 0 ? " (sejak deploy)." : " (~42 jam terakhir).");
    }
  } catch (err) {
    bodyEl.innerHTML = '<tr><td colspan="4" class="muted">Gagal memuat leaderboard: ' + escapeHtml(shortError(err)) + "</td></tr>";
  }
}

/* ================= UTIL ================= */
function shortError(err) {
  if (!err) return "error tidak diketahui";
  if (typeof err === "string") return err.slice(0, 200);
  // Ethers v6: alasan revert sering ada di err.reason / err.info / err.shortMessage.
  const msg = err.shortMessage || err.reason || err.message || String(err);
  return String(msg).slice(0, 200);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ================= INIT ================= */
document.addEventListener("DOMContentLoaded", () => {
  $("btn-connect").addEventListener("click", connectWallet);
  $("btn-switch-network").addEventListener("click", switchNetwork);
  $("btn-checkin").addEventListener("click", doCheckIn);
  $("btn-refresh-board").addEventListener("click", loadLeaderboard);

  // Catatan kontrak di footer.
  $("contract-note").textContent = CONTRACT_ADDRESS
    ? "Kontrak AgentRadar: " + CONTRACT_ADDRESS + " (BSC Mainnet)"
    : "Kontrak AgentRadar belum di-deploy. Isi CONTRACT_ADDRESS di app.js setelah deploy.";

  // Auto-refresh saat user ganti akun/jaringan di wallet.
  if (typeof window.ethereum !== "undefined") {
    window.ethereum.on("accountsChanged", () => window.location.reload());
    window.ethereum.on("chainChanged", () => window.location.reload());
  }

  renderRadarList();
  loadLeaderboard();
  updateActionButtons();
});
