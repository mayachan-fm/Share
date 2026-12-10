// ==============================================
// TOKO KOMUNITAS — etalase produk kreator
// - Katalog publik dibaca dari RTDB: toko_produk
// - Pengajuan kreator ditulis ke: toko_ajuan
// - Transaksi tetap di luar web (WhatsApp / situs penjual)
// - Tidak ada serverless function baru di sini.
// ==============================================
import { auth, db, onAuthStateChanged } from "./auth.js";
import { ref, get, push, set, update } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";

let penggunaToko = null;
let daftarProduk = [];
let filterKategori = "semua";

// ---------- BANTUAN ----------
function escapeToko(teks) {
    return String(teks ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatHarga(angka) {
    const n = Number(angka) || 0;
    return n <= 0 ? "Gratis" : "Rp " + n.toLocaleString("id-ID");
}

function normalisasiWa(nomor) {
    let d = String(nomor || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.startsWith("0")) d = "62" + d.slice(1);
    if (!d.startsWith("62")) d = "62" + d;
    return d;
}

function linkSitus(url) {
    let u = String(url || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    return u;
}

function labelKategoriToko(k) {
    return { skin: "SKIN", addon: "ADDON / MOD", texture: "TEXTURE PACK", peta: "PETA / WORLD", lainnya: "LAINNYA" }[k] || "PRODUK";
}

function tampilkanToast(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("tampil");
    setTimeout(() => el.classList.remove("tampil"), 2500);
}

// ---------- PANEL MENU & VIEW ----------
const ID_VIEW = { katalog: "view-katalog", kreator: "view-kreator", info: "view-penjelasan" };

function tampilkanView(nama) {
    Object.entries(ID_VIEW).forEach(([kunci, id]) => {
        const el = document.getElementById(id);
        if (el) el.hidden = kunci !== nama;
    });
    document.querySelectorAll(".menu-toko-item").forEach((b) => {
        b.classList.toggle("aktif", b.dataset.view === nama);
    });
    const panel = document.getElementById("menu-toko");
    if (panel) panel.hidden = true;
    try { history.replaceState(null, "", nama === "katalog" ? "/toko" : "/toko#" + nama); } catch (_) {}
}

function pasangMenuToko() {
    const tombolMenu = document.getElementById("tombol-menu-toko");
    const panel = document.getElementById("menu-toko");
    tombolMenu?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (panel) panel.hidden = !panel.hidden;
    });
    document.addEventListener("click", (e) => {
        if (panel && !panel.hidden && !panel.contains(e.target) && e.target !== tombolMenu && !tombolMenu?.contains(e.target)) {
            panel.hidden = true;
        }
    });
    document.querySelectorAll("[data-view]").forEach((btn) => {
        btn.addEventListener("click", () => tampilkanView(btn.dataset.view));
    });
    const hash = (location.hash || "").replace("#", "");
    if (hash === "kreator" || hash === "info") tampilkanView(hash);
}

// ---------- KATALOG ----------
async function muatProduk() {
    const wadah = document.getElementById("wadah-produk");
    if (!wadah) return;
    try {
        const snap = await get(ref(db, "toko_produk"));
        const data = snap.exists() ? snap.val() : {};
        daftarProduk = Object.entries(data).map(([key, nilai]) => ({ key, ...nilai }))
            .filter((p) => p && p.nama)
            .sort((a, b) => Number(b.waktu || 0) - Number(a.waktu || 0));
        renderProduk();
    } catch (error) {
        console.warn("Gagal memuat produk toko:", error);
        wadah.innerHTML = `<div class="pesan-kosong"><i class="fa fa-exclamation-triangle"></i><p>Gagal memuat produk</p><span>Coba muat ulang halaman.</span></div>`;
    }
}

function renderProduk() {
    const wadah = document.getElementById("wadah-produk");
    if (!wadah) return;
    const daftar = filterKategori === "semua"
        ? daftarProduk
        : daftarProduk.filter((p) => p.kategori === filterKategori);

    if (!daftar.length) {
        wadah.innerHTML = `
            <div class="pesan-kosong produk-kosong">
                <i class="fa fa-shopping-bag"></i>
                <p>Belum ada produk pada filter ini</p>
                <span>Karya kreator akan tampil di sini setelah disetujui Owner.</span>
                <button type="button" class="tombol-utama tombol-goto-kreator"><i class="fa fa-pencil-square"></i> Ajukan Produk</button>
            </div>`;
        wadah.querySelector(".tombol-goto-kreator")?.addEventListener("click", () => tampilkanView("kreator"));
        return;
    }

    wadah.innerHTML = daftar.map((p) => {
        const wa = normalisasiWa(p.wa);
        const situs = linkSitus(p.situs);
        const pesanWa = `Halo, saya tertarik dengan produk "${p.nama}" di MC Addon Share.`;
        return `
        <article class="kartu-produk" data-kategori="${escapeToko(p.kategori || "lainnya")}">
            <div class="produk-gambar">
                <span class="tipe-file">${labelKategoriToko(p.kategori)}</span>
                <img src="${escapeToko(p.gambar || "")}" alt="${escapeToko(p.nama)}" loading="lazy" decoding="async"
                     onerror="this.src='https://via.placeholder.com/480x260/222222/ffffff?text=Produk'">
                <span class="produk-harga">${formatHarga(p.harga)}</span>
            </div>
            <div class="produk-isi">
                <h3>${escapeToko(p.nama)}</h3>
                <p class="produk-deskripsi">${escapeToko(p.deskripsi || "")}</p>
                <div class="produk-meta"><i class="fa fa-user-circle"></i> ${escapeToko(p.username || "Kreator")}</div>
                <div class="produk-aksi">
                    ${wa ? `<a class="tombol-kontak tombol-kontak-wa" href="https://wa.me/${wa}?text=${encodeURIComponent(pesanWa)}" target="_blank" rel="noopener"><i class="fa fa-whatsapp"></i> Pesan WA</a>` : ""}
                    ${situs ? `<a class="tombol-kontak tombol-kontak-web" href="${escapeToko(situs)}" target="_blank" rel="noopener"><i class="fa fa-link"></i> Kunjungi Situs</a>` : ""}
                </div>
            </div>
        </article>`;
    }).join("");
}

function pasangFilterProduk() {
    document.querySelectorAll("#filter-kategori-toko .toko-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            document.querySelectorAll("#filter-kategori-toko .toko-chip").forEach((c) => c.classList.remove("aktif"));
            chip.classList.add("aktif");
            filterKategori = chip.dataset.kategori || "semua";
            renderProduk();
        });
    });
}

