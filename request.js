// ==============================================
// MENU REQUEST — permintaan addon dari pengguna
// - Daftar publik dibaca dari RTDB: request_publik
// - Pengajuan pengguna ditulis ke: request_ajuan
// - Tampil publik hanya setelah Owner menyetujui.
// - Tidak ada serverless function baru di sini.
// ==============================================
import { auth, db, onAuthStateChanged } from "./auth.js";
import { ref, get, push, set, update, query, orderByChild, equalTo } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";

let penggunaRequest = null;
let daftarRequest = [];

// ---------- BANTUAN ----------
function escapeRequest(teks) {
    return String(teks ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function amankanUrl(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    return /^https?:\/\//i.test(u) ? u : "";
}

function tampilkanToast(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("tampil");
    setTimeout(() => el.classList.remove("tampil"), 2500);
}

// ---------- TAB ----------
function tampilkanTab(nama) {
    const peta = { bisa: "tab-bisa", lengkap: "tab-lengkap" };
    Object.entries(peta).forEach(([kunci, id]) => {
        const el = document.getElementById(id);
        if (el) el.hidden = kunci !== nama;
    });
    document.querySelectorAll(".request-tab-btn").forEach((b) => {
        b.classList.toggle("aktif", b.dataset.tab === nama);
    });
}

function pasangTabRequest() {
    document.querySelectorAll(".request-tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => tampilkanTab(btn.dataset.tab));
    });
}

// ---------- DAFTAR REQUEST PUBLIK ----------
async function muatRequest() {
    const wadah = document.getElementById("daftar-request");
    if (!wadah) return;
    try {
        const snap = await get(ref(db, "request_publik"));
        const data = snap.exists() ? snap.val() : {};
        daftarRequest = Object.entries(data).map(([key, nilai]) => ({ key, ...nilai }))
            .filter((r) => r && r.nama)
            .sort((a, b) => Number(b.waktu || 0) - Number(a.waktu || 0));
    } catch (error) {
        // Tampilkan keadaan ramah, bukan error teknis.
        console.warn("Gagal memuat request:", error);
        daftarRequest = [];
    }
    renderRequest();
}

function renderRequest() {
    const wadah = document.getElementById("daftar-request");
    if (!wadah) return;
    if (!daftarRequest.length) {
        wadah.innerHTML = `
            <div class="pesan-kosong produk-kosong">
                <i class="fa fa-comments"></i>
                <p>Belum ada request</p>
                <span>Request yang disetujui Owner akan tampil di sini.</span>
                <button type="button" class="tombol-utama tombol-goto-request"><i class="fa fa-paper-plane"></i> Kirim Request</button>
            </div>`;
        wadah.querySelector(".tombol-goto-request")?.addEventListener("click", () => tampilkanTab("lengkap"));
        return;
    }
    wadah.innerHTML = daftarRequest.map((r) => {
        const gambar = amankanUrl(r.gambar);
        const file = amankanUrl(r.file);
        const langsung = r.jenis === "langsung";
        return `
        <article class="kartu-request ${langsung ? "request-langsung" : "request-biasa"}">
            ${gambar ? `<img class="request-gambar" src="${escapeRequest(gambar)}" alt="${escapeRequest(r.nama)}" loading="lazy" decoding="async" onerror="this.remove()">` : ""}
            <div class="request-isi">
                <h3>${escapeRequest(r.nama)}</h3>
                <div class="request-tanda">
                    <span class="request-jenis ${langsung ? "jenis-langsung" : "jenis-biasa"}">
                        <i class="fa ${langsung ? "fa-bolt" : "fa-lightbulb-o"}"></i> ${langsung ? "Request Langsung" : "Ide Request"}
                    </span>
                    ${r.ukuran ? `<span class="request-ukuran"><i class="fa fa-database"></i> ${escapeRequest(r.ukuran)}</span>` : ""}
                </div>
                <p class="request-deskripsi">${escapeRequest(r.deskripsi || "")}</p>
                <div class="request-meta">
                    <span><i class="fa fa-user-circle"></i> ${escapeRequest(r.username || "Pengguna")}</span>
                    ${file ? `<a class="request-link-file" href="${escapeRequest(file)}" target="_blank" rel="noopener"><i class="fa fa-download"></i> Unduh File</a>` : ""}
                </div>
            </div>
        </article>`;
    }).join("");
}

// ---------- FORM PENGAJUAN ----------
function statusRequest(teks, jenis = "info") {
    const el = document.getElementById("status-request");
    if (!el) return;
    el.style.display = "block";
    el.className = `owner-pesan ${jenis}`;
    el.textContent = teks;
}

function tampilkanGerbang() {
    const gate = document.getElementById("request-gate");
    const form = document.getElementById("form-request");
    const box = document.getElementById("request-ajuan-box");
    if (gate) gate.hidden = !!penggunaRequest;
    if (form) form.hidden = !penggunaRequest;
    if (box) box.style.display = penggunaRequest ? "" : "none";
}

async function muatRequestSaya() {
    const wadah = document.getElementById("daftar-request-saya");
    if (!wadah || !penggunaRequest) return;
    try {
        const snap = await get(query(ref(db, "request_ajuan"), orderByChild("uid"), equalTo(penggunaRequest.uid)));
        if (!snap.exists()) {
            wadah.innerHTML = `<div class="admin-list-empty">Belum ada request.</div>`;
            return;
        }
        const daftar = Object.entries(snap.val())
            .map(([key, nilai]) => ({ key, ...nilai }))
            .filter((r) => r.uid === penggunaRequest.uid)
            .sort((a, b) => Number(b.waktu || 0) - Number(a.waktu || 0));
        if (!daftar.length) {
            wadah.innerHTML = `<div class="admin-list-empty">Belum ada request.</div>`;
            return;
        }
        const labelStatus = { menunggu: ["Menunggu persetujuan", "badge-menunggu"], disetujui: ["Disetujui", "badge-setuju"], ditolak: ["Ditolak", "badge-tolak"], dihapus: ["Dihapus", "badge-tolak"] };
        const labelJenis = { biasa: "Ide Request", langsung: "Request Langsung" };
        wadah.innerHTML = daftar.map((r) => {
            const [teks, kelas] = labelStatus[r.status || "menunggu"] || labelStatus.menunggu;
            return `
            <div class="ajuan-saya-item">
                <div class="ajuan-saya-info">
                    <strong>${escapeRequest(r.nama)}</strong>
                    <small>${escapeRequest(labelJenis[r.jenis] || labelJenis.biasa)} · ${escapeRequest((r.deskripsi || "").slice(0, 80))}${(r.deskripsi || "").length > 80 ? "…" : ""}</small>
                    <span class="badge-status-toko ${kelas}">${teks}</span>
                </div>
            </div>`;
        }).join("");
    } catch (error) {
        console.warn("Gagal memuat request saya:", error);
        wadah.innerHTML = `<div class="admin-list-empty">Belum ada request yang tercatat.</div>`;
    }
}

function pasangFormRequest() {
    const form = document.getElementById("form-request");
    const textarea = document.getElementById("deskripsi-request");
    const hitung = document.getElementById("hitung-deskripsi-request");
    textarea?.addEventListener("input", () => {
        if (hitung) hitung.textContent = `${textarea.value.length}/600`;
    });

    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!penggunaRequest) {
            statusRequest("Silakan login terlebih dahulu.", "error");
            return;
        }
        const ambil = (id) => document.getElementById(id);
        const jenis = ambil("jenis-request").value || "biasa";
        const nama = ambil("nama-request").value.trim();
        const gambar = amankanUrl(ambil("gambar-request").value);
        const file = amankanUrl(ambil("file-request").value);
        const deskripsi = ambil("deskripsi-request").value.trim();
        const ukuran = ambil("ukuran-request").value.trim();

        if (!nama || !deskripsi) {
            statusRequest("Lengkapi nama item dan deskripsi permintaan.", "error");
            return;
        }
        if (jenis === "langsung" && !file) {
            statusRequest("Request langsung wajib menyertakan link file addon/skin.", "error");
            return;
        }

        const tombol = document.getElementById("tombol-kirim-request");
        tombol.disabled = true;
        tombol.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Mengirim…';
        try {
            const username = (penggunaRequest.email || "").split("@")[0] || penggunaRequest.displayName || "Pengguna";
            const baruRef = push(ref(db, "request_ajuan"));
            await set(baruRef, {
                jenis, nama, gambar, file, deskripsi, ukuran,
                uid: penggunaRequest.uid,
                username,
                status: "menunggu",
                waktu: Date.now()
            });
            form.reset();
            if (hitung) hitung.textContent = "0/600";
            statusRequest("Request terkirim. Menunggu persetujuan Owner.", "sukses");
            tampilkanToast("notif-request");
            await muatRequestSaya();
        } catch (error) {
            console.error("Gagal mengirim request:", error);
            if (error && error.code === "PERMISSION_DENIED") {
                statusRequest("Belum bisa terkirim: aturan database Request belum diaktifkan Owner.", "error");
            } else {
                statusRequest("Gagal mengirim request. Coba lagi nanti.", "error");
            }
        } finally {
            tombol.disabled = false;
            tombol.innerHTML = '<i class="fa fa-paper-plane"></i> Kirim Request';
        }
    });
}

// ---------- INISIAL ----------
onAuthStateChanged(auth, (user) => {
    penggunaRequest = user;
    tampilkanGerbang();
    muatRequestSaya();
});

document.addEventListener("DOMContentLoaded", () => {
    pasangTabRequest();
    pasangFormRequest();
    muatRequest();
});
