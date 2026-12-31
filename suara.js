import './tahunbaru.js';
import './natal.js';
import './efek-premium.js';
// ==============================================
// SUARA KLIK — Web Audio API (tanpa file audio eksternal, tanpa API server)
// Dipakai di semua halaman: kartu addon, tombol unduh, suka,
// salin link, kirim komentar, filter, paginasi, dan tombol umum.
// Nada dibuat singkat & pelan agar tidak mengganggu.
// Status nyala/mati tersimpan di localStorage (bukan database/API).
// ==============================================

const KUNCI_SUARA = "suara-mcaddon";
let audioCtx = null;

// Default: nyala. Nilai "off" = dibisukan lewat tombol 🔊/🔇.
let suaraNyala = localStorage.getItem(KUNCI_SUARA) !== "off";

function dapatkanKonteksAudio() {
    try {
        if (!audioCtx) {
            const Konstruktor = window.AudioContext || window.webkitAudioContext;
            if (!Konstruktor) return null;
            audioCtx = new Konstruktor();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    } catch (_) {
        return null;
    }
}

// [nada utama, durasi detik, bentuk gelombang, volume, nada kedua (opsional)]
const NADA = {
    kartu:   [440,  0.055, "sine",     0.055, null],
    unduh:   [230,  0.14,  "triangle", 0.10, 180],
    suka:    [660,  0.07,  "sine",     0.075, 880],
    salin:   [560,  0.06,  "sine",     0.06,  720],
    kirim:   [520,  0.10,  "sine",     0.085, 780],
    umum:    [420,  0.05,  "sine",     0.05,  null],
    kembali: [360,  0.06,  "sine",     0.05,  null]
};

function mainNada(konteks, frekuensi, mulai, durasi, bentuk, volume) {
    const osilator = konteks.createOscillator();
    const gain = konteks.createGain();
    osilator.type = bentuk;
    osilator.frequency.setValueAtTime(frekuensi, mulai);
    gain.gain.setValueAtTime(0.0001, mulai);
    gain.gain.exponentialRampToValueAtTime(volume, mulai + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, mulai + durasi);
    osilator.connect(gain);
    gain.connect(konteks.destination);
    osilator.start(mulai);
    osilator.stop(mulai + durasi + 0.02);
}

export function putarKlik(jenis = "umum") {
    if (!suaraNyala) return;
    try {
        const konteks = dapatkanKonteksAudio();
        if (!konteks) return;
        const [frekuensi, durasi, bentuk, volume, nadaKedua] = NADA[jenis] || NADA.umum;
        const sekarang = konteks.currentTime;
        mainNada(konteks, frekuensi, sekarang, durasi, bentuk, volume);
        if (nadaKedua) {
            mainNada(konteks, nadaKedua, sekarang + 0.07, durasi * 0.9, bentuk, volume * 0.8);
        }
    } catch (_) {
        // Gagal memutar suara tidak boleh mengganggu fungsi tombol.
    }
}

// Tombol 🔊/🔇 di header (boleh ada lebih dari satu elemen di seluruh halaman)
function tampilkanStatusTombol() {
    document.querySelectorAll("#tombol-suara").forEach((tombol) => {
        const ikon = tombol.querySelector("i");
        if (suaraNyala) {
            if (ikon) {
                ikon.classList.remove("fa-volume-off");
                ikon.classList.add("fa-volume-up");
            }
            tombol.setAttribute("aria-label", "Matikan suara klik");
            tombol.title = "Suara klik: nyala";
        } else {
            if (ikon) {
                ikon.classList.remove("fa-volume-up");
                ikon.classList.add("fa-volume-off");
            }
            tombol.setAttribute("aria-label", "Nyalakan suara klik");
            tombol.title = "Suara klik: mati";
        }
    });
}

export function statusSuara() {
    return suaraNyala ? "nyala" : "mati";
}

export function ubahStatusSuara() {
    suaraNyala = !suaraNyala;
    localStorage.setItem(KUNCI_SUARA, suaraNyala ? "nyala" : "off");
    tampilkanStatusTombol();
    if (suaraNyala) putarKlik("umum"); // bunyi kecil saat dinyalakan kembali
}

window.SuaraKlik = { status: statusSuara, ubah: ubahStatusSuara, putar: putarKlik };
tampilkanStatusTombol();

// Peta elemen → jenis suara. Delegasi satu kali, berlaku juga untuk
// kartu/komentar yang dibuat dinamis oleh JavaScript.
const PETA_SELECTOR = [
    [".kartu-addon, .kartu-geser, .baris-populer, .kartu-produk, .kartu-request", "kartu"],
    ["#tombol-download-gate, .tombol-unduh, .artikel-download-lanjut, .iklan-tombol-cek", "unduh"],
    ["#tombol-like-detail, .tombol-like", "suka"],
    [".tombol-bagi-detail, .tombol-bagi", "salin"],
    ["#tombol-kirim, .tombol-kirim-reply, .form-laporan-addon button[type='submit'], #tombol-kirim-lapor, #tombol-kirim-request", "kirim"],
    [".tombol-cari, .btn-kategori, .tab-top, .tombol-paginasi, .tombol-lanjut-pilihan, .populer-tab-btn, .toko-chip, .request-tab-btn", "umum"],
    [".tombol-akun, .tombol-sekunder, .tombol-logout, .tombol-share, .nav-item, .menu-toko-btn, .menu-toko-item, .tombol-kontak, .produk-lapor-btn", "umum"],
    [".tombol-kembali, .login-tutup", "kembali"]
];

document.addEventListener("click", (event) => {
    const tombolToggle = event.target.closest("#tombol-suara");
    if (tombolToggle) {
        ubahStatusSuara();
        return;
    }
    const tombol = event.target.closest("button, a, .kartu-addon, .kartu-geser, .tombol-kembali");
    if (!tombol) return;
    if (tombol.disabled) return;
    for (const [selector, jenis] of PETA_SELECTOR) {
        if (tombol.matches(selector)) {
            putarKlik(jenis);
            return;
        }
    }
});
