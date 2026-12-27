// Nama publik akun di sisi server (sama dengan aturan di auth.js dan comment_create):
// akun username -> username, akun Google -> nama pilihan atau Pemain_xxxxxx, lainnya -> bagian email.
const DOMAIN_INTERNAL = '@mcaddon-6c691.firebaseapp.com';
const MARKER = 'https://mcaddon-6c691.firebaseapp.com/#nama-aman';

function namaPublikAkun(akun) {
  const email = String(akun.email || '');
  if (email.endsWith(DOMAIN_INTERNAL)) return email.slice(0, -DOMAIN_INTERNAL.length);
  const google = (akun.providerData || []).some((p) => p.providerId === 'google.com');
  if (google) {
    const dn = String(akun.displayName || '');
    if (akun.photoURL === MARKER && /^[A-Za-z0-9_]{3,20}$/.test(dn)) return dn;
    return 'Pemain_' + String(akun.uid).slice(0, 6).toLowerCase();
  }
  return (email.includes('@') ? email.split('@')[0] : String(akun.displayName || 'Pengguna')).slice(0, 80);
}

module.exports = { namaPublikAkun };
