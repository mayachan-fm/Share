// efek-premium.js — Efek animasi untuk tema Premium, mengikuti class pada <html>.
// naik: arah gerak (px/detik, negatif = ke atas), kedip: partikel berkelap-kelip.
const EFEK = {
  gaming: { bentuk: 'bulat', warna: ['#ff4030', '#ff8a30', '#ffc04d'], naik: -60, ukuran: [1.5, 3.5], jumlah: 60, cahaya: 10 },
  terang: { bentuk: 'gelembung', warna: ['#2563eb', '#38bdf8', '#818cf8'], naik: -25, ukuran: [5, 16], jumlah: 24, cahaya: 0 },
  pixel:  { bentuk: 'kotak', warna: ['#72c13f', '#4e8a2c', '#8b5a2b', '#a9d86e'], naik: 45, ukuran: [3, 6], jumlah: 45, cahaya: 0 },
  banner: { bentuk: 'konfeti', warna: ['#38bdf8', '#f472b6', '#facc15', '#4ade80'], naik: 55, ukuran: [3, 6], jumlah: 45, cahaya: 0 },
  neon:   { bentuk: 'garis', warna: ['#a855f7', '#22d3ee', '#f0abfc'], naik: 150, ukuran: [1, 2.5], jumlah: 40, cahaya: 12 },
  emas:   { bentuk: 'kilau', warna: ['#e8b25a', '#ffe29a', '#fff4d0'], naik: 14, ukuran: [3, 8], jumlah: 40, cahaya: 8, kedip: true }
};

const diam = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let canvas = null, ctx, frame = 0, aktif = null, partikel = [], L = 0, T = 0, lalu = 0;
const acak = (a, b) => a + Math.random() * (b - a);

function ukur() {
  const r = window.devicePixelRatio || 1;
  L = window.innerWidth; T = window.innerHeight;
  canvas.width = L * r; canvas.height = T * r;
  ctx.setTransform(r, 0, 0, r, 0, 0);
}

function buat(e, acakY) {
  return {
    x: Math.random() * L,
    y: acakY ? Math.random() * T : (e.naik < 0 ? T + 20 : -20),
    r: acak(e.ukuran[0], e.ukuran[1]),
    v: e.naik * acak(0.6, 1.4),
    fase: acak(0, 6.28),
    warna: e.warna[Math.floor(Math.random() * e.warna.length)]
  };
}

function lukis(e, p) {
  const r = p.r;
  ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = p.warna;
  ctx.shadowBlur = e.cahaya;
  ctx.globalAlpha = e.kedip ? 0.2 + 0.7 * Math.abs(Math.sin(p.fase * 2)) : 0.75;
  ctx.beginPath();
  if (e.bentuk === 'kotak') {
    ctx.fillRect(Math.round(p.x), Math.round(p.y), r * 2, r * 2);
  } else if (e.bentuk === 'konfeti') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.fase * 2);
    ctx.fillRect(-r, -r / 2, r * 2, r);
    ctx.restore();
  } else if (e.bentuk === 'garis') {
    ctx.fillRect(p.x, p.y, r, r * 14);
  } else if (e.bentuk === 'kilau') {
    ctx.moveTo(p.x, p.y - r);
    ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r);
    ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
    ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
    ctx.fill();
  } else {
    ctx.arc(p.x, p.y, r, 0, 6.29);
    if (e.bentuk === 'gelembung') { ctx.globalAlpha = 0.35; ctx.lineWidth = 1.5; ctx.stroke(); }
    else ctx.fill();
  }
}

function gambar(waktu) {
  const dt = Math.min((waktu - lalu) / 1000, 0.05) || 0;
  lalu = waktu;
  const e = EFEK[aktif];
  ctx.clearRect(0, 0, L, T);
  partikel.forEach((p, i) => {
    p.y += p.v * dt;
    p.fase += dt;
    if (e.bentuk !== 'garis') p.x += Math.sin(p.fase) * 16 * dt;
    if (p.y < -40 || p.y > T + 40) partikel[i] = buat(e, false);
    lukis(e, p);
  });
  frame = requestAnimationFrame(gambar);
}

function matikan() {
  if (!canvas) return;
  cancelAnimationFrame(frame);
  window.removeEventListener('resize', ukur);
  canvas.remove();
  canvas = null;
  aktif = null;
}

function periksa() {
  const nama = Object.keys(EFEK).find(n => document.documentElement.classList.contains('tema-' + n)) || null;
  if (nama === aktif) return;
  matikan();
  if (!nama || diam) return;
  aktif = nama;
  canvas = document.createElement('canvas');
  canvas.id = 'efek-premium';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9000';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  ukur();
  window.addEventListener('resize', ukur);
  const e = EFEK[nama];
  partikel = Array.from({ length: L < 600 ? e.jumlah : e.jumlah * 2 }, () => buat(e, true));
  frame = requestAnimationFrame(gambar);
}

new MutationObserver(periksa).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
periksa();
