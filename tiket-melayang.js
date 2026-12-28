// tiket-melayang.js — penghitung tiket unduhan yang mengambang di pojok kanan bawah.
// Tampil di beranda dan halaman detail untuk akun login biasa (Premium, Admin, dan Owner tidak memakai tiket).
// Angkanya mengikuti database secara langsung, jadi berubah sendiri setelah unduhan atau GATE.
import { auth, db, onAuthStateChanged, ambilRole } from "./auth.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";
import { ambilTierPublik } from "./premium-ui.js";

const TIKET_AWAL = 3; // akun yang belum pernah mengunduh belum punya data tiket di server
let kotak = null;
let angkaEl = null;
let berhenti = null;
let uidAktif = null;

function buatKotak() {
  if (kotak) return;
  kotak = document.createElement("div");
  kotak.className = "tiket-melayang";
  kotak.setAttribute("role", "status");
  const ikon = document.createElement("span");
  ikon.className = "tiket-ikon";
  ikon.setAttribute("aria-hidden", "true");
  ikon.textContent = "🎫";
  angkaEl = document.createElement("span");
  angkaEl.className = "tiket-angka";
  kotak.append(ikon, angkaEl);
  document.body.appendChild(kotak);
}

function hapusKotak() {
  if (berhenti) { berhenti(); berhenti = null; }
  if (kotak) { kotak.remove(); kotak = null; angkaEl = null; }
}

function tampil(n) {
  buatKotak();
  const lama = angkaEl.textContent;
  angkaEl.textContent = String(n);
  kotak.classList.toggle("habis", n <= 0);
  const teks = "Tiket unduhan: " + n + (n <= 0 ? ". Selesaikan GATE untuk mendapat 2 tiket." : "");
  kotak.title = teks;
  kotak.setAttribute("aria-label", teks);
  if (lama !== "" && lama !== String(n)) {
    kotak.classList.remove("berubah");
    void kotak.offsetWidth;
    kotak.classList.add("berubah");
  }
}

async function layani(user) {
  if (!user) { hapusKotak(); uidAktif = null; return; }
  if (uidAktif === user.uid) return;
  hapusKotak();
  uidAktif = user.uid;
  try {
    const [peta, role] = await Promise.all([ambilTierPublik(), ambilRole(user)]);
    if (uidAktif !== user.uid) return; // pengguna berganti selagi menunggu
    if (peta.has(user.uid) || role === "admin" || role === "owner") return;
    berhenti = onValue(ref(db, "tiket/" + user.uid), (snap) => {
      const v = snap.val();
      tampil(v && typeof v.jumlah === "number" ? v.jumlah : TIKET_AWAL);
    }, () => hapusKotak());
  } catch (error) {
    console.warn("Penghitung tiket tidak dimuat:", error);
    hapusKotak();
  }
}

onAuthStateChanged(auth, layani);