// ---------- FORM KREATOR ----------
function statusAjuan(teks, jenis = "info") {
    const el = document.getElementById("status-ajuan");
    if (!el) return;
    el.style.display = "block";
    el.className = `owner-pesan ${jenis}`;
    el.textContent = teks;
}

function tampilkanGerbangLogin() {
    const gate = document.getElementById("kreator-gate");
    const form = document.getElementById("form-produk");
    const daftar = document.getElementById("daftar-ajuan-saya");
    const sub = document.querySelector(".toko-manage-subsection");
    if (gate) gate.hidden = !!penggunaToko;
    if (form) form.hidden = !penggunaToko;
    if (daftar) daftar.style.display = penggunaToko ? "" : "none";
    if (sub) sub.style.display = penggunaToko ? "" : "none";
}

async function muatAjuanSaya() {
    const wadah = document.getElementById("daftar-ajuan-saya");
    if (!wadah || !penggunaToko) return;
    try {
        const snap = await get(ref(db, "toko_ajuan"));
        if (!snap.exists()) {
            wadah.innerHTML = `<div class="admin-list-empty">Belum ada pengajuan.</div>`;
            return;
        }
        const daftar = Object.entries(snap.val())
            .map(([key, nilai]) => ({ key, ...nilai }))
            .filter((p) => p.uid === penggunaToko.uid)
            .sort((a, b) => Number(b.waktu || 0) - Number(a.waktu || 0));
        if (!daftar.length) {
            wadah.innerHTML = `<div class="admin-list-empty">Belum ada pengajuan.</div>`;
            return;
        }
        const labelStatus = { menunggu: ["Menunggu persetujuan", "badge-menunggu"], disetujui: ["Disetujui", "badge-setuju"], ditolak: ["Ditolak", "badge-tolak"], dihapus: ["Dihapus", "badge-tolak"] };
        wadah.innerHTML = daftar.map((p) => {
            const [teks, kelas] = labelStatus[p.status || "menunggu"] || labelStatus.menunggu;
            return `
            <div class="ajuan-saya-item">
                <div class="ajuan-saya-info">
                    <strong>${escapeToko(p.nama)}</strong>
                    <small>${labelKategoriToko(p.kategori)} · ${formatHarga(p.harga)}</small>
                    <span class="badge-status-toko ${kelas}">${teks}</span>
                </div>
            </div>`;
        }).join("");
    } catch (error) {
        wadah.innerHTML = `<div class="admin-list-empty">Gagal memuat ajuan: ${escapeToko(error.message)}</div>`;
    }
}

