// animasi-unduh.js — animasi tunggu saat server menyiapkan download.
const TIPS = [
  'Menambang file kamu...', 'Menyusun blok demi blok...', 'Memeriksa peti harta...',
  'Tip: unduh addon menambah XP kalau kamu login.', 'Sebentar lagi sampai...'
];
let aktif = 0, lapisan = null, jedaTampil = 0, gantiTeks = 0;

function tampil() {
  lapisan = document.createElement('div');
  lapisan.setAttribute('role', 'status');
  lapisan.innerHTML = `<style>
    .au-latar{position:fixed;inset:0;z-index:20000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;background:rgba(0,0,0,.75);color:#fff;text-align:center;font-weight:700}
    .au-blok{width:48px;height:48px;border-radius:6px;background:linear-gradient(#72c13f 35%,#8b5a2b 35%);animation:auLompat .7s ease-in-out infinite alternate}
    .au-jalur{width:min(240px,70vw);height:10px;border-radius:9px;background:#333;overflow:hidden}
    .au-jalur i{display:block;width:40%;height:100%;background:#72c13f;animation:auJalan 1s ease-in-out infinite}
    @keyframes auLompat{to{transform:translateY(-28px) rotate(90deg)}}
    @keyframes auJalan{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
    @media (prefers-reduced-motion:reduce){.au-blok{animation:none}}
  </style><div class="au-latar"><div class="au-blok"></div><div class="au-jalur"><i></i></div><div class="au-teks">${TIPS[0]}</div></div>`;
  document.body.appendChild(lapisan);
  let n = 0;
  gantiTeks = setInterval(() => { lapisan.querySelector('.au-teks').textContent = TIPS[++n % TIPS.length]; }, 1400);
}

export async function fetchDenganAnimasi(url, opsi) {
  // Tampil hanya kalau server butuh lebih dari 0,15 detik, supaya tidak berkedip.
  if (aktif++ === 0) jedaTampil = setTimeout(tampil, 150);
  try {
    return await fetch(url, opsi);
  } finally {
    if (--aktif === 0) {
      clearTimeout(jedaTampil);
      clearInterval(gantiTeks);
      if (lapisan) lapisan.remove();
      lapisan = null;
    }
  }
}
