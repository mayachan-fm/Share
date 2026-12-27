// papan.js — banner sambutan berputar: Selamat Datang -> Papan Peringkat -> Addon Terpopuler.
import { db } from "./auth.js";
import { ref, query, orderByChild, limitToLast, get } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";
import { avatarHtml } from "./avatar.js";

const JEDA_MS = 6000;
const angka = new Intl.NumberFormat("id-ID");
const MEDALI = ["🥇", "🥈", "🥉"];
let urut = [];
let posisi = 0;
let timer = null;
let tertahan = false;

const $ = (id) => document.getElementById(id);
function el(tag, kelas, teks) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks != null) e.textContent = teks;
  return e;
}
const urlAman = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");

function hitungSlide() {
  urut = [...document.querySelectorAll("#sambutan .slide-sambutan")].filter((s) => !s.hidden);
}

function gambarTitik() {
  const wadah = $("titik-sambutan");
  if (!wadah) return;
  if (urut.length < 2) { wadah.textContent = ""; return; }
  // Tombol dibuat ulang hanya bila jumlah slide berubah, supaya hover tidak terganggu.
  if (wadah.children.length !== urut.length) {
    wadah.textContent = "";
    urut.forEach((slide, i) => {
      const t = el("button");
      t.type = "button";
      t.setAttribute("aria-label", "Slide " + (i + 1) + " dari " + urut.length);
      t.addEventListener("click", () => tampil(i, true));
      wadah.appendChild(t);
    });
  }
  [...wadah.children].forEach((t, i) => {
    if (i === posisi) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current");
  });
}

function tampil(i, manual) {
  hitungSlide();
  if (!urut.length) return;
  posisi = ((i % urut.length) + urut.length) % urut.length;
  document.querySelectorAll("#sambutan .slide-sambutan").forEach((s) => {
    const aktif = s === urut[posisi];
    s.classList.toggle("aktif", aktif);
    s.setAttribute("aria-hidden", aktif ? "false" : "true");
    s.inert = !aktif;
  });
  gambarTitik();
  if (manual) mulaiTimer();
}

function mulaiTimer() {
  clearInterval(timer);
  if (urut.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  timer = setInterval(() => {
    const banner = $("sambutan");
    // Berhenti saat kursor di atas banner, jari menyentuh, atau fokus papan ketik (bukan klik mouse).
    const dipakai = tertahan || (banner && (banner.matches(":hover") || banner.querySelector(":focus-visible")));
    if (!dipakai && !document.hidden) tampil(posisi + 1);
  }, JEDA_MS);
}

function pasangInteraksi() {
  const banner = $("sambutan");
  if (!banner) return;
  const tahan = (v) => () => { tertahan = v; };
  banner.addEventListener("mouseenter", tahan(true));
  banner.addEventListener("mouseleave", tahan(false));
  let awalX = null;
  banner.addEventListener("touchstart", (e) => { awalX = e.touches[0].clientX; tertahan = true; }, { passive: true });
  banner.addEventListener("touchend", (e) => {
    tertahan = false;
    if (awalX == null) return;
    const selisih = e.changedTouches[0].clientX - awalX;
    awalX = null;
    if (Math.abs(selisih) > 45) tampil(posisi + (selisih < 0 ? 1 : -1), true);
  }, { passive: true });
}

async function muatPengguna() {
  const slide = $("slide-pengguna");
  const daftar = $("papan-pengguna");
  if (!slide || !daftar) return;
  try {
    const snap = await get(query(ref(db, "xp_rank"), orderByChild("totalXp"), limitToLast(5)));
    const data = [];
    snap.forEach((c) => {
      const v = c.val() || {};
      if (Number(v.totalXp) > 0) data.push({ uid: c.key, ...v });
    });
    data.sort((a, b) => Number(b.totalXp) - Number(a.totalXp));
    daftar.textContent = "";
    data.forEach((u, i) => {
      const li = el("li", "papan-baris" + (i < 3 ? " papan-juara-" + (i + 1) : ""));
      li.appendChild(el("span", "papan-no", MEDALI[i] || String(i + 1)));
      const av = el("span", "papan-avatar");
      av.innerHTML = avatarHtml({ nama: u.nama, uid: u.uid, ukuran: "sm" });
      li.appendChild(av);
      const teks = el("span", "papan-teks");
      teks.appendChild(el("strong", "papan-nama", u.nama || "Pengguna"));
      teks.appendChild(el("small", "papan-info", (u.icon || "") + " " + (u.rank || "Wood") + " · Lv. " + (Number(u.level) || 1)));
      li.appendChild(teks);
      li.appendChild(el("span", "papan-nilai", angka.format(Number(u.totalXp)) + " XP"));
      daftar.appendChild(li);
    });
    slide.hidden = data.length === 0;
  } catch (e) {
    console.warn("Papan peringkat tidak dimuat:", e);
  }
  tampil(posisi);
  mulaiTimer();
}

// Dipanggil script.js setelah katalog dan jumlah unduhan siap.
export function perbaruiAddonPopuler(data) {
  const slide = $("slide-addon");
  const daftar = $("papan-addon");
  if (!slide || !daftar) return;
  const top = Object.values(data || {})
    .filter((i) => i && i.slug && Number(i["jumlah unduh"]) > 0)
    .sort((a, b) => Number(b["jumlah unduh"]) - Number(a["jumlah unduh"]))
    .slice(0, 5);
  daftar.textContent = "";
  top.forEach((item, i) => {
    const li = el("li", "papan-baris" + (i < 3 ? " papan-juara-" + (i + 1) : ""));
    li.appendChild(el("span", "papan-no", MEDALI[i] || String(i + 1)));
    const kosong = () => el("span", "papan-gambar papan-gambar-kosong", "📦");
    const src = urlAman(item["link gambar"]);
    if (src) {
      const gambar = el("img", "papan-gambar");
      gambar.src = src;
      gambar.alt = "";
      gambar.loading = "lazy";
      gambar.referrerPolicy = "no-referrer";
      gambar.addEventListener("error", () => gambar.replaceWith(kosong()));
      li.appendChild(gambar);
    } else {
      li.appendChild(kosong());
    }
    const teks = el("span", "papan-teks");
    const nama = el("strong", "papan-nama");
    const tautan = el("a", null, item["nama file"] || item.slug);
    tautan.href = "detail.html?slug=" + encodeURIComponent(item.slug);
    nama.appendChild(tautan);
    teks.appendChild(nama);
    teks.appendChild(el("small", "papan-info", item["type file"] || "Addon"));
    li.appendChild(teks);
    li.appendChild(el("span", "papan-nilai", "⬇ " + angka.format(Number(item["jumlah unduh"]))));
    daftar.appendChild(li);
  });
  slide.hidden = top.length === 0;
  tampil(posisi);
  mulaiTimer();
}

function mulai() {
  if (!$("sambutan")) return;
  hitungSlide();
  pasangInteraksi();
  muatPengguna();
}
mulai();
