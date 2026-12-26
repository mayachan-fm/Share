// ==============================================
// FIREBASE AUTH + ROLE — MC ADDON SHARE
// ==============================================
import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithPopup,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  get
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDSVDvod7D4K-JJ4zXJq_HW0woxUzEhmEY",
  authDomain: "mcaddon-6c691.firebaseapp.com",
  databaseURL: "https://mcaddon-6c691-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mcaddon-6c691",
  storageBucket: "mcaddon-6c691.firebasestorage.app",
  messagingSenderId: "769674524186",
  appId: "1:769674524186:web:05e8c5f4e34867980b03a3",
  measurementId: "G-X9Q5VPSPTD"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.warn("Auth persistence:", error);
});

// User biasa tetap memakai username.
// Admin/Owner memakai email Firebase asli.
const DOMAIN_INTERNAL = "@mcaddon-6c691.firebaseapp.com";

export function normalisasiUsername(username) {
  return username.trim();
}

export function validasiUsername(username) {
  return /^[A-Za-z0-9_]{3,20}$/.test(username);
}

export function usernameKeEmail(username) {
  return `${username.toLowerCase()}${DOMAIN_INTERNAL}`;
}

export function emailKeUsername(email) {
  if (!email) return "";
  return email.split("@")[0];
}

// Akun username memakai email internal. Akun Google memakai email asli,
// jadi nama publiknya dibuat dari UID agar email/nama aslinya tidak tampil.
const MARKER_NAMA = "https://mcaddon-6c691.firebaseapp.com/#nama-aman";

export function akunUsername(user) {
  return !!(user && user.email && user.email.endsWith(DOMAIN_INTERNAL));
}

export function punyaGoogle(user) {
  return !!(user && (user.providerData || []).some((p) => p.providerId === "google.com"));
}

export function namaPublik(user) {
  if (!user) return "Pengguna";
  const email = user.email || "";
  if (akunUsername(user)) return emailKeUsername(email);
  if (punyaGoogle(user)) {
    // Nama pilihan disimpan di displayName oleh server dan ditandai lewat photoURL.
    // Selama belum ditandai, displayName bisa saja nama asli dari Google, jadi tidak dipakai.
    const dn = user.displayName || "";
    if (user.photoURL === MARKER_NAMA && /^[A-Za-z0-9_]{3,20}$/.test(dn)) return dn;
    return "Pemain_" + user.uid.slice(0, 6).toLowerCase();
  }
  return emailKeUsername(email) || user.displayName || "Pengguna";
}

// Samakan displayName dengan nama publik supaya server (token) ikut memakai nama aman.
async function pasangNamaPublik(user) {
  const nama = namaPublik(user);
  if (user.displayName !== nama || user.photoURL !== MARKER_NAMA) {
    await updateProfile(user, { displayName: nama, photoURL: MARKER_NAMA });
    await user.getIdToken(true);
  }
}

export async function masukDenganGoogle() {
  const hasil = await signInWithPopup(auth, new GoogleAuthProvider());
  try { await pasangNamaPublik(hasil.user); } catch (error) { console.warn("Nama publik:", error); }
  return hasil.user;
}

export async function tautkanGoogle(user) {
  await linkWithPopup(user, new GoogleAuthProvider());
  try { await pasangNamaPublik(user); } catch (error) { console.warn("Nama publik:", error); }
}

/*
  Struktur role:
  roles/
    UID_USER: "user"
    UID_ADMIN: "admin"
    UID_OWNER: "owner"

  User biasa tidak perlu ditulis ke node roles.
  Jika UID tidak ditemukan, sistem otomatis menganggapnya "user".

  Admin/Owner akan kita daftarkan secara manual melalui Firebase
  pada tahap konfigurasi akun staf.
*/
export async function ambilRole(user) {
  if (!user) return "guest";

  try {
    const snapshot = await get(ref(db, `roles/${user.uid}`));
    const role = snapshot.exists() ? String(snapshot.val()).toLowerCase() : "user";

    if (["user", "admin", "owner"].includes(role)) return role;
    return "user";
  } catch (error) {
    console.error("Gagal membaca role:", error);
    // Fail-safe: jika role gagal dibaca, jangan beri hak istimewa.
    return "user";
  }
}

export function punyaHakAdmin(role) {
  return role === "admin" || role === "owner";
}

export function adalahOwner(role) {
  return role === "owner";
}

// Premium adalah akses tambahan; tidak menggantikan role User/Admin/Owner.
export { ambilDataPremium, statusPremium, apakahPremiumAktif } from "./premium.js";

export {
  app,
  auth,
  db,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
};
