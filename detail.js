import { fetchDenganAnimasi } from './animasi-unduh.js';
// ==============================================
// KONFIGURASI FIREBASE (Mcaddon Project)
// ==============================================
const firebaseConfig = {
  apiKey: "AIzaSyDSVDvod7D4K-JJ4zXJq_HW0woxUzEhmEY",
  authDomain: "mcaddon-6c691.firebaseapp.com",
  databaseURL: "https://mcaddon-6c691-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mcaddon-6c691",
  storageBucket: "mcaddon-6c691.firebasestorage.app",
  messagingSenderId: "769674524186",
  appId: "1:769674524186:web:05e8c5f4e34867980b03a3"
};
import { getApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import { auth, onAuthStateChanged, ambilRole, namaPublik } from "./auth.js";
import { avatarHtml, pasangTier } from "./avatar.js";
import { ambilTierPublik } from "./premium-ui.js";
import "./tiket-melayang.js";
import { cekAksesDownload } from "./download-access.js";
import { apakahPremiumAktif } from "./premium.js";
import { ambilArtikelAcak, ambilIklanAcak } from "./articles.js";
import { getDatabase, ref, get, set, push, onValue } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js";
// ==============================================
// TEMA TAMPILAN GLOBAL — terapkan tema tersimpan dari localStorage
// (dipilih di halaman Profil, key 'tema-mcaddon').
// ==============================================
(function terapkanTemaGlobal() {
    try {
        const id = localStorage.getItem('tema-mcaddon') || 'default';
        const html = document.documentElement;
        ['tema-default','tema-gelap','tema-nether','tema-end','tema-emerald','tema-gaming','tema-terang','tema-pixel','tema-banner','tema-neon','tema-emas','tema-natal','tema-tahunbaru'].forEach(c => html.classList.remove(c));
        if (id && id !== 'default') html.classList.add('tema-' + id);
    } catch (_) {}
})();
let namaAddonSekarang = '';
let slugSekarang = null;
const app = getApp();
const db = getDatabase(app);
let usuarioActual = null;
let authResuelta = false;
onAuthStateChanged(auth, (user) => {
    usuarioActual = user;
    authResuelta = true;
    actualizarAksesKomentar();
    // Beri tahu halaman detail bahwa status akun berubah (untuk gaya tombol unduh).
    document.dispatchEvent(new CustomEvent('akun-berubah'));
});
function actualizarAksesKomentar() {
    const form = document.querySelector(".form-komentar");
    if (!form) return;
    if (usuarioActual) {
        if (form.dataset.ready === "1") return;
        form.dataset.ready = "1";
        form.innerHTML = `
            <textarea id="input-komentar" placeholder="Tulis komentarmu disini..." maxlength="300"></textarea>
            <div class="batas-karakter">
                <span id="jumlah-karakter">0/300</span>
                <button id="tombol-kirim" class="tombol-unduh">Kirim</button>
            </div>`;
        siapkanInputKomentar();
    } else {
        form.dataset.ready = "0";
        form.innerHTML = `
            <div class="kartu-login-komentar">
                <i class="fa fa-lock"></i>
                <strong>Login diperlukan</strong>
                <p>Silakan login atau daftar terlebih dahulu untuk menulis komentar.</p>
                <a href="/profil" class="tombol-utama">Login / Daftar</a>
            </div>`;
    }
}
function siapkanInputKomentar() {
    const input = document.getElementById("input-komentar");
    const jumlah = document.getElementById("jumlah-karakter");
    if (!input || !jumlah) return;
    input.addEventListener("input", () => jumlah.textContent = `${input.value.length}/300`);
}
// ==============================================
let idAddonSekarang = null;
let jumlahLikeSekarang = 0;
let sudahLikeSekarang = false;
// Like memakai kunci localStorage yang sama dengan halaman beranda
// ("sudahLike_<uid>") supaya daftar "Disukai" konsisten di semua halaman.
function kunciLikeDetail() {
    return usuarioActual ? `sudahLike_${usuarioActual.uid}` : 'sudahLike_tidak_login';
}
function ambilLikeLokalDetail() {
    if (!usuarioActual) return [];
    try { return JSON.parse(localStorage.getItem(kunciLikeDetail()) || '[]'); } catch { return []; }
}
function bukaLaporanDetail(slug, nama) {
    let modal=document.getElementById('modal-laporkan-addon-detail');
    if(!modal){
      modal=document.createElement('div'); modal.id='modal-laporkan-addon-detail'; modal.className='login-overlay modal-laporan-overlay';
      modal.innerHTML=`<form class="login-card form-laporan-addon" id="form-laporkan-addon-detail"><button class="login-tutup" type="button" aria-label="Tutup">×</button><div class="profil-avatar"><i class="fa fa-flag"></i></div><h3>Laporkan Addon</h3><p id="nama-addon-laporan-detail"></p><label>Alasan laporan<select id="alasan-laporan-detail" required><option value="">Pilih alasan</option><option>Link download bermasalah</option><option>Gambar tidak sesuai</option><option>Informasi atau deskripsi salah</option><option>Addon bermasalah / tidak berfungsi</option><option>Konten tidak pantas atau berbahaya</option><option>Lainnya</option></select></label><label>Pesan laporan<textarea id="pesan-laporan-detail" maxlength="800" rows="4" required placeholder="Jelaskan masalah (10–800 karakter)..."></textarea></label><small class="batas-laporan">Login diperlukan. Maksimal satu laporan untuk addon yang sama setiap 10 menit.</small><div id="status-laporan-detail" role="status"></div><button class="tombol-utama tombol-login-lanjut" type="submit">Kirim laporan</button></form>`;
      document.body.appendChild(modal); modal.querySelector('.login-tutup').addEventListener('click',()=>modal.remove()); modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});
      modal.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]'),status=document.getElementById('status-laporan-detail');if(!usuarioActual){status.textContent='Silakan login terlebih dahulu untuk mengirim laporan.';status.className='status-laporan-error';return;}const reason=document.getElementById('alasan-laporan-detail').value,message=document.getElementById('pesan-laporan-detail').value.trim();if(!reason||message.length<10){status.textContent='Pilih alasan dan tulis pesan minimal 10 karakter.';status.className='status-laporan-error';return;}button.disabled=true;button.textContent='Mengirim...';try{const token=await usuarioActual.getIdToken();const response=await fetch('/api/notifications?action=report',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`},body:JSON.stringify({slug:form.dataset.slug,reason,message})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||'Laporan gagal dikirim.');status.textContent='Laporan berhasil dikirim. Terima kasih!';status.className='status-laporan-sukses';form.reset();setTimeout(()=>modal.remove(),1400);}catch(error){status.textContent=error.message;status.className='status-laporan-error';}finally{button.disabled=false;button.textContent='Kirim laporan';}});
    }
    modal.querySelector('#nama-addon-laporan-detail').textContent=nama;modal.querySelector('form').dataset.slug=slug;modal.querySelector('#status-laporan-detail').textContent='';modal.querySelector('form').reset();modal.style.display='flex';
}
// ==============================================
// ADDON TERKAIT — tampilkan addon sekategori di halaman detail
// ==============================================
async function tampilkanAddonTerkait(item) {
    const wadah = document.getElementById('isi-detail');
    if (!wadah || !item) return;
    try {
        const respon = await fetch('/api/catalog', { cache: 'no-store' });
        if (!respon.ok) return;
        const katalog = await respon.json();
        const katIni = String(item.kategori || '').toLowerCase();
        const kandidat = Object.values(katalog).filter(a =>
            a && a.slug !== item.slug && String(a.kategori || '').toLowerCase() === katIni
        );
        if (!kandidat.length) return;
        // Acak agar tidak selalu addon yang sama, ambil maksimal 4.
        kandidat.sort(() => Math.random() - 0.5);
        const pilihan = kandidat.slice(0, 4);
        const section = document.createElement('section');
        section.style.marginTop = '24px';
        section.innerHTML = `
            <h3 class="judul-bagian"><i class="fa fa-thumbs-up"></i> Addon Terkait</h3>
            <div class="wadah-geser">
                ${pilihan.map(a => `
                    <div class="kartu-addon kartu-geser" data-slug="${escapeHtml(a.slug)}" role="button" tabindex="0">
                        <div class="gambar-wadah">
                            ${a['type file'] ? `<span class="tipe-file">${escapeHtml(a['type file'])}</span>` : ''}
                            <img src="${escapeHtml(a['link gambar'])}" alt="${escapeHtml(a['nama file'])}" loading="lazy" decoding="async" onerror="this.src='https://via.placeholder.com/300x160/ff3b30/ffffff?text=Gambar+Tidak+Ada'">
                        </div>
                        <div class="kartu-isi">
                            <h4>${escapeHtml(a['nama file'])}</h4>
                        </div>
                    </div>`).join('')}
            </div>`;
        section.querySelectorAll('.kartu-geser').forEach(kartu => {
            const buka = () => { window.location.href = `/${encodeURIComponent(kartu.dataset.slug)}`; };
            kartu.addEventListener('click', buka);
            kartu.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(); } });
        });
        wadah.appendChild(section);
    } catch (_) {
        // Gagal? tidak apa-apa, bagian terkait tidak ditampilkan.
    }
}
async function tampilkanDetail() {
    const wadah = document.getElementById('isi-detail');
    const urlParams = new URLSearchParams(window.location.search);
    let slug = urlParams.get('slug'); // URL lama: detail.html?slug=xxx
    if (!slug) {
        // URL bersih: /maximum_security (Vercel rewrite internal ke detail.html?slug=...)
        const segmen = decodeURIComponent(window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || '');
        if (/^[a-z0-9_-]{1,80}$/i.test(segmen) && segmen !== 'detail.html') slug = segmen;
    }
    slugSekarang = slug;
    if (!slug) {
        wadah.innerHTML = `<div class="pesan-kosong"><i class="fa fa-exclamation-circle"></i><p>Addon tidak ditemukan</p></div>`;
        return;
    }
    try {
        const detailHeaders = {};
        if (usuarioActual) {
            try {
                const token = await usuarioActual.getIdToken(false);
                if (token) detailHeaders.Authorization = `Bearer ${token}`;
            } catch (_) {}
        }
        // Detail hanya mengambil data addon. Akses Premium/Admin/Owner
        // diverifikasi server-side saat tombol Download ditekan.
        const respon = await fetch(`/api/catalog?slug=${encodeURIComponent(slug)}`, {
            cache: 'no-store',
            headers: detailHeaders
        });
        if (!respon.ok) throw new Error('Gagal memuat katalog');
        const payload = await respon.json();
        if (!payload.ok || !payload.item) throw new Error(payload.error || 'Addon tidak ditemukan');
        const idAddon = payload.idAddon || slug;
        const item = payload.item;
        namaAddonSekarang = item['nama file'] || '';
        if (!item || !idAddon) {
            wadah.innerHTML = `<div class="pesan-kosong"><i class="fa fa-exclamation-circle"></i><p>Data tidak ditemukan</p></div>`;
            return;
        }
        idAddonSekarang = idAddon; // Simpan ID untuk Firebase
        const linkDetail = window.location.href;

        // Statistik unduh & like dari Firebase — bila koneksi RTDB gagal,
        // halaman tetap tampil (angka awal 0), tidak menggagalkan render.
        let jumlahUnduh = 0;
        try {
            const snapUnduh = await get(ref(db, `jumlah_unduh/${idAddon}`));
            jumlahUnduh = snapUnduh.exists() ? snapUnduh.val() : 0;
            const snapLike = await get(ref(db, `jumlah_like/${idAddon}`));
            jumlahLikeSekarang = snapLike.exists() ? snapLike.val() : 0;
        } catch (statErr) {
            console.warn('Statistik Firebase tidak dimuat:', statErr);
        }
        sudahLikeSekarang = ambilLikeLokalDetail().includes(idAddon);
        wadah.innerHTML = `
            <div class="kartu-detail">
                <img src="${escapeHtml(item['link gambar'])}" alt="${escapeHtml(item['nama file'])}" class="detail-gambar" onerror="this.src='https://via.placeholder.com/700x400/5D9C41/ffffff?text=Gambar+Tidak+Ada'">
                <div class="detail-isi">
                    <div class="detail-judul">
                        <div>
                            <span class="tipe-file">${escapeHtml(item['type file'] || 'File')}</span>
                            <h2>${escapeHtml(item['nama file'])}</h2>
                        </div>
                        <div class="detail-header-aksi">
                            <div class="detail-unduh"><i class="fa fa-eye"></i><span>${jumlahUnduh} kali diunduh</span></div>
                            <button type="button" class="tombol-laporkan-addon tombol-laporkan-detail" id="tombol-laporkan-detail"><i class="fa fa-flag"></i> Laporkan</button>
                        </div>
                    </div>
                    <div class="detail-info">
                        <div class="info-item"><span>Versi MC</span>${escapeHtml(item['versi mc'] || 'Tidak diketahui')}</div>
                        <div class="info-item"><span>Ukuran</span>${escapeHtml(item['ukuran'] || 'Tidak diketahui')}</div>
                        <div class="info-item"><span>Tanggal Unggah</span>${escapeHtml(item['tanggal unggah'] || 'Tidak diketahui')}</div>
                        ${(item['tanggal diperbarui'] && String(item['tanggal diperbarui']).trim().toLowerCase() !== String(item['tanggal unggah'] || '').trim().toLowerCase()) ? `<div class="info-item"><span>Diperbarui</span>${escapeHtml(item['tanggal diperbarui'])}</div>` : ''}
                    </div>
                    <div class="detail-deskripsi">${escapeHtml(item.description || 'Tidak ada deskripsi.')}</div>
                    <div class="tombol-aksi">
                        <button type="button" class="tombol-unduh" id="tombol-download-gate" data-id="${idAddonSekarang}">
                            <i class="fa fa-download"></i> Unduh File
                        </button>
                        <button type="button" class="tombol-like-detail ${sudahLikeSekarang ? 'sudah' : ''}" id="tombol-like-detail" title="Tandai suka addon ini">
                            <i class="fa fa-thumbs-up"></i> <span id="jumlah-like-detail">${jumlahLikeSekarang}</span>
                        </button>
                        <button class="tombol-bagi-detail" onclick="salinLink('${escapeHtml(linkDetail.replace(/'/g, '%27'))}')" title="Salin Link">
                            <i class="fa fa-link"></i>
                        </button>
                        <button type="button" class="tombol-bagi-detail" id="tombol-share-wa" title="Bagikan ke WhatsApp" style="background:#25D366;color:#fff;">
                            <i class="fa fa-whatsapp"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.getElementById('tombol-laporkan-detail')?.addEventListener('click', () => bukaLaporanDetail(idAddonSekarang, item['nama file'] || 'Addon'));
        tampilkanAddonTerkait(item); // Addon Terkait (sekategori)
        // Tombol share WhatsApp — buka WA dengan pesan berisi nama addon + link.
        document.getElementById('tombol-share-wa')?.addEventListener('click', () => {
            const pesan = `Cek kartu web Minecraft ini: ${item['nama file']}\n${linkDetail}`;
            window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank');
        });
        // Tombol suka — pindah ke halaman detail dari kartu beranda.
        const tombolLike = document.getElementById('tombol-like-detail');
        tombolLike?.addEventListener('click', async () => {
            if (!usuarioActual) { window.location.href = '/profil'; return; }
            if (sudahLikeSekarang) { tampilkanNotif('notif-like-sudah'); return; }
            try {
                const baru = (jumlahLikeSekarang || 0) + 1;
                await set(ref(db, `jumlah_like/${idAddonSekarang}`), baru);
                const daftar = ambilLikeLokalDetail();
                if (!daftar.includes(idAddonSekarang)) {
                    daftar.push(idAddonSekarang);
                    localStorage.setItem(kunciLikeDetail(), JSON.stringify(daftar));
                }
                sudahLikeSekarang = true;
                jumlahLikeSekarang = baru;
                tombolLike.classList.add('sudah');
                const angka = tombolLike.querySelector('#jumlah-like-detail');
                if (angka) angka.textContent = baru;
                tampilkanNotif('notif-like');
            } catch (e) {
                console.warn('Gagal menyukai addon:', e);
                alert('Gagal menyukai addon ini, coba lagi nanti.');
            }
        });
        // Download Gate Stage P9 — server-side gate/session.
        const tombolGate = document.getElementById('tombol-download-gate');
        // Browser dapat mengembalikan halaman detail dari back-forward cache (bfcache).
        // Jika itu terjadi setelah download, tombol bisa ikut kembali dalam keadaan
        // disabled/hidden dari klik sebelumnya. Selalu pulihkan state tombol saat
        // halaman ditampilkan kembali.
        function resetTombolDownload() {
            if (!tombolGate) return;
            tombolGate.hidden = false;
            terapkanGayaTombolUnduh();
        }
        // === GAYA TOMBOL UNDUH SESUAI STATUS AKUN ===
        // "Terkunci tapi bisa dibuka dengan tiket":
        // - tamu / tiket habis : ikon gembok + border putus-putus + stempel tiket.
        // - akun biasa         : ikon unduh + stempel sisa tiket (ikut database langsung).
        // - Premium/Admin/Owner: ikon unduh + badge infinity kuning tanpa latar.
        let hentikanPantauTiket = null;
        const SVG_INFINITY_UNDUH =
            '<svg viewBox="0 0 34 16" width="26" height="12" aria-hidden="true" focusable="false">' +
            '<defs><linearGradient id="grad-unduh-infinity" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f2b234"/>' +
            "</linearGradient></defs>" +
            '<path d="M17 8 C 13 2, 3 2, 3 8 C 3 14, 13 14, 17 8 C 21 2, 31 2, 31 8 C 31 14, 21 14, 17 8 Z" ' +
            'fill="none" stroke="url(#grad-unduh-infinity)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
            "</svg>";
        function pasangWajahTombolUnduh(kelas, ikon, stempelHtml, stempelKelas = '') {
            if (!tombolGate) return;
            tombolGate.classList.remove('unduh-tiket', 'unduh-terkunci', 'unduh-bebas');
            if (kelas) tombolGate.classList.add(kelas);
            if (!tombolGate.disabled) {
                tombolGate.innerHTML = `<i class="fa ${ikon}"></i> Unduh File` +
                    (stempelHtml ? `<span class="stempel-unduh${stempelKelas ? ' ' + stempelKelas : ''}">${stempelHtml}</span>` : '');
            }
        }
        async function terapkanGayaTombolUnduh() {
            if (!tombolGate) return;
            if (hentikanPantauTiket) { hentikanPantauTiket(); hentikanPantauTiket = null; }
            if (!usuarioActual) { pasangWajahTombolUnduh('unduh-terkunci', 'fa-lock', '<i class="fa fa-ticket"></i> GATE'); return; }
            try {
                const uidAwal = usuarioActual.uid;
                const [role, premium] = await Promise.all([ambilRole(usuarioActual), apakahPremiumAktif(usuarioActual)]);
                if (!usuarioActual || usuarioActual.uid !== uidAwal) return; // akun berganti selagi menunggu
                if (premium || role === 'admin' || role === 'owner') {
                    pasangWajahTombolUnduh('unduh-bebas', 'fa-download', SVG_INFINITY_UNDUH, 'stempel-infinity');
                    return;
                }
                pasangWajahTombolUnduh('unduh-tiket', 'fa-download', '');
                const uidSaatIni = usuarioActual.uid;
                hentikanPantauTiket = onValue(ref(db, 'tiket/' + uidSaatIni), (snap) => {
                    if (!usuarioActual || usuarioActual.uid !== uidSaatIni) return;
                    const v = snap.val();
                    const n = v && typeof v.jumlah === 'number' ? v.jumlah : 3;
                    if (n > 0) {
                        pasangWajahTombolUnduh('unduh-tiket', 'fa-download', `<i class="fa fa-ticket"></i>×${n}`);
                    } else {
                        pasangWajahTombolUnduh('unduh-terkunci', 'fa-lock', '<i class="fa fa-ticket"></i>+2');
                    }
                }, () => {});
            } catch (error) {
                console.warn('Gaya tombol unduh gagal diterapkan:', error);
                pasangWajahTombolUnduh('unduh-tiket', 'fa-download', '');
            }
        }
        document.addEventListener('akun-berubah', terapkanGayaTombolUnduh);
        window.addEventListener('pageshow', () => {
            resetTombolDownload();
        });
        async function tokenHeaderOptional() {
            if (!usuarioActual) return {};
            try {
                const token = await usuarioActual.getIdToken();
                return { Authorization: `Bearer ${token}` };
            } catch (_) {
                return {};
            }
        }
        async function mulaiSesiDownload(opsi = {}) {
            const headers = { 'Content-Type': 'application/json', ...(await tokenHeaderOptional()) };
            const response = await fetchDenganAnimasi('/api/download-gate', {
                method: 'POST',
                headers,
                body: JSON.stringify({ slug: idAddonSekarang, ...(opsi.isiTiket ? { isiTiket: true } : {}) })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.ok || (!data.gateToken && data.bypass !== true && data.habis !== true)) {
                throw new Error(data.error || 'Gagal menyiapkan Download Gate.');
            }
            return data;
        }
        async function bukaDownloadIstimewa(slug) {
            if (!usuarioActual) throw new Error('Silakan login kembali untuk menggunakan akses Premium.');
            let idToken;
            try {
                idToken = await usuarioActual.getIdToken();
            } catch (error) {
                throw new Error('Sesi login tidak dapat diverifikasi. Silakan login ulang.');
            }
            const response = await fetchDenganAnimasi('/api/download-file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ slug, idToken }),
                cache: 'no-store'
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.ok || !data.url) {
                throw new Error(data.error || 'Download Premium tidak dapat dibuka.');
            }
            window.location.assign(data.url);
        }
        async function bukaEndpointDownload(gateToken) {
            const headers = { 'Content-Type': 'application/json' };
            const body = { gateToken };
            // Gunakan fetch agar Firebase ID token dan respons server tetap berada
            // dalam satu request. Jangan gunakan form submit karena browser tidak
            // dapat meneruskan Authorization header saat navigasi ke endpoint.
            if (usuarioActual) {
                try {
                    body.idToken = await usuarioActual.getIdToken();
                } catch (error) {
                    console.error('Gagal mengambil token login:', error);
                    throw new Error('Sesi login tidak dapat diverifikasi. Silakan login ulang.');
                }
            }
            const response = await fetchDenganAnimasi('/api/download-file', {
                method: 'POST',
                headers,
                body: JSON.stringify(body),
                cache: 'no-store'
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok || !data.ok || !data.url) {
                throw new Error(data.error || 'Download tidak dapat dibuka.');
            }
            // Server sudah memvalidasi gate dan mengonsumsi token.
            window.location.assign(data.url);
        }
        function escapeHtml(value) {
            return String(value ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace( />/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }
        // === TIKET UNDUHAN === (penghitungnya ada di tiket-melayang.js)
        // Kartu mengambang saat tiket habis: pilih GATE atau Premium.
        function tampilkanKartuTiketHabis() {
            return new Promise((selesai) => {
                const lama = document.getElementById('kartu-tiket-habis');
                if (lama) lama.remove();
                const kartu = document.createElement('div');
                kartu.id = 'kartu-tiket-habis';
                kartu.className = 'artikel-download-overlay';
                kartu.innerHTML = `
                    <div class="artikel-download-backdrop"></div>
                    <section class="artikel-download-modal kartu-tiket" role="dialog" aria-modal="true" aria-labelledby="judul-tiket-habis">
                        <div class="artikel-download-modal-header">
                            <span class="artikel-download-label">🎟 Tiket unduhan</span>
                            <button type="button" class="artikel-download-close" aria-label="Tutup"><i class="fa fa-times"></i></button>
                        </div>
                        <h3 id="judul-tiket-habis">Tiketmu habis</h3>
                        <p class="kartu-tiket-teks">Selesaikan satu GATE untuk mendapat <strong>2 tiket</strong>, atau jadi <strong>Premium</strong> untuk unduh tanpa batas dan tanpa menunggu.</p>
                        <div class="kartu-tiket-aksi">
                            <button type="button" class="tombol-unduh" id="tiket-pakai-gate"><i class="fa fa-ticket"></i> Dapatkan tiket dengan GATE</button>
                            <a class="tombol-tiket-premium" href="/toko-premium.html"><i class="fa fa-star"></i> Dapatkan Premium</a>
                        </div>
                    </section>`;
                document.body.appendChild(kartu);
                document.body.classList.add('download-gate-terbuka');
                const tutup = (hasil) => {
                    kartu.remove();
                    document.body.classList.remove('download-gate-terbuka');
                    selesai(hasil);
                };
                kartu.querySelector('.artikel-download-backdrop').addEventListener('click', () => tutup('batal'));
                kartu.querySelector('.artikel-download-close').addEventListener('click', () => tutup('batal'));
                kartu.querySelector('#tiket-pakai-gate').addEventListener('click', () => tutup('gate'));
            });
        }
        async function siapkanDownloadGate() {
            if (!tombolGate) return;
            // P8 remains useful for UI hints, but P9 makes the server the final authority.
            tombolGate.addEventListener('click', async () => {
                tombolGate.disabled = true;
                try {
                    // Buat sesi tepat saat tombol ditekan. Server akan memeriksa
                    // status Premium/Admin/Owner pada saat itu juga. Untuk akun
                    // istimewa, response bypass=true sehingga download langsung
                    // dibuka tanpa timer; user biasa tetap mengikuti Download Gate.
                    const sesi = await mulaiSesiDownload();
                    if (sesi.bypass === true) {
                        await bukaDownloadIstimewa(idAddonSekarang);
                    } else if (sesi.habis === true) {
                        // Tiket habis: tawarkan GATE (+2 tiket) atau Premium.
                        const pilihan = await tampilkanKartuTiketHabis();
                        if (pilihan === 'gate') {
                            const sesiGate = await mulaiSesiDownload({ isiTiket: true });
                            await mulaiDownloadGate(sesiGate);
                            return;
                        }
                        tombolGate.disabled = false;
                    } else if (sesi.mode === 'tiket') {
                        // Masih punya tiket: langsung unduh tanpa menunggu.
                        await bukaEndpointDownload(sesi.gateToken);
                        resetTombolDownload();
                    } else {
                        await mulaiDownloadGate(sesi);
                    }
                } catch (error) {
                    console.error('Gagal menyiapkan Download Gate:', error);
                    alert(error.message || 'Download tidak dapat dimulai.');
                    tombolGate.disabled = false;
                }
            });
        }
        async function mulaiDownloadGate(sesiAwal = null) {
            let sesi = sesiAwal;
            try {
                if (!sesi) sesi = await mulaiSesiDownload();
                const artikel = ambilArtikelAcak();
                let iklan = null;
                try { iklan = await ambilIklanAcak(); } catch (_) { iklan = null; }
                const gambarArtikel = item['link gambar'] || '';
                // Durasi tunggu acak 10–20 detik (tidak boleh kurang dari waitSeconds server).
                const durasiDetik = Math.max(Number(sesi.waitSeconds) || 10, 10 + Math.floor(Math.random() * 11));
                let sisa = durasiDetik;
                const labelHeader = iklan ? '<i class="fa fa-bullhorn"></i> Promosi' : '<i class="fa fa-book"></i> Artikel singkat';
                // Konten tengah: kartu iklan (jika /iklan.json ada & valid) atau fallback ke artikel lama.
                let kontenTengah;
                if (iklan) {
                    const warnaIklan = iklan.warna || '#25D366';
                    const ikonIklan = iklan.ikon || 'fa-bullhorn';
                    kontenTengah = `
                        <style id="css-iklan-gate">
                        .iklan-kartu-mengambang{display:flex;align-items:center;gap:12px;padding:14px;border-radius:14px;background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.12);margin:2px 0 14px;animation:iklanMengambang 3s ease-in-out infinite}
                        @keyframes iklanMengambang{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
                        .iklan-ikon{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--iklan-warna,#25D366);color:#fff;font-size:20px;flex-shrink:0}
                        .iklan-info{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
                        .iklan-info strong{font-size:1rem;color:#fff}
                        .iklan-info span{font-size:.72rem;color:#aaa}
                        .iklan-badge{font-size:.62rem;padding:3px 8px;border-radius:999px;background:rgba(255,59,48,.15);color:#ff6b60;border:1px solid rgba(255,59,48,.3);white-space:nowrap}
                        .iklan-deskripsi{color:#ccc;font-size:.88rem;line-height:1.6;margin:0 0 14px;white-space:pre-line;max-height:132px;overflow-y:auto;padding-right:8px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) transparent}
                        .iklan-deskripsi::-webkit-scrollbar{width:6px}
                        .iklan-deskripsi::-webkit-scrollbar-thumb{background:rgba(255,255,255,.22);border-radius:999px}
                        .iklan-deskripsi::-webkit-scrollbar-track{background:transparent}
                        .iklan-gulir-hint{font-size:.66rem;color:#8a8f98;text-align:center;margin:-6px 0 12px;letter-spacing:.2px}
                        .iklan-gulir-hint i{margin-right:4px}
                        .iklan-tombol-cek{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:12px;border:none;cursor:pointer;background:var(--iklan-warna,#25D366);color:#fff;font-weight:600;font-size:.95rem;text-decoration:none;margin-bottom:14px;transition:transform .15s,opacity .15s}
                        .iklan-tombol-cek:hover{transform:translateY(-1px);opacity:.92}
                        </style>
                        <div class="iklan-kartu-mengambang" style="--iklan-warna:${escapeHtml(warnaIklan)}">
                            <div class="iklan-ikon"><i class="fa ${escapeHtml(ikonIklan)}"></i></div>
                            <div class="iklan-info">
                                <strong>${escapeHtml(iklan.nama || 'Channel Kami')}</strong>
                                <span>${escapeHtml(iklan.label || 'Ikuti kami')}</span>
                            </div>
                            <span class="iklan-badge">Promo</span>
                        </div>
                        <p class="iklan-deskripsi">${escapeHtml(iklan.deskripsi || '')}</p>
                        <a class="iklan-tombol-cek" href="${escapeHtml(iklan.link || '#')}" target="_blank" rel="noopener" style="--iklan-warna:${escapeHtml(warnaIklan)}">
                            <i class="fa fa-external-link"></i> Cek
                        </a>
                    `;
                } else {
                    kontenTengah = `
                        ${gambarArtikel ? `<img class="artikel-download-gambar" src="${escapeHtml(gambarArtikel)}" alt="${escapeHtml(item['nama file'])}" loading="eager" decoding="async">` : ''}
                        <div class="artikel-download-konten">
                            <h3 id="judul-artikel-download">${escapeHtml(artikel.judul)}</h3>
                            <p>${escapeHtml(artikel.isi)}</p>
                        </div>
                    `;
                }
                const overlayLama = document.getElementById('artikel-download-overlay');
                if (overlayLama) overlayLama.remove();
                const overlay = document.createElement('div');
                overlay.id = 'artikel-download-overlay';
                overlay.className = 'artikel-download-overlay';
                overlay.innerHTML = `
                    <div class="artikel-download-backdrop"></div>
                    <section class="artikel-download-modal" role="dialog" aria-modal="true" aria-labelledby="judul-artikel-download">
                        <div class="artikel-download-modal-header">
                            <span class="artikel-download-label">${labelHeader}</span>
                            <button type="button" class="artikel-download-close" aria-label="Tutup">
                                <i class="fa fa-times"></i>
                            </button>
                        </div>
                        ${kontenTengah}
                        ${sesi.mode === 'isi' ? '<p class="gate-info-tiket">🎟 Setelah selesai kamu mendapat 2 tiket, dan 1 langsung dipakai untuk unduhan ini.</p>' : ''}
                        <div class="artikel-download-timer">
                            <div class="artikel-download-waktu">
                                <i class="fa fa-clock"></i>
                                <div><small>Waktu tersisa</small><strong id="artikel-download-sisa">${sisa} detik</strong></div>
                            </div>
                            <div class="artikel-download-progress"><span id="artikel-download-progress-bar"></span></div>
                            <button type="button" class="tombol-unduh artikel-download-lanjut" id="artikel-download-lanjut" disabled>
                                <i class="fa fa-lock"></i> Tunggu ${sisa} detik
                            </button>
                        </div>
                    </section>
                `;
                document.body.appendChild(overlay);
                document.body.classList.add('download-gate-terbuka');
                tombolGate.hidden = true;
                // Jika deskripsi iklan kepanjangan, tampilkan petunjuk bisa digulir
                const deskIklan = overlay.querySelector('.iklan-deskripsi');
                if (deskIklan && deskIklan.scrollHeight > deskIklan.clientHeight + 2) {
                    const hintGulir = document.createElement('div');
                    hintGulir.className = 'iklan-gulir-hint';
                    hintGulir.innerHTML = '<i class="fa fa-angle-double-down"></i> Gulir untuk baca selengkapnya';
                    deskIklan.after(hintGulir);
                }
                const modal = overlay.querySelector('.artikel-download-modal');
                const tombolTutup = overlay.querySelector('.artikel-download-close');
                const tombolLanjut = overlay.querySelector('#artikel-download-lanjut');
                const teksSisa = overlay.querySelector('#artikel-download-sisa');
                const progressBar = overlay.querySelector('#artikel-download-progress-bar');
                const backdrop = overlay.querySelector('.artikel-download-backdrop');
                let interval = null;
                const tutupGate = () => {
                    if (interval) clearInterval(interval);
                    overlay.remove();
                    document.body.classList.remove('download-gate-terbuka');
                    resetTombolDownload();
                };
                tombolTutup?.addEventListener('click', tutupGate);
                backdrop?.addEventListener('click', tutupGate);
                modal?.addEventListener('click', (event) => event.stopPropagation());
                interval = setInterval(() => {
                    sisa--;
                    if (teksSisa) teksSisa.textContent = `${Math.max(sisa, 0)} detik`;
                    if (progressBar) {
                        const persen = Math.min(100, ((durasiDetik - sisa) / durasiDetik) * 100);
                        progressBar.style.width = `${persen}%`;
                    }
                    if (sisa > 0) {
                        if (tombolLanjut) tombolLanjut.innerHTML = '<i class="fa fa-lock"></i> Tunggu ' + sisa + ' detik';
                        return;
                    }
                    clearInterval(interval);
                    interval = null;
                    if (teksSisa) teksSisa.textContent = 'Selesai';
                    if (progressBar) progressBar.style.width = '100%';
                    if (tombolLanjut) {
                        tombolLanjut.disabled = false;
                        tombolLanjut.innerHTML = '<i class="fa fa-download"></i> Unduh File';
                        tombolLanjut.classList.add('siap');
                    }
                }, 1000);
                tombolLanjut?.addEventListener('click', async () => {
                    if (tombolLanjut.disabled) return;
                    try {
                        // Server checks the real readyAt time; client timer alone is not trusted.
                        await bukaEndpointDownload(sesi.gateToken);
                        overlay.remove();
                        document.body.classList.remove('download-gate-terbuka');
                        resetTombolDownload();
                    } catch (error) {
                        console.error('Gagal membuka download:', error);
                        alert(error.message || 'Download tidak dapat dibuka.');
                    }
                }, { once: true });
            } catch (error) {
                console.error('Gagal memulai Download Gate:', error);
                alert(error.message || 'Download tidak dapat dimulai.');
                resetTombolDownload();
            }
        }
        siapkanDownloadGate();
        terapkanGayaTombolUnduh();
        // === FUNGSI KOMENTAR ===
        siapkanKomentar();
    } catch (error) {
        console.error('Error memuat detail:', error);
        wadah.innerHTML = `<div class="pesan-kosong"><i class="fa fa-exclamation-triangle"></i><p>Gagal memuat data</p></div>`;
    }
}
function siapkanKomentar() {
    const form = document.querySelector(".form-komentar");
    if (!form) return;
    actualizarAksesKomentarFallback();
    mulaiPantauKomentar();
}
function mulaiPantauKomentar() {
    if (!idAddonSekarang) return;
    const daftar = document.getElementById('daftar-komentar');
    if (!daftar) return;
    const komentarRef = ref(db, `komentar/${idAddonSekarang}`);
    onValue(komentarRef, (snapshot) => {
        if (!snapshot.exists()) {
            daftar.innerHTML = `<div class="pesan-kosong-komentar">Belum ada komentar, jadilah yang pertama!</div>`;
            return;
        }
        const semua = [];
        snapshot.forEach((child) => {
            const data = child.val() || {};
            semua.push({
                id: child.key,
                isi: data.isi || '',
                waktu: Number(data.waktu) || 0,
                username: data.username || 'Pengguna',
                uid: data.uid || '',
                parentId: data.parentId || null,
                replyTo: data.replyTo || null
            });
        });
        semua.sort((a, b) => b.waktu - a.waktu);
        renderKomentar(daftar, semua);
    }, (error) => {
        console.error('Gagal memuat komentar:', error);
        daftar.innerHTML = `<div class="pesan-kosong-komentar">Komentar tidak dapat dimuat.</div>`;
    });
}
function renderKomentar(daftar, semua) {
    const map = new Map(semua.map(k => [k.id, k]));
    const anak = new Map();
    semua.forEach((komen) => {
        const parent = komen.parentId && map.has(komen.parentId) ? komen.parentId : null;
        if (!anak.has(parent)) anak.set(parent, []);
        anak.get(parent).push(komen);
    });
    anak.forEach((list) => list.sort((a, b) => b.waktu - a.waktu));
    const roots = anak.get(null) || [];
    if (!roots.length && semua.length) {
        daftar.innerHTML = semua.map(k => buatKomentarHtml(k, 0, anak, map)).join('');
    } else {
        daftar.innerHTML = roots.map(k => buatKomentarHtml(k, 0, anak, map)).join('');
    }
    pasangTombolKomentar(anak, map);
    muatBadgeRankKomentar(daftar, semua);
    muatCincinKomentar(daftar);
}
async function muatCincinKomentar(daftar) {
    try {
        const peta = await ambilTierPublik();
        if (!peta.size) return;
        daftar.querySelectorAll('.avatar[data-uid]').forEach((el) => {
            const tier = peta.get(el.dataset.uid);
            if (tier) pasangTier(el, tier);
        });
    } catch (e) { console.warn('Cincin Premium:', e); }
}
async function muatBadgeRankKomentar(daftar, semua) {
    const uids = [...new Set(semua.map(item => item.uid).filter(Boolean))];
    await Promise.all(uids.map(async (uid) => {
        try {
            const snap = await get(ref(db, `xp_rank/${uid}`));
            if (!snap.exists()) return;
            const data = snap.val() || {};
            const rank = String(data.rank || '').slice(0, 30);
            const level = Math.max(1, Number(data.level) || 1);
            const icon = String(data.icon || '').slice(0, 8);
            if (!rank) return;
            daftar.querySelectorAll(`[data-rank-uid="${CSS.escape(uid)}"]`).forEach((badge) => {
                badge.textContent = `${icon} ${rank} · Lv. ${level}`;
                badge.hidden = false;
                badge.title = `${rank}, Level ${level}`;
            });
        } catch (error) { console.warn('Rank komentar tidak dapat dimuat:', error); }
    }));
}

function warnaNamaKomentar(username) {
    const warna = ['#ff6b6b','#4dabf7','#51cf66','#fcc419','#cc5de8','#20c997','#ff922b','#748ffc'];
    let hash = 0; const teks = String(username || 'Pengguna');
    for (let i = 0; i < teks.length; i++) { hash = ((hash << 5) - hash) + teks.charCodeAt(i); hash |= 0; }
    return warna[Math.abs(hash) % warna.length];
}
function buatKomentarHtml(komen, level, anak, map) {
    const namaMentah = komen.username || 'Pengguna';
    const nama = escapeHtml(namaMentah);
    const warnaNama = warnaNamaKomentar(namaMentah);
    const isi = escapeHtml(komen.isi);
    const waktu = formatWaktuKomentar(komen.waktu);
    const anakKomentar = anak.get(komen.id) || [];
    const jumlahBalasan = hitungSemuaBalasan(komen.id, anak);
    const margin = Math.min(level, 6) * 22;
    const avatar = avatarHtml({ nama: namaMentah, uid: komen.uid, milik: !!komen.uid && komen.uid === (auth.currentUser && auth.currentUser.uid), ukuran: 'sm' });
    const replyInfo = komen.replyTo ? `<span class="komentar-membalas">membalas @${escapeHtml(komen.replyTo)}</span>` : '';
    return `
        <div class="item-komentar item-komentar-level-${Math.min(level, 6)}" data-id="${escapeHtml(komen.id)}" style="--indent:${margin}px">
            <div class="komentar-kepala">
                <div class="komentar-pengguna">
                    ${avatar}
                    <strong class="nama-pengguna-komentar" style="--warna-nama:${warnaNama}">@${nama}</strong><span class="komentar-rank" data-rank-uid="${escapeHtml(komen.uid || '')}" title="Wood, Level 1" style="font-size:10px;padding:2px 6px;border-radius:999px;background:rgba(100,160,220,.14);border:1px solid rgba(100,160,220,.25);color:#9ecbff;white-space:nowrap">🪵 Wood · Lv. 1</span>${replyInfo}
                </div>
                <span>${waktu}</span>
            </div>
            <div class="komentar-isi">${isi}</div>
            <div class="komentar-aksi">
                <button type="button" class="tombol-reply" data-reply-id="${escapeHtml(komen.id)}" data-reply-name="${escapeHtml(komen.username)}">
                    <i class="fa fa-reply"></i> Balas
                </button>
                ${jumlahBalasan > 0 ? `
                    <button type="button" class="tombol-lihat-balasan" data-toggle-id="${escapeHtml(komen.id)}">
                        <i class="fa fa-comments"></i> Lihat ${jumlahBalasan} balasan
                    </button>` : ''}
            </div>
            <div class="form-reply" id="form-reply-${escapeHtml(komen.id)}"></div>
            <div class="daftar-balasan" id="balasan-${escapeHtml(komen.id)}" hidden>
                ${anakKomentar.map(child => buatKomentarHtml(child, level + 1, anak, map)).join('')}
            </div>
        </div>`;
}
function hitungSemuaBalasan(parentId, anak) {
    const list = anak.get(parentId) || [];
    let total = list.length;
    list.forEach(k => total += hitungSemuaBalasan(k.id, anak));
    return total;
}
function pasangTombolKomentar(anak, map) {
    document.querySelectorAll('.tombol-lihat-balasan').forEach((tombol) => {
        tombol.addEventListener('click', () => {
            const id = tombol.dataset.toggleId;
            const wadah = document.getElementById(`balasan-${id}`);
            if (!wadah) return;
            const tersembunyi = wadah.hidden;
            wadah.hidden = !tersembunyi;
            const jumlah = hitungSemuaBalasan(id, anak);
            tombol.innerHTML = tersembunyi
                ? `<i class="fa fa-comments"></i> Sembunyikan ${jumlah} balasan`
                : `<i class="fa fa-comments"></i> Lihat ${jumlah} balasan`;
        });
    });
    document.querySelectorAll('.tombol-reply').forEach((tombol) => {
        tombol.addEventListener('click', () => {
            if (!usuarioActual) {
                tampilkanKartuLoginKomentar();
                return;
            }
            const id = tombol.dataset.replyId;
            const nama = tombol.dataset.replyName || 'Pengguna';
            const form = document.getElementById(`form-reply-${id}`);
            if (!form) return;
            if (form.innerHTML.trim()) {
                form.innerHTML = '';
                return;
            }
            form.innerHTML = `
                <div class="kotak-reply">
                    <div class="reply-ke">Membalas @${escapeHtml(nama)}</div>
                    <textarea class="input-reply" maxlength="300" placeholder="Tulis balasan..."></textarea>
                    <div class="batas-reply">
                        <span class="jumlah-reply">0/300</span>
                        <div>
                            <button type="button" class="tombol-batal-reply">Batal</button>
                            <button type="button" class="tombol-kirim-reply">Kirim</button>
                        </div>
                    </div>
                </div>`;
            const input = form.querySelector('.input-reply');
            const jumlah = form.querySelector('.jumlah-reply');
            input.addEventListener('input', () => jumlah.textContent = `${input.value.length}/300`);
            form.querySelector('.tombol-batal-reply').addEventListener('click', () => form.innerHTML = '');
            form.querySelector('.tombol-kirim-reply').addEventListener('click', () => kirimBalasan(id, nama, input, form));
            input.focus();
        });
    });
}
async function kirimBalasan(parentId, parentUsername, input, form) {
    const isi = input.value.trim();
    if (!isi || isi.length > 300 || !usuarioActual || !idAddonSekarang) return;
    try {
        const token = await usuarioActual.getIdToken();
        const saveResponse = await fetch('/api/notifications?action=comment_create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ addonId: idAddonSekarang, isi, parentId })
        });
        const saved = await saveResponse.json().catch(() => ({}));
        if (!saveResponse.ok || !saved.ok) { const e = new Error(saved.error || 'Balasan gagal disimpan.'); e.pesanServer = true; throw e; }
        // Notifikasi tetap menggunakan jalur lama setelah balasan tersimpan.
        try {
            const response = await fetch('/api/notifications?action=create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ addonId: idAddonSekarang, parentId, replyId: saved.commentId, detailSlug: slugSekarang || idAddonSekarang, namaAddon: namaAddonSekarang || '' })
            });
            if (!response.ok) console.warn('Notifikasi balasan tidak terkirim:', response.status);
        } catch (e) { console.warn('Gagal kirim notifikasi balasan:', e); }
        form.innerHTML = '';
        tampilkanNotif('notif-komen');
    } catch (err) {
        console.error('Gagal kirim balasan:', err);
        alert(err && err.pesanServer ? err.message : 'Gagal mengirim balasan, coba lagi nanti!');
    }
}
function tampilkanKartuLoginKomentar() {
    const form = document.querySelector('.form-komentar');
    if (!form) return;
    form.innerHTML = `
        <div class="kartu-login-komentar">
            <i class="fa fa-lock"></i>
            <strong>Login diperlukan</strong>
            <p>Silakan login atau daftar terlebih dahulu untuk membalas komentar.</p>
            <a href="/profil" class="tombol-utama">Login / Daftar</a>
        </div>`;
}
function formatWaktuKomentar(timestamp) {
    if (!timestamp) return 'baru saja';
    const selisih = Math.max(0, Date.now() - timestamp);
    const detik = Math.floor(selisih / 1000);
    if (detik < 60) return 'baru saja';
    const menit = Math.floor(detik / 60);
    if (menit < 60) return `${menit} menit lalu`;
    const jam = Math.floor(menit / 60);
    if (jam < 24) return `${jam} jam lalu`;
    const hari = Math.floor(jam / 24);
    if (hari < 30) return `${hari} hari lalu`;
    return new Date(timestamp).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}
function actualizarAksesKomentarFallback() {
    if (!authResuelta) return;
    actualizarAksesKomentar();
    if (!usuarioActual) return;
    const tombolKirim = document.getElementById('tombol-kirim');
    const inputKomen = document.getElementById('input-komentar');
    const jumlahKarakter = document.getElementById('jumlah-karakter');
    if (!inputKomen || !tombolKirim || !jumlahKarakter) return;
    tombolKirim.addEventListener('click', async () => {
        const isi = inputKomen.value.trim();
        if (!isi || isi.length > 300) return;
        if (!idAddonSekarang) { alert('ID addon tidak ditemukan!'); return; }
        if (!usuarioActual) { actualizarAksesKomentar(); return; }
        try {
            const token = await usuarioActual.getIdToken();
            const response = await fetch('/api/notifications?action=comment_create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ addonId: idAddonSekarang, isi })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.ok) { const e = new Error(result.error || 'Komentar gagal disimpan.'); e.pesanServer = true; throw e; }
            inputKomen.value = '';
            jumlahKarakter.textContent = '0/300';
            tampilkanNotif('notif-komen');
        } catch (err) {
            console.error('Gagal kirim komentar:', err);
            alert(err && err.pesanServer ? err.message : 'Gagal mengirim komentar, coba lagi nanti!');
        }
    });
}
// Cegah XSS — bersihkan teks, termasuk tanda kutip agar aman di dalam atribut
function escapeHtml(teks) {
    return String(teks ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function tampilkanNotif(id) {
    const notif = document.getElementById(id);
    if (!notif) return;
    notif.classList.add('tampil');
    setTimeout(() => notif.classList.remove('tampil'), 2500);
}
window.salinLink = function(link) {
    navigator.clipboard.writeText(link)
        .then(() => tampilkanNotif('notif-salin'))
        .catch(() => alert('Gagal menyalin link!'));
};
document.addEventListener('DOMContentLoaded', tampilkanDetail);