function pasangFormProduk() {
    const form = document.getElementById("form-produk");
    const textarea = document.getElementById("deskripsi-produk");
    const hitung = document.getElementById("hitung-deskripsi");
    textarea?.addEventListener("input", () => {
        if (hitung) hitung.textContent = `${textarea.value.length}/600`;
    });

    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!penggunaToko) {
            statusAjuan("Silakan login terlebih dahulu.", "error");
            return;
        }
        const ambil = (id) => document.getElementById(id);
        const nama = ambil("nama-produk").value.trim();
        const kategori = ambil("kategori-produk").value;
        const deskripsi = ambil("deskripsi-produk").value.trim();
        const harga = Math.max(0, Number(ambil("harga-produk").value) || 0);
        const gambar = ambil("gambar-produk").value.trim();
        const wa = ambil("wa-produk").value.trim();
        const situs = ambil("situs-produk").value.trim();

        if (!nama || !deskripsi || !gambar) {
            statusAjuan("Lengkapi nama, deskripsi, dan link gambar.", "error");
            return;
        }
        if (!normalisasiWa(wa) && !linkSitus(situs)) {
            statusAjuan("Isi minimal salah satu kontak: WhatsApp atau link situs.", "error");
            return;
        }

        const tombol = document.getElementById("tombol-kirim-produk");
        tombol.disabled = true;
        tombol.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Mengirim…';
        try {
            const username = (penggunaToko.email || "").split("@")[0] || penggunaToko.displayName || "Kreator";
            const baruRef = push(ref(db, "toko_ajuan"));
            await set(baruRef, {
                nama, kategori, deskripsi, harga, gambar,
                wa: normalisasiWa(wa),
                situs: linkSitus(situs),
                uid: penggunaToko.uid,
                username,
                status: "menunggu",
                waktu: Date.now()
            });
            form.reset();
            if (hitung) hitung.textContent = "0/600";
            statusAjuan("Pengajuan terkirim. Menunggu persetujuan Owner.", "sukses");
            tampilkanToast("notif-toko");
            await muatAjuanSaya();
        } catch (error) {
            console.error("Gagal mengajukan produk:", error);
            statusAjuan("Gagal mengirim pengajuan. Coba lagi nanti.", "error");
        } finally {
            tombol.disabled = false;
            tombol.innerHTML = '<i class="fa fa-paper-plane"></i> Ajukan Produk';
        }
    });
}

// ---------- INISIAL ----------
onAuthStateChanged(auth, (user) => {
    penggunaToko = user;
    tampilkanGerbangLogin();
    muatAjuanSaya();
});

document.addEventListener("DOMContentLoaded", () => {
    pasangMenuToko();
    pasangFilterProduk();
    pasangFormProduk();
    muatProduk();
});
