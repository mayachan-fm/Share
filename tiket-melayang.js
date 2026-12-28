// tiket-melayang.js — penghitung tiket unduhan yang mengambang di pojok kanan bawah.
// Tampil di beranda dan halaman detail untuk semua akun login:
// - akun biasa  : angka tiket (mengikuti database langsung).
// - Premium/Admin/Owner : simbol infinity kuning, karena mereka tak memakai tiket.
// Tamu (belum login) tidak melihat kotak ini.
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

// Simbol infinity untuk akun tanpa batas tiket (Premium/Admin/Owner).
// Digambar sebagai SVG agar warnanya bisa diatur (kuning) — emoji ♾️ tidak bisa diwarnai.
const SVG_INFINITY =
  '<svg viewBox="0 0 34 16" width="30" height="14" aria-hidden="true" focusable="false">' +
  '<defs><linearGradient id="grad-tiket-infinity" x1="0" y1="0" x2="1" y2="0">' +
  '<stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f2b234"/>' +
  "</linearGradient></defs>" +
  '<path d="M17 8 C 13 2, 3 2, 3 8 C 3 14, 13 14, 17 8 C 21 2, 31 2, 31 8 C 31 14, 21 14, 17 8 Z" ' +
  'fill="none" stroke="url(#grad-tiket-infinity)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
  "</svg>";

async function tampilTakTerbatas(user) {
  buatKotak();
  kotak.classList.add("tak-terbatas");
  kotak.classList.remove("habis", "berubah");
  angkaEl.innerHTML = SVG_INFINITY;
  const teks = "Tiket unduhan: tak terbatas (Premium/Admin/Owner tidak memakai tiket)";
  kotak.title = teks;
  kotak.setAttribute("aria-label", teks);
}

async function layani(user) {
  if (!user) { hapusKotak(); uidAktif = null; return; }
  if (uidAktif === user.uid) return;
  hapusKotak();
  uidAktif = user.uid;
  try {
    const [peta, role] = await Promise.all([ambilTierPublik(), ambilRole(user)]);
    if (uidAktif !== user.uid) return; // pengguna berganti selagi menunggu
    if (peta.has(user.uid) || role === "admin" || role === "owner") {
      await tampilTakTerbatas(user);
      return;
    }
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
