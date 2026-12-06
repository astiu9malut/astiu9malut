/* ASTI U9 Maluku Utara - app.js (frontend GitHub Pages, backend Google Apps Script REST API) */
// ===== BLOK: SCRIPT_CORE =====
const S = {
  token: bacaSesi(),
  hash: 'beranda',
  pengguna: null,
  pilihan: null,
  maksMB: 5,
  publik: null,
  publikKotor: false,
  memuatPublik: null,
  data: {},
  dashboard: null,
  dashboardKotor: false,
  galeriTipe: 'Photo',
  galeriBatas: 6,
  heroIndex: 0,
  heroTimer: null,
  profilId: '',
  dokProfil: {},
  dokAktif: null,
  grafik: {},
  janjiChart: null,
  urlViewer: '',
  captchaId: '',
  wajibGantiPw: false,
  modalTerbuka: []
};

const POSISI = ['Goalkeepers', 'Defenders', 'Midfielders', 'Forwards'];
// Coach & Officials: disimpan di data Pemain dengan Posisi ini, tampil di halaman Tim tanpa halaman profil.
const POSISI_OFFICIAL = 'Coach & Officials';
const JABATAN = ['Team Manager', 'Head Coach', 'Assistant Coach', 'Analyst', 'Physical Coach', 'GK Coach', 'Team Secretary', 'Media Officer', 'Photographer & Videographer'];
function isOfficial(p) { return !!p && p.Posisi === POSISI_OFFICIAL; }
function urutPosisi(p) { const i = POSISI.indexOf(p.Posisi); return i === -1 ? POSISI.length : i; }
function urutJabatan(p) { const i = JABATAN.indexOf(p.Jabatan); return i === -1 ? JABATAN.length : i; }
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN3 = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const FUNGSI_PUBLIK = ['muatPublik', 'kirimPesan', 'buatCaptcha', 'login', 'unduhWallpaper'];
const URL_CHART = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

function bacaSesi() {
  try { return sessionStorage.getItem('astiToken') || ''; } catch (e) { return ''; }
}
function simpanSesi(t) {
  try { if (t) sessionStorage.setItem('astiToken', t); else sessionStorage.removeItem('astiToken'); } catch (e) { /* penyimpanan tidak tersedia */ }
}

function esc(v) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function urlAman(u) { return /^https?:\/\/[^\s<>"']+$/i.test(String(u || '')) ? String(u) : ''; }
function cssUrl(u) { return encodeURI(u).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29'); }
function ikon(id, kelas) { return '<svg class="' + (kelas || 'ikon-kecil') + '"><use href="#' + id + '"/></svg>'; }
function gambar(url, alt, kelas, grup) {
  const u = urlAman(url);
  if (u) return '<img src="' + esc(u) + '" alt="' + esc(alt || '') + '" loading="lazy"' + (kelas ? ' class="' + kelas + '"' : '') +
    (grup ? ' data-lightbox="' + esc(grup) + '" data-judul="' + esc(alt || '') + '"' : '') + '>';
  return '<div class="gambar-kosong">' + ikon('i-gambar', 'ikon') + '</div>';
}

// Pemanggil API Google Apps Script (fetch). Data publik lewat GET, aksi lain lewat POST
// dengan header text/plain (application/json memicu CORS preflight yang ditolak Apps Script).
const AKSI_GET = { muatPublik: 'publik', buatCaptcha: 'captcha' };

async function kirimKeApi(fungsi, args) {
  if (!GAS_URL || GAS_URL.indexOf('XXXX') !== -1) throw new Error('Alamat server belum diatur. Isi GAS_URL di js/config.js.');
  const kendali = new AbortController();
  const batas = setTimeout(function () { kendali.abort(); }, 90000);
  let res;
  try {
    if (AKSI_GET[fungsi]) {
      res = await fetch(GAS_URL + '?action=' + AKSI_GET[fungsi] + '&_=' + Date.now(), { signal: kendali.signal });
    } else {
      res = await fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: fungsi, args: args }),
        signal: kendali.signal
      });
    }
  } catch (err) {
    throw new Error(err.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Gagal terhubung ke server. Periksa koneksi internet Anda.');
  } finally {
    clearTimeout(batas);
  }
  let hasil;
  try { hasil = await res.json(); } catch (e) { throw new Error('Respons server tidak valid. Pastikan Web App sudah di-deploy dengan akses "Anyone".'); }
  return hasil;
}

async function panggil(fungsi) {
  const args = Array.prototype.slice.call(arguments, 1);
  if (FUNGSI_PUBLIK.indexOf(fungsi) === -1) args.unshift(S.token);
  const res = await kirimKeApi(fungsi, args);
  if (res && res.ok) return res.data;
  const pesan = (res && res.pesan) || 'Terjadi kesalahan di server.';
  if (/Sesi berakhir|Akun tidak aktif/.test(pesan)) sesiHabis(pesan);
  throw new Error(pesan);
}

function toast(pesan, jenis) {
  const el = document.createElement('div');
  el.className = 'toast toast-' + (jenis || 'info');
  el.setAttribute('role', 'status');
  el.innerHTML = ikon(jenis === 'sukses' ? 'i-cek' : jenis === 'gagal' ? 'i-x' : 'i-info') + '<span>' + esc(pesan) + '</span>';
  $('#toast-wadah').appendChild(el);
  setTimeout(function () { el.classList.add('hilang'); setTimeout(function () { el.remove(); }, 220); }, jenis === 'gagal' ? 5200 : 3200);
}
function gagal(e) { toast(e && e.message ? e.message : String(e), 'gagal'); }

function tombolMemuat(btn, aktif) {
  if (!btn) return;
  btn.disabled = aktif;
  btn.classList.toggle('memuat', aktif);
}

function jeda(fn, ms) {
  let t = null;
  return function () { const a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms || 250); };
}

function bukaModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.hidden = false;
  if (S.modalTerbuka.indexOf(id) === -1) S.modalTerbuka.push(id);
  document.body.classList.add('modal-terbuka');
}
function tutupModal(id) {
  if (id === 'modal-gantipw' && S.wajibGantiPw) return;
  if (id === 'modal-konfirmasi' && $('#btn-konfirmasi-batal').onclick) { $('#btn-konfirmasi-batal').onclick(); return; }
  const m = document.getElementById(id);
  if (!m) return;
  m.hidden = true;
  S.modalTerbuka = S.modalTerbuka.filter(function (x) { return x !== id; });
  if (!S.modalTerbuka.length) document.body.classList.remove('modal-terbuka');
  // Batal / X: buang isian yang belum disimpan.
  $$('form', m).forEach(function (f) { f.reset(); $$('.salah', f).forEach(function (el) { el.classList.remove('salah'); }); });
  if (id === 'modal-dokumen') { $('#dok-file').value = ''; $('#dok-catatan').value = ''; }
  if (id === 'video-modal') $('#video-isi').innerHTML = '';
  if (id === 'lightbox') $('#lb-img').removeAttribute('src');
  if (id === 'modal-kupon') { S.bzAntre = null; $('#kupon-foto').innerHTML = ''; }
  if (id === 'modal-viewer') {
    if (S.urlViewer) URL.revokeObjectURL(S.urlViewer);
    S.urlViewer = '';
    $('#viewer-isi').innerHTML = '';
  }
}

function konfirmasi(teks, labelYa) {
  return new Promise(function (resolve) {
    $('#konfirmasi-teks').textContent = teks;
    $('#btn-konfirmasi-ya').textContent = labelYa || 'Ya, Hapus';
    const selesai = function (hasil) {
      $('#btn-konfirmasi-ya').onclick = null;
      $('#btn-konfirmasi-batal').onclick = null;
      tutupModal('modal-konfirmasi');
      resolve(hasil);
    };
    $('#btn-konfirmasi-ya').onclick = function () { selesai(true); };
    $('#btn-konfirmasi-batal').onclick = function () { selesai(false); };
    bukaModal('modal-konfirmasi');
  });
}

function pecahTgl(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t || '');
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
function tglPanjang(t) {
  const p = pecahTgl(t); if (!p) return '-';
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
  return HARI[dt.getUTCDay()] + ', ' + p.d + ' ' + BULAN[p.m - 1] + ' ' + p.y;
}
function tglSingkat(t) { const p = pecahTgl(t); return p ? p.d + ' ' + BULAN[p.m - 1].slice(0, 3) + ' ' + p.y : '-'; }
function tglBio(t) { const p = pecahTgl(t); return p ? p.d + ' ' + BULAN[p.m - 1].toUpperCase() + ' ' + p.y : '-'; }
function namaBulan(kunci) { const p = kunci.split('-'); return BULAN[+p[1] - 1] + ' ' + p[0]; }
function posisiTunggal(p) { return String(p || '').replace(/s$/, ''); }

const pengamat = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entri) {
  entri.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('terlihat'); pengamat.unobserve(e.target); } });
}, { threshold: 0.12 }) : null;
function amati(root) {
  $$('.animasi-muncul:not(.terlihat)', root).forEach(function (el) {
    if (pengamat) pengamat.observe(el); else el.classList.add('terlihat');
  });
}

function sesiHabis(pesan) {
  if (!S.token) return;
  S.token = ''; S.buku = null; S.pengguna = null; S.wajibGantiPw = false;
  simpanSesi('');
  document.body.classList.remove('peran-pengurus');
  perbaruiNavLogin();
  toast(pesan || 'Sesi berakhir. Silakan login kembali.', 'info');
  pergi('login', true);
}
// ===== AKHIR BLOK: SCRIPT_CORE =====


// ===== BLOK: NAVIGASI =====
// Navigasi berbasis hash (#beranda, #pemain/PMN-001, #admin/m3) tanpa memuat ulang halaman.
function pergi(tujuan, ganti) {
  const h = String(tujuan || 'beranda').replace(/^#/, '') || 'beranda';
  if (h === S.hash && !ganti) { rute(); return; }
  S.hash = h;
  if (location.hash.slice(1) !== h) {
    if (ganti) history.replaceState(null, '', '#' + h);
    else history.pushState(null, '', '#' + h);
  }
  rute();
}

function klikTautan(e) {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  pergi(a.getAttribute('href'));
}

function rute() {
  const h = S.hash || 'beranda';
  const bagian = h.split('/');
  if (bagian[0] === 'admin') { masukAdmin(bagian[1] || 'm1'); return; }
  if (bagian[0] === 'login' && S.token) { pergi('admin/m1', true); return; }
  tampilSitus();
  const peta = { beranda: 'beranda', jadwal: 'jadwal', tim: 'tim', pemain: 'profil', galeri: 'galeri', prestasi: 'prestasi', kontak: 'kontak', login: 'login' };
  const hal = peta[bagian[0]] || 'beranda';
  S.profilId = hal === 'profil' ? decodeURIComponent(bagian[1] || '') : '';
  S.timTab = hal === 'tim' && bagian[1] === 'buku' ? 'buku' : 'daftar';
  tampilHal(hal);
}

function tampilSitus() {
  document.documentElement.classList.remove('mode-admin');
  $('#area-admin').hidden = true;
  $('#situs').hidden = false;
  if (S.publikKotor) { S.publikKotor = false; muatDataPublik(); }
}

function tampilHal(hal) {
  $$('.hal').forEach(function (s) { s.hidden = s.id !== 'hal-' + hal; });
  const navAktif = hal === 'profil' ? 'tim' : hal;
  $$('.nav-link[data-hal]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.hal === navAktif); });
  $('#situs-header').classList.toggle('header-profil', hal === 'profil');
  tutupBurger();
  window.scrollTo(0, 0);
  renderHal(hal);
}

function renderHal(hal) {
  if (hal === 'tim' && S.timTab === 'buku') { renderTim(); return; }
  if (!S.publik) return;
  if (hal === 'beranda') renderBeranda();
  else if (hal === 'jadwal') renderJadwal();
  else if (hal === 'tim') renderTim();
  else if (hal === 'profil') renderProfil();
  else if (hal === 'galeri') renderGaleri();
  else if (hal === 'prestasi') renderPrestasi();
  else if (hal === 'kontak') siapkanCaptchaKontak();
  amati();
}

function halSekarang() {
  const s = $$('.hal').find(function (x) { return !x.hidden; });
  return s ? s.id.replace('hal-', '') : 'beranda';
}

function tutupBurger() {
  $('#situs-header').classList.remove('nav-terbuka');
  $('#btn-burger').setAttribute('aria-expanded', 'false');
}

function perbaruiNavLogin() {
  const a = $('#nav-login');
  if (S.token) { a.href = '#admin/m1'; $('#nav-login-teks').textContent = 'Dashboard'; }
  else { a.href = '#login'; $('#nav-login-teks').textContent = 'Login'; }
}
// ===== AKHIR BLOK: NAVIGASI =====


// ===== BLOK: PUBLIK_DATA =====
// Layar pembuka: logo ASTI memantul & berputar seperti bola, ditutup setelah data pertama dimuat.
const WAKTU_MULAI = Date.now();
function tutupPembuka() {
  const el = document.getElementById('layar-pembuka');
  if (!el || el.classList.contains('selesai')) return;
  const sisa = Math.max(0, 900 - (Date.now() - WAKTU_MULAI));
  setTimeout(function () {
    el.classList.add('selesai');
    setTimeout(function () { el.remove(); }, 600);
  }, sisa);
}
setTimeout(tutupPembuka, 15000);

function muatDataPublik() {
  if (S.memuatPublik) return S.memuatPublik;
  S.memuatPublik = panggil('muatPublik').then(function (d) {
    S.publik = d;
    pasangPengaturan(d.pengaturan || {});
    if (!$('#situs').hidden) renderHal(halSekarang());
  }).catch(function (e) {
    $$('#hal-beranda .teks-memuat, #daftar-jadwal .teks-memuat, #daftar-tim .teks-memuat, #galeri-grid .teks-memuat, #prestasi-grid .teks-memuat')
      .forEach(function (el) { el.className = 'teks-gagal'; el.textContent = 'Gagal memuat data: ' + e.message; });
    gagal(e);
  }).finally(function () { S.memuatPublik = null; tutupPembuka(); });
  return S.memuatPublik;
}

function pasangAset(aset) {
  $$('img[data-aset]').forEach(function (img) {
    const u = aset[img.dataset.aset];
    if (!u) return;
    img.onload = function () { img.classList.add('termuat'); };
    if (img.getAttribute('src') !== u) img.src = u; else img.classList.add('termuat');
  });
}

function pasangPengaturan(p) {
  const email = $('#footer-email');
  email.textContent = p.Email || '';
  if (p.Email) { email.href = 'mailto:' + p.Email; email.target = '_blank'; email.rel = 'noopener'; } else email.removeAttribute('href');
  $('#footer-copy').textContent = p.TeksCopyright || '';
  [['sos-fb', 'FacebookURL'], ['sos-ig', 'InstagramURL'], ['sos-tiktok', 'TiktokURL'], ['sos-yt', 'YoutubeURL']].forEach(function (x) {
    const a = document.getElementById(x[0]);
    const u = urlAman(p[x[1]]);
    if (u) a.href = u; else a.removeAttribute('href');
  });
  $('#kontak-email').textContent = p.Email || '-';
  $('#kontak-telepon').textContent = p.Telepon || '-';
  $('#kontak-alamat').textContent = p.AlamatMarkas || '-';
}
// ===== AKHIR BLOK: PUBLIK_DATA =====


// ===== BLOK: H1_BERANDA =====
function renderBeranda() {
  const d = S.publik;
  renderHero(d.slider);

  const mendatang = d.jadwal.filter(function (j) { return j.Status === 'Akan Datang' && j.Tanggal >= d.hariIni; });
  const logo = ASET.logoPutih;
  $('#beranda-jadwal').innerHTML = mendatang.length ? mendatang.map(function (j) {
    const p = pecahTgl(j.Tanggal);
    return '<article class="kartu-jadwal">' +
      (logo ? '<img class="kartu-jadwal-logo" src="' + esc(logo) + '" alt="">' : '') +
      '<div class="kartu-jadwal-info"><div>' + esc(tglPanjang(j.Tanggal)) + '</div><div>Waktu : ' + esc(j.Waktu) + ' WIT</div><div>' + esc(j.Lokasi) + '</div></div>' +
      '<div class="kartu-jadwal-tanggal">' + (p ? p.d + ' ' + BLN3[p.m - 1] : '') + '</div>' +
      '<h3 class="kartu-jadwal-nama">' + esc(j.NamaTurnamen) + '</h3></article>';
  }).join('') : '<p class="teks-kosong">Belum ada jadwal pertandingan mendatang</p>';

  const s = d.sorotan;
  $('#totm-gambar').innerHTML = s && urlAman(s.GambarTeamOfTheMatch)
    ? gambar(s.GambarTeamOfTheMatch, 'Team of the Match ' + s.NamaTurnamen, 'totm-img', 'totm')
    : '<p class="teks-kosong">Belum ada data</p>';
  $('#turnamen-judul').textContent = s ? s.NamaTurnamen : 'Sorotan Pertandingan';
  $('#penghargaan-grid').innerHTML = d.penghargaan.length ? d.penghargaan.map(function (x, i) {
    return '<a class="kartu-penghargaan" href="#pemain/' + encodeURIComponent(x.PemainID) + '">' +
      '<div class="kp-foto">' + gambar(x.Foto, x.NamaPemain + ' - ' + x.Gelar, '', 'penghargaan') + '</div>' +
      '<span class="kp-penanda">' + ikon('i-penanda') + '</span>' +
      '<div class="kp-badan"><span class="kp-nomor">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<p class="kp-kategori">' + esc(x.Kategori) + '</p>' +
      '<p class="kp-gelar">' + esc(x.Gelar) + '</p>' +
      '<p class="kp-sub">' + esc(x.Subjudul) + '</p>' +
      '<p class="kp-pemain">' + esc(x.NamaPemain) + '</p>' +
      (x.Penilaian ? '<p class="kp-nilai-label">Penilaian:</p><p class="kp-nilai">' + esc(x.Penilaian) + '</p>' : '') +
      '</div></a>';
  }).join('') : '<p class="teks-kosong">Belum ada data</p>';
  $('#keterangan-nilai').hidden = !(s && s.KeteranganPenilaian);
  $('#keterangan-teks').textContent = s ? s.KeteranganPenilaian : '';

  const foto = d.galeri.filter(function (g) { return g.Tipe === 'Photo'; }).slice(0, 3);
  const video = d.galeri.filter(function (g) { return g.Tipe === 'Video'; }).slice(0, 3);
  $('#beranda-foto').innerHTML = foto.length ? foto.map(kartuGaleri).join('') : '<p class="teks-kosong">Belum ada foto</p>';
  $('#beranda-video').innerHTML = video.length ? video.map(kartuGaleri).join('') : '<p class="teks-kosong">Belum ada video</p>';

  const utama = d.pemain.filter(function (p) { return p.TimUtama === 'Ya' && !isOfficial(p); });
  $('#beranda-tim').innerHTML = utama.length ? utama.map(function (p) {
    return '<a class="kartu-tim" href="#pemain/' + encodeURIComponent(p.ID) + '">' +
      '<div class="kt-foto">' + gambar(p.FotoKartu || p.FotoProfil, p.NamaLengkap) + '</div>' +
      '<span class="kt-badge">#' + esc(p.NomorPunggung) + ' | ' + esc(p.Posisi) + '</span>' +
      '<div class="kt-teks"><p class="kt-panggil">' + esc(p.NamaPanggilan) + '</p><h3 class="kt-nama">' + esc(p.NamaLengkap) + '</h3></div></a>';
  }).join('') : '<p class="teks-kosong">Belum ada pemain tim utama</p>';

  $('#beranda-sponsor').innerHTML = d.sponsor.map(function (sp) {
    const isi = urlAman(sp.Logo)
      ? '<img src="' + esc(urlAman(sp.Logo)) + '" alt="' + esc(sp.NamaSponsor) + '" loading="lazy">'
      : '<span class="sponsor-teks">' + esc(sp.NamaSponsor) + '</span>';
    const link = urlAman(sp.LinkURL);
    return link ? '<a class="sponsor-item" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer" title="' + esc(sp.NamaSponsor) + '">' + isi + '</a>'
      : '<div class="sponsor-item" title="' + esc(sp.NamaSponsor) + '">' + isi + '</div>';
  }).join('');
  $('.blok-sponsor').hidden = !d.sponsor.length;
}

function renderHero(slider) {
  clearInterval(S.heroTimer);
  S.heroIndex = 0;
  const wadah = $('#hero-slides');
  if (!slider.length) {
    wadah.innerHTML = '<div class="hero-slide hero-kosong aktif"><div class="wadah hero-konten"><p class="teks-kosong">Belum ada berita</p></div></div>';
    $('#hero-prev').hidden = true; $('#hero-next').hidden = true;
    return;
  }
  wadah.innerHTML = slider.map(function (s, i) {
    const img = urlAman(s.Gambar);
    const link = urlAman(s.LinkTombol);
    return '<div class="hero-slide' + (img ? '' : ' hero-kosong') + (i === 0 ? ' aktif' : '') + '">' +
      (img ? '<div class="hero-latar" style="background-image:url(\'' + esc(cssUrl(img)) + '\')"></div><div class="hero-overlay"></div>' : '') +
      '<div class="wadah hero-konten">' +
      (s.LabelKategori ? '<span class="badge-merah">' + esc(s.LabelKategori) + '</span>' : '<span></span>') +
      '<h1 class="hero-judul">' + esc(s.Judul) + '</h1>' +
      (link ? '<a class="tombol-merah" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">Discover More ' + ikon('i-panah-serong') + '</a>' : '') +
      '</div></div>';
  }).join('');
  const banyak = slider.length > 1;
  $('#hero-prev').hidden = !banyak; $('#hero-next').hidden = !banyak;
  if (banyak) S.heroTimer = setInterval(function () { geserHero(1); }, 6500);
}

function geserHero(arah, manual) {
  const slides = $$('#hero-slides .hero-slide');
  if (slides.length < 2) return;
  slides[S.heroIndex].classList.remove('aktif');
  S.heroIndex = (S.heroIndex + arah + slides.length) % slides.length;
  slides[S.heroIndex].classList.add('aktif');
  if (manual) { clearInterval(S.heroTimer); S.heroTimer = setInterval(function () { geserHero(1); }, 6500); }
}

function geserCarousel(id, arah) {
  const el = document.getElementById(id);
  const kartu = el.firstElementChild;
  const lebar = kartu ? kartu.getBoundingClientRect().width + 14 : el.clientWidth;
  el.scrollBy({ left: arah * lebar, behavior: 'smooth' });
}

function kartuGaleri(g) {
  const video = g.Tipe === 'Video';
  const wallpaper = g.Tipe === 'Wallpaper';
  const label = g.LabelKategori || (video ? 'Video Gallery' : wallpaper ? 'Wallpaper' : 'Academy Gallery');
  const thumb = urlAman(g.Thumbnail) || (video ? thumbYoutube(g.LinkURL) : '');
  return '<article class="kartu-galeri animasi-muncul' + (video ? ' kg-video' : '') + '">' +
    '<div class="kg-media">' + gambar(thumb, g.Judul, '', video ? '' : 'galeri-' + g.Tipe) +
    '<span class="kg-badge-kiri">' + esc(label) + '</span>' +
    (video ? '<button class="kg-putar" type="button" data-video="' + esc(g.ID) + '" aria-label="Putar video ' + esc(g.Judul) + '">' + ikon('i-putar', 'ikon') + '</button>' : '') +
    '<span class="kg-bawah-kiri">' + ikon(video ? 'i-putar' : 'i-kamera') + (video ? 'Official Video' : wallpaper ? 'Wallpaper' : 'Official Photo Set') + '</span>' +
    (video ? '' : '<span class="kg-bawah-kanan">Collection</span>') + '</div>' +
    '<div class="kg-badan"><p class="kg-kategori">' + esc(label) + '</p><h3 class="kg-judul">' + esc(g.Judul) + '</h3></div>' +
    '<div class="kg-kaki"><span class="kg-tanggal">' + ikon('i-kalender') + (g.TanggalKegiatan ? esc(tglSingkat(g.TanggalKegiatan)) : 'Recent') + '</span>' +
    (wallpaper ? '<button class="kg-unduh' + (g.BisaUnduh ? '' : ' tidak-tersedia') + '" type="button" data-unduh="' + esc(g.ID) + '" aria-label="Download ' + esc(g.Judul) + '">' + ikon('i-unduh') + 'Download</button>' : '') +
    '</div></article>';
}
// ===== AKHIR BLOK: H1_BERANDA =====


// ===== BLOK: LIGHTBOX_VIDEO =====
function gambarBesar(url) {
  const m = /^(https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+)/.exec(url || '');
  return m ? m[1] + '=w2400' : url;
}

function bukaLightbox(img) {
  const grup = img.dataset.lightbox;
  S.lb = $$('img[data-lightbox="' + grup + '"]').filter(function (el) { return el.offsetParent !== null || el === img; });
  S.lbIndex = Math.max(0, S.lb.indexOf(img));
  tampilLightbox();
  bukaModal('lightbox');
}

function tampilLightbox() {
  const img = S.lb[S.lbIndex];
  const besar = $('#lb-img');
  besar.style.animation = 'none';
  void besar.offsetWidth;
  besar.style.animation = '';
  besar.src = gambarBesar(img.getAttribute('src'));
  besar.alt = img.alt;
  $('#lb-judul').textContent = img.dataset.judul || img.alt || '';
  const banyak = S.lb.length > 1;
  $('#lb-hitung').textContent = banyak ? (S.lbIndex + 1) + ' / ' + S.lb.length : '';
  $('#lb-prev').hidden = !banyak;
  $('#lb-next').hidden = !banyak;
}

function geserLightbox(arah) {
  if (!S.lb || S.lb.length < 2) return;
  S.lbIndex = (S.lbIndex + arah + S.lb.length) % S.lb.length;
  tampilLightbox();
}

function idYoutube(url) {
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(url || '');
  return m ? m[1] : '';
}
function thumbYoutube(url) { const id = idYoutube(url); return id ? 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg' : ''; }

function embedVideo(url) {
  const yt = idYoutube(url);
  if (yt) return { jenis: 'iframe', src: 'https://www.youtube.com/embed/' + yt + '?autoplay=1&rel=0&modestbranding=1&playsinline=1' };
  const dr = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/i.exec(url || '');
  if (dr) return { jenis: 'iframe', src: 'https://drive.google.com/file/d/' + dr[1] + '/preview' };
  if (urlAman(url) && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { jenis: 'video', src: url };
  return null;
}

async function unduhWallpaper(btn) {
  const g = (S.publik ? S.publik.galeri : []).find(function (x) { return x.ID === btn.dataset.unduh; });
  if (!g || !g.BisaUnduh) { toast('File wallpaper belum tersedia. Silakan coba lagi nanti.', 'gagal'); return; }
  tombolMemuat(btn, true);
  try {
    const f = await panggil('unduhWallpaper', g.ID);
    const biner = atob(f.base64);
    const bytes = new Uint8Array(biner.length);
    for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = f.nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Wallpaper diunduh: ' + f.nama, 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

function bukaVideo(id) {
  const g = (S.publik ? S.publik.galeri : []).find(function (x) { return x.ID === id; });
  if (!g) return;
  const v = embedVideo(g.LinkURL);
  if (!v) { toast('Link video belum diisi atau formatnya tidak didukung.', 'gagal'); return; }
  $('#video-isi').innerHTML = v.jenis === 'iframe'
    ? '<iframe src="' + esc(v.src) + '" title="' + esc(g.Judul) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>'
    : '<video src="' + esc(v.src) + '" controls autoplay playsinline></video>';
  $('#video-judul').textContent = g.Judul;
  bukaModal('video-modal');
}
// ===== AKHIR BLOK: LIGHTBOX_VIDEO =====


// ===== BLOK: H2_JADWAL =====
function renderJadwal() {
  const semua = S.publik.jadwal.slice().sort(function (a, b) { return (b.Tanggal + b.Waktu).localeCompare(a.Tanggal + a.Waktu); });
  const bulan = [];
  semua.forEach(function (j) { const k = j.Tanggal.slice(0, 7); if (k && bulan.indexOf(k) === -1) bulan.push(k); });
  const sel = $('#filter-bulan');
  const nilai = sel.value;
  sel.innerHTML = '<option value="">Pilih Bulan</option>' + bulan.map(function (k) { return '<option value="' + k + '">' + esc(namaBulan(k)) + '</option>'; }).join('');
  sel.value = bulan.indexOf(nilai) !== -1 ? nilai : '';
  sinkronPilihBulan();

  const pilih = sel.value;
  const tampil = bulan.filter(function (k) { return !pilih || k === pilih; });
  const logo = ASET.logoPutih;
  $('#daftar-jadwal').innerHTML = tampil.length ? tampil.map(function (k) {
    const isi = semua.filter(function (j) { return j.Tanggal.slice(0, 7) === k; });
    return '<div class="grup-bulan"><h2 class="bulan-judul">' + esc(namaBulan(k)) + '</h2>' + isi.map(function (j) {
      return '<article class="jadwal-baris animasi-muncul' + (j.Status === 'Selesai' ? ' jb-selesai' : '') + '">' +
        (logo ? '<img class="jb-logo" src="' + esc(logo) + '" alt="">' : '') +
        '<div class="jb-info"><span>' + esc(j.Lokasi) + '</span><span>' + esc(tglPanjang(j.Tanggal)) + '</span></div>' +
        '<span class="jb-waktu">' + esc(j.Waktu) + ' WIT</span>' +
        '<h3 class="jb-nama">' + esc(j.NamaTurnamen) + '</h3></article>';
    }).join('') + '</div>';
  }).join('') : '<p class="teks-kosong">Belum ada jadwal</p>';
  amati($('#daftar-jadwal'));
}
// ===== AKHIR BLOK: H2_JADWAL =====


// ===== BLOK: PILIH_BULAN =====
// Dropdown kustom di atas <select id="filter-bulan"> (select tetap jadi sumber nilai & event "change").
function sinkronPilihBulan() {
  const sel = $('#filter-bulan');
  const opsi = Array.prototype.slice.call(sel.options);
  const aktif = opsi[sel.selectedIndex] || opsi[0];
  $('#pb-label').textContent = aktif ? aktif.textContent : 'Pilih Bulan';
  $('#pb-daftar').innerHTML = opsi.map(function (o, i) {
    return '<li class="pb-opsi" role="option" id="pb-opsi-' + i + '" data-nilai="' + esc(o.value) + '" aria-selected="' + (o.value === sel.value ? 'true' : 'false') + '">' +
      '<span>' + esc(o.textContent) + '</span>' + ikon('i-cek') + '</li>';
  }).join('');
}

function bukaPilihBulan(buka) {
  const daftar = $('#pb-daftar');
  daftar.hidden = !buka;
  $('#pb-tombol').setAttribute('aria-expanded', buka ? 'true' : 'false');
  if (buka) {
    const terpilih = $('.pb-opsi[aria-selected="true"]', daftar) || $('.pb-opsi', daftar);
    sorotPilihBulan(terpilih);
  }
}

function sorotPilihBulan(el) {
  $$('#pb-daftar .pb-opsi').forEach(function (o) { o.classList.toggle('fokus', o === el); });
  if (el) { el.scrollIntoView({ block: 'nearest' }); $('#pb-tombol').setAttribute('aria-activedescendant', el.id); }
}

function pilihBulan(nilai) {
  const sel = $('#filter-bulan');
  bukaPilihBulan(false);
  $('#pb-tombol').focus();
  if (sel.value === nilai) return;
  sel.value = nilai;
  sel.dispatchEvent(new Event('change'));
}

function pasangPilihBulan() {
  const tombol = $('#pb-tombol');
  tombol.addEventListener('click', function () { bukaPilihBulan($('#pb-daftar').hidden); });
  $('#pb-daftar').addEventListener('click', function (e) {
    const o = e.target.closest('.pb-opsi');
    if (o) pilihBulan(o.dataset.nilai);
  });
  tombol.addEventListener('keydown', function (e) {
    const daftar = $('#pb-daftar');
    const semua = $$('.pb-opsi', daftar);
    const kini = $('.pb-opsi.fokus', daftar);
    const i = semua.indexOf(kini);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (daftar.hidden) { bukaPilihBulan(true); return; }
      const n = e.key === 'ArrowDown' ? Math.min(semua.length - 1, i + 1) : Math.max(0, i - 1);
      sorotPilihBulan(semua[n]);
    } else if ((e.key === 'Enter' || e.key === ' ') && !daftar.hidden && kini) {
      e.preventDefault();
      pilihBulan(kini.dataset.nilai);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      bukaPilihBulan(false);
    }
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#pilih-bulan')) bukaPilihBulan(false);
  });
}
// ===== AKHIR BLOK: PILIH_BULAN =====


// ===== BLOK: H3_TIM =====
function renderTim() {
  aturTabTim();
  if (S.timTab === 'buku') { renderBuku(); return; }
  const html = POSISI.map(function (pos) {
    const isi = S.publik.pemain.filter(function (p) { return p.Posisi === pos; });
    if (!isi.length) return '';
    return '<section class="grup-posisi"><div class="kepala-section garis-bawah"><h2 class="judul-section">' + esc(pos) + '</h2>' +
      '<span class="jumlah-pemain">' + isi.length + ' Pemain</span></div><div class="grid-4">' + isi.map(function (p) {
        return '<a class="kartu-pemain animasi-muncul" href="#pemain/' + encodeURIComponent(p.ID) + '">' +
          '<div class="pemain-foto">' + gambar(p.FotoKartu || p.FotoProfil, p.NamaLengkap) + '</div>' +
          '<div class="pemain-info"><div class="pemain-baris"><span class="pemain-nomor">' + esc(p.NomorPunggung) + '</span>' +
          '<div><p class="pemain-panggil">' + esc(p.NamaPanggilan) + '</p><h3 class="pemain-nama">' + esc(p.NamaLengkap) + '</h3></div></div>' +
          '<p class="pemain-meta">' + esc(posisiTunggal(p.Posisi)) + (p.Umur ? ' • ' + esc(p.Umur) + ' Thn' : '') + '</p>' +
          '<span class="pemain-tombol">Player Profile ' + ikon('i-kanan') + '</span></div></a>';
      }).join('') + '</div></section>';
  }).join('') + renderOfficial();
  $('#daftar-tim').innerHTML = html || '<p class="teks-kosong">Belum ada data pemain</p>';
  amati($('#daftar-tim'));
}

// Coach & Officials: kartu bukan tautan (tidak membuka halaman profil).
function renderOfficial() {
  const isi = S.publik.pemain.filter(isOfficial).sort(function (a, b) { return urutJabatan(a) - urutJabatan(b); });
  if (!isi.length) return '';
  return '<section class="grup-posisi grup-official"><div class="kepala-section garis-bawah"><h2 class="judul-section">' + esc(POSISI_OFFICIAL) + '</h2>' +
    '<span class="jumlah-pemain">' + isi.length + ' Orang</span></div><div class="grid-4">' + isi.map(function (p) {
      return '<div class="kartu-pemain kartu-official animasi-muncul">' +
        '<div class="pemain-foto">' + gambar(p.FotoKartu, p.NamaLengkap) + '</div>' +
        '<div class="pemain-info"><div class="pemain-baris">' +
        '<div><p class="pemain-panggil">' + esc(p.NamaPanggilan) + '</p><h3 class="pemain-nama">' + esc(p.NamaLengkap) + '</h3></div></div>' +
        '<p class="pemain-meta official-jabatan">' + esc(p.Jabatan || POSISI_OFFICIAL) + '</p></div></div>';
    }).join('') + '</div></section>';
}
// ===== AKHIR BLOK: H3_TIM =====

// ===== BLOK: BUKU_PEMAIN =====
// Buku Pemain (menu TIM): rekap sesuai Sheet 1 Excel + biodata per pemain sesuai Sheet 2.
// Data diambil dari sheet Pemain yang sama lewat bukuPemain() (khusus Admin & Pengurus).
const NAMA_TIM_BUKU = 'AKADEMI SARANA TALENTA INDONESIA MALUKU UTARA (ASTI-MALUT)';
const BULAN_BUKU = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
const BARIS_PER_REKAP = 14;
const BIO_PER_HALAMAN = 5;
const BARIS_MIN_REKAP = 12;
const SKRIP_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

function ttlBuku(p) {
  const m = String(p.TanggalLahir || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tgl = m ? m[3] + ' ' + BULAN_BUKU[Number(m[2]) - 1] + ' ' + m[1] : '';
  return [String(p.TempatLahir || '').trim().toUpperCase(), tgl].filter(Boolean).join(', ');
}
// Umur saat ini, contoh: "8 Tahun 2 Bulan".
function umurBuku(p) {
  const m = String(p.TanggalLahir || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const kini = new Date();
  let th = kini.getFullYear() - Number(m[1]);
  let bl = kini.getMonth() + 1 - Number(m[2]);
  if (kini.getDate() < Number(m[3])) bl--;
  if (bl < 0) { th--; bl += 12; }
  return th < 0 ? '' : th + ' Tahun ' + bl + ' Bulan';
}
// Status per dokumen sesuai urutan jenis (Akta / KK): true = sudah diunggah.
function statusDokumen(p) {
  if (p.Lampiran && p.Lampiran.length) return p.Lampiran.map(function (l) { return !!l.DokID; });
  return [p.Dokumen === 'YA', p.Dokumen === 'YA'];
}
// Kotak ceklist per dokumen (Akta | KK): tercentang bila sudah diunggah.
function kotakDokumen(p) {
  const nama = ['Akta Kelahiran', 'Kartu Keluarga'];
  return '<span class="dok-status">' + statusDokumen(p).map(function (ada, i) {
    const label = (nama[i] || 'Dokumen') + (ada ? ' sudah diunggah' : ' belum diunggah');
    return '<span class="dok-cek' + (ada ? ' ada' : '') + '" role="img" aria-label="' + label + '" title="' + label + '">' +
      (ada ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 9-10"/></svg>' : '') + '</span>';
  }).join('<span class="dok-pemisah">|</span>') + '</span>';
}
function posisiBuku(p) { return String(p.Posisi || '').trim().toUpperCase(); }
function selBuku(v) { return v ? esc(v) : '&nbsp;'; }
// Foto untuk lembar biodata: versi kecil dari Google Drive (cepat dimuat), atau data base64 saat membuat PDF.
function fotoKecil(u) {
  u = urlAman(u);
  return /^https:\/\/lh3\.googleusercontent\.com\/d\/[\w-]+$/.test(u) ? u + '=w480' : u;
}
function fotoBuku(p) { return (S.buku && S.buku.foto[p.ID]) || fotoKecil(p.FotoKartu || p.FotoProfil); }

function aturTabTim() {
  const buku = S.timTab === 'buku';
  $$('.tab-tim-btn').forEach(function (b) {
    const aktif = (b.dataset.timTab === 'buku') === buku;
    b.classList.toggle('aktif', aktif);
    b.setAttribute('aria-selected', aktif ? 'true' : 'false');
  });
  $('#daftar-tim').hidden = buku;
  $('#buku-pemain').hidden = !buku;
}

function renderBuku() {
  const w = $('#buku-pemain');
  if (!S.token) {
    S.buku = null;
    w.innerHTML = '<div class="buku-kunci">' +
      '<span class="buku-kunci-ikon">' + ikon('i-gembok', 'ikon') + '</span>' +
      '<h2>Buku Pemain</h2>' +
      '<p>Buku Pemain berisi data pribadi pemain (NISN, tempat dan tanggal lahir), sehingga hanya dapat dibuka oleh Admin dan Pengurus ASTI U9.</p>' +
      '<button class="tombol-utama" type="button" data-buku="login">' + ikon('i-masuk') + ' Login untuk Membuka</button></div>';
    return;
  }
  if (!S.buku) {
    const baris = '<div class="k-tbaris"><span class="k k-thumb"></span><span class="k k-baris"></span><span class="k k-baris k-pendek"></span></div>';
    w.innerHTML = '<div class="teks-memuat kerangka kerangka-tabel" role="status" aria-label="Memuat">' + baris + baris + baris + baris + '</div>';
    if (!S.memuatBuku) {
      S.memuatBuku = panggil('bukuPemain').then(function (d) {
        const pem = Array.isArray(d) ? d : ((d && d.pemain) || []);
        const off = Array.isArray(d) ? [] : ((d && d.official) || []);
        S.buku = { data: pem, official: off, pilih: {}, pilihOff: {}, q: '', pos: '', foto: {}, lampiran: {} };
        if (S.bukuLampiran === undefined) S.bukuLampiran = true;
        S.buku.data.forEach(function (p) { S.buku.pilih[p.ID] = true; });
        S.buku.official.forEach(function (o) { S.buku.pilihOff[o.ID] = true; });
        if (S.timTab === 'buku') renderBuku();
      }).catch(function (e) {
        w.innerHTML = '<p class="teks-gagal">Gagal memuat Buku Pemain: ' + esc(e.message) + '</p>';
      }).finally(function () { S.memuatBuku = null; });
    }
    return;
  }
  if (!$('.buku-kepala', w)) { w.innerHTML = kerangkaBuku(); aturFormatBuku(); }
  isiTabelBuku();
}

function kerangkaBuku() {
  if (S.bukuFormat === undefined) { S.bukuFormat = bacaPref('astiBukuFormat', 'standar'); S.bukuAcara = bacaPref('astiBukuAcara', ''); }
  const fmt = function (k, ik, judul, ket) {
    return '<button class="buku-format-btn" type="button" role="radio" data-format="' + k + '"><span class="buku-format-ikon">' + ikon(ik, 'ikon') + '</span>' +
      '<span><b>' + judul + '</b><small>' + ket + '</small></span></button>';
  };
  const stat = function (id, ik, label) {
    return '<div class="buku-stat"><span class="buku-stat-ikon">' + ikon(ik, 'ikon') + '</span><div><b id="' + id + '">0</b><span>' + label + '</span></div></div>';
  };
  return '<div class="buku-kepala"><div><p class="buku-sub">' + NAMA_TIM_BUKU + '</p><h2 class="judul-section">Buku Pemain</h2></div>' +
      '<button class="tombol-garis tombol-kecil" type="button" data-buku="muat">' + ikon('i-segar') + ' Muat ulang</button></div>' +
    '<div class="buku-statistik">' + stat('bk-total', 'i-tim', 'Pemain Terdaftar') + stat('bk-dipilih', 'i-cek', 'Pemain Dipilih') +
      stat('bk-nisn', 'i-dokumen', 'NISN Terisi') + stat('bk-foto', 'i-kamera', 'Foto Tersedia') + '</div>' +
    '<div class="buku-format"><span class="buku-format-label">Format Dokumen</span><div class="buku-format-pilih" role="radiogroup" aria-label="Format dokumen">' +
      fmt('standar', 'i-tim', 'Buku Pemain', 'Rekap nama pemain + biodata (standar ASTI)') +
      fmt('formulir', 'i-dokumen', 'Formulir Pendaftaran', 'Official team + pemain terdaftar (turnamen)') + '</div>' +
      '<div class="buku-formulir" id="bk-formulir" hidden>' +
        '<label class="field"><span class="field-label">Nama Turnamen / Kegiatan</span><input class="input" id="bk-acara" maxlength="80" placeholder="Contoh: GARUDA CUP &amp; GMK FEST 2026" value="' + esc(S.bukuAcara || '') + '"></label>' +
        '<div class="field"><span class="field-label">Official Team yang dicantumkan</span><div class="buku-official" id="bk-official"></div></div>' +
      '</div></div>' +
    '<div class="buku-alat">' +
      '<label class="buku-cari">' + ikon('i-cari') + '<input class="input" id="bk-cari" type="search" placeholder="Cari nama pemain..." autocomplete="off"></label>' +
      '<select class="input" id="bk-posisi" aria-label="Filter posisi"><option value="">Semua Posisi</option>' +
        POSISI.map(function (p) { return '<option value="' + p + '">' + p + '</option>'; }).join('') + '</select>' +
      '<div class="buku-pilih"><button class="tombol-garis tombol-kecil" type="button" data-buku="semua">' + ikon('i-cek') + ' Pilih Semua</button>' +
      '<button class="tombol-garis tombol-kecil" type="button" data-buku="batal">' + ikon('i-x') + ' Batalkan Semua</button></div></div>' +
    '<p class="buku-info" id="bk-info"></p>' +
    '<div class="tabel-wadah"><table class="tabel tabel-buku"><thead><tr>' +
      '<th class="kolom-cek"><label class="buku-cek"><input type="checkbox" id="bk-cek-semua" aria-label="Pilih semua pemain yang tampil"><span></span></label></th>' +
      '<th>No.</th><th>Nama Depan Pemain<small>*Sesuai Dapodik</small></th><th class="kolom-tengah">Nomor Punggung</th><th>Tempat, Tgl. Lahir<small>*Tgl / Bln / Thn</small></th>' +
      '<th>NISN</th><th class="kolom-tengah">Dokumen Identitas<small>Akta / KK</small></th><th>Posisi</th><th class="kol-formulir">Nama Ibu Kandung</th><th class="kolom-aksi">Detail</th></tr></thead><tbody id="bk-tabel"></tbody></table></div>' +
    '<div class="buku-aksi"><span class="buku-aksi-info" id="bk-aksi-info"></span>' +
      '<label class="buku-lampir"><span class="buku-cek"><input type="checkbox" id="bk-lampiran"' + (S.bukuLampiran !== false ? ' checked' : '') + '><span></span></span> <span id="bk-lampiran-teks">Lampirkan Akta &amp; KK</span></label>' +
      '<button class="tombol-garis" type="button" data-buku="cetak">' + ikon('i-dokumen') + ' Cetak</button>' +
      '<button class="tombol-garis" type="button" data-buku="unduh">' + ikon('i-unduh') + ' Unduh PDF</button>' +
      '<button class="tombol-utama" type="button" data-buku="pratinjau">' + ikon('i-mata') + ' Pratinjau PDF</button></div>';
}

function bukuTampil() {
  const b = S.buku;
  return b.data.filter(function (p) {
    return cocokCari(p.NamaLengkap + ' ' + (p.NISN || '') + ' ' + (p.NomorPunggung || ''), b.q) && (!b.pos || p.Posisi === b.pos);
  });
}
function bukuDipilih() { return S.buku ? S.buku.data.filter(function (p) { return S.buku.pilih[p.ID]; }) : []; }

// Tampilan pilihan format + daftar official (format Formulir Pendaftaran).
function aturFormatBuku() {
  const f = formatBuku();
  $$('.buku-format-btn').forEach(function (b) {
    const aktif = b.dataset.format === f;
    b.classList.toggle('aktif', aktif);
    b.setAttribute('aria-checked', aktif ? 'true' : 'false');
  });
  const panel = $('#bk-formulir');
  if (!panel) return;
  panel.hidden = f !== 'formulir';
  const tabel = $('.tabel-buku');
  if (tabel) tabel.classList.toggle('mode-formulir', f === 'formulir');
  $('#bk-lampiran-teks').textContent = f === 'formulir' ? 'Lampirkan scan persyaratan' : 'Lampirkan Akta & KK';
  const off = (S.buku && S.buku.official) || [];
  $('#bk-official').innerHTML = off.length ? off.map(function (o) {
    return '<label class="buku-off' + (S.buku.pilihOff[o.ID] ? ' aktif' : '') + '"><span class="buku-cek"><input type="checkbox" data-off-cek="' + esc(o.ID) + '"' + (S.buku.pilihOff[o.ID] ? ' checked' : '') + '><span></span></span>' +
      '<span class="buku-off-teks"><b>' + esc(o.NamaLengkap) + '</b><small>' + esc(o.Jabatan || POSISI_OFFICIAL) + (o.NoHP ? ' · ' + esc(o.NoHP) : ' · <em>No. HP belum diisi</em>') + '</small></span></label>';
  }).join('') : '<p class="teks-bantu">Belum ada data Coach &amp; Officials. Tambahkan lewat Admin › Pemain dengan Posisi "Coach &amp; Officials". Formulir tetap dicetak dengan ' + OFF_MIN + ' kotak kosong.</p>';
}

function isiTabelBuku() {
  const b = S.buku, isi = bukuTampil(), dipilih = bukuDipilih();
  $('#bk-tabel').innerHTML = isi.length ? isi.map(function (p, i) {
    const cek = !!b.pilih[p.ID];
    return '<tr class="' + (cek ? 'terpilih' : '') + '">' +
      sel('Pilih', '<label class="buku-cek"><input type="checkbox" data-buku-cek="' + esc(p.ID) + '"' + (cek ? ' checked' : '') + ' aria-label="Pilih ' + esc(p.NamaLengkap) + '"><span></span></label>', 'kolom-cek') +
      sel('No.', (i + 1) + '.') +
      sel('Nama', '<strong>' + esc(String(p.NamaLengkap || '').toUpperCase()) + '</strong>' + (p.TimUtama === 'Pinjaman' ? ' <span class="badge-status badge-pinjam">Pinjaman</span>' : '')) +
      sel('Nomor Punggung', esc(p.NomorPunggung || '-'), 'kolom-tengah') +
      sel('Tempat, Tgl. Lahir', esc(ttlBuku(p) || '-') + (umurBuku(p) ? '<small class="bk-umur">' + umurBuku(p) + '</small>' : '')) +
      sel('NISN', esc(p.NISN || '-')) +
      sel('Dokumen Identitas', kotakDokumen(p), 'kolom-tengah') +
      sel('Posisi', esc(posisiBuku(p) || '-')) +
      sel('Nama Ibu Kandung', p.NamaIbu ? esc(String(p.NamaIbu).toUpperCase()) : '<span class="teks-redup">Belum diisi</span>', 'kol-formulir') +
      sel('', '<button class="tombol-ikon-kecil" type="button" data-buku-detail="' + esc(p.ID) + '" title="Lihat biodata" aria-label="Lihat biodata ' + esc(p.NamaLengkap) + '">' + ikon('i-mata') + '</button>', 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(10, b.data.length ? 'Tidak ada pemain yang cocok' : 'Belum ada pemain aktif');

  $('#bk-total').textContent = b.data.length;
  $('#bk-dipilih').textContent = dipilih.length;
  $('#bk-nisn').textContent = b.data.filter(function (p) { return p.NISN; }).length + '/' + b.data.length;
  $('#bk-foto').textContent = b.data.filter(function (p) { return p.FotoKartu || p.FotoProfil; }).length + '/' + b.data.length;
  $('#bk-info').innerHTML = '<b>' + b.data.length + '</b> Pemain Terdaftar <span class="buku-pemisah">|</span> <b>' + dipilih.length + '</b> Pemain Dipilih';
  $('#bk-aksi-info').textContent = dipilih.length ? dipilih.length + ' pemain akan dicetak' : 'Belum ada pemain dipilih';

  const semua = $('#bk-cek-semua');
  const nTampilDipilih = isi.filter(function (p) { return b.pilih[p.ID]; }).length;
  semua.checked = isi.length > 0 && nTampilDipilih === isi.length;
  semua.indeterminate = nTampilDipilih > 0 && nTampilDipilih < isi.length;
  $$('[data-buku="pratinjau"], [data-buku="cetak"], [data-buku="unduh"]').forEach(function (btn) { btn.disabled = !dipilih.length; });
}

// ---------- Susunan dokumen (A4) ----------
function halamanRekap(daftar) {
  const total = Math.max(daftar.length, BARIS_MIN_REKAP);
  const halaman = [];
  for (let awal = 0; awal < total; awal += BARIS_PER_REKAP) {
    let baris = '';
    for (let i = awal; i < Math.min(total, awal + BARIS_PER_REKAP); i++) {
      const p = daftar[i];
      baris += '<tr><td class="bk-c">' + (i + 1) + '.</td>' +
        (p ? '<td class="bk-nama">' + selBuku(String(p.NamaLengkap || '').toUpperCase()) + '</td><td class="bk-c">' + selBuku(p.NomorPunggung) + '</td><td>' + selBuku(ttlBuku(p)) + (umurBuku(p) ? '<span class="bk-umur">' + umurBuku(p) + '</span>' : '') +
          '</td><td class="bk-c">' + selBuku(p.NISN) + '</td><td class="bk-c bk-dok">' + kotakDokumen(p) + '</td><td>' + selBuku(posisiBuku(p)) + '</td>'
          : '<td></td><td></td><td></td><td></td><td></td><td></td>') + '</tr>';
    }
    halaman.push('<section class="a4 a4-lanskap"><div class="bk-judul">' + NAMA_TIM_BUKU + '</div>' +
      '<div class="bk-subjudul">NAMA PEMAIN</div>' +
      '<div class="bk-bingkai"><table class="bk-rekap"><colgroup><col style="width:5%"><col style="width:25%"><col style="width:10%"><col style="width:25%"><col style="width:12%"><col style="width:11%"><col style="width:12%"></colgroup>' +
      '<thead><tr><th>NO</th><th>NAMA DEPAN PEMAIN<small>*SESUAI DAPODIK</small></th><th>NOMOR PUNGGUNG</th><th>TEMPAT, TGL. LAHIR<small>*TGL / BLN / THN</small></th><th>NISN</th><th>DOKUMEN IDENTITAS<small>AKTA / KK</small></th><th>POSISI</th></tr></thead>' +
      '<tbody>' + baris + '</tbody></table></div></section>');
  }
  return halaman;
}

// Satu blok biodata (format Sheet 2): 5 baris data + kotak foto 3x4 di kanan.
function blokBiodata(p) {
  p = p || {};
  const foto = p.ID ? fotoBuku(p) : '';
  const baris = function (label, nilai) { return '<tr><th>' + label + '</th><td>' + selBuku(nilai) + '</td></tr>'; };
  return '<div class="bk-bio"><div class="bk-bingkai"><table class="bk-bio-data">' +
      baris('NAMA LENGKAP', String(p.NamaLengkap || '').toUpperCase()) +
      baris('POSISI', posisiBuku(p)) +
      baris('NISN', p.NISN) +
      baris('TEMPAT TGL LAHIR', ttlBuku(p)) +
      baris('NOMOR PUNGGUNG', p.NomorPunggung) + '</table></div>' +
    '<div class="bk-foto">' + (foto ? '<div class="bk-foto-img" role="img" aria-label="Foto ' + esc(p.NamaLengkap) + '" style="background-image:url(\'' + esc(foto) + '\')"></div>' : '<span>FOTO<br>(3x4)</span>') + '</div></div>';
}

// Halaman biodata: beberapa pemain per lembar A4 (hemat kertas), urut sesuai daftar yang dicentang.
// Daftar biodata ditambah form kosong sampai minimal 12 (seperti baris kosong di rekap).
function isiBiodataKosong(daftar) {
  const hasil = daftar.slice();
  while (hasil.length < BARIS_MIN_REKAP) hasil.push(null);
  return hasil;
}

function halamanBiodata(daftar) {
  const halaman = [];
  for (let i = 0; i < daftar.length; i += BIO_PER_HALAMAN) {
    halaman.push('<section class="a4 a4-potret">' +
      '<div class="bk-bingkai"><table class="bk-tim"><tr><th>NAMA TEAM</th><td>' + NAMA_TIM_BUKU + '</td></tr></table></div>' +
      '<div class="bk-bio-judul">BIODATA PEMAIN</div>' +
      '<div class="bk-bio-daftar">' + daftar.slice(i, i + BIO_PER_HALAMAN).map(blokBiodata).join('') + '</div></section>');
  }
  return halaman;
}

function jumlahHalamanBuku(n) {
  if (formatBuku() === 'formulir') return Math.ceil(Math.max(officialDipilih().length, OFF_MIN) / OFF_PER_HAL) + Math.ceil(Math.max(n, BARIS_MIN_REKAP) / FM_PER_HAL);
  return Math.ceil(Math.max(n, BARIS_MIN_REKAP) / BARIS_PER_REKAP) + Math.ceil(Math.max(n, BARIS_MIN_REKAP) / BIO_PER_HALAMAN);
}

function susunDokumenBuku(daftar) {
  if (formatBuku() === 'formulir') return halamanFormulir(daftar).join('');
  return halamanRekap(daftar).concat(halamanBiodata(isiBiodataKosong(daftar))).join('');
}

// ---------- Format dokumen: Buku Pemain (standar) / Formulir Pendaftaran (turnamen) ----------
// Formulir Pendaftaran mengikuti referensi turnamen: halaman OFFICIAL TEAM (foto, jabatan, nama, no. HP),
// lalu PEMAIN TERDAFTAR (foto + biodata + nama ibu kandung + ceklist persyaratan), lalu scan dokumen per pemain.
const OFF_MIN = 3;
const OFF_PER_HAL = 5;
const FM_PER_HAL = 4;
function bacaPref(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
function simpanPref(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
function formatBuku() { return S.bukuFormat === 'formulir' ? 'formulir' : 'standar'; }
function officialDipilih() { return S.buku ? (S.buku.official || []).filter(function (o) { return S.buku.pilihOff[o.ID]; }) : []; }
function isiKosong(daftar, min) { const h = daftar.slice(); while (h.length < min) h.push(null); return h; }
function hurufAwal(t) { return String(t || '').toLowerCase().replace(/(^|[\s\/(-])\S/g, function (m) { return m.toUpperCase(); }); }
// Nama jenis dokumen persyaratan (sesuai menu Jenis Dokumen), dipakai juga untuk form kosong.
function jenisSyarat() {
  const p = (S.buku && S.buku.data || []).find(function (x) { return x.Lampiran && x.Lampiran.length; });
  return p ? p.Lampiran.map(function (l) { return l.Jenis; }) : ['AKTA KELAHIRAN', 'KARTU KELUARGA'];
}
function syaratPemain(p) {
  const jenis = jenisSyarat();
  return jenis.map(function (j, i) {
    const l = p && p.Lampiran ? p.Lampiran.find(function (x) { return x.Jenis === j; }) : null;
    return { jenis: j, ada: !!(p && (l ? l.DokID : (p.Lampiran ? false : p.Dokumen === 'YA'))) };
  });
}
function tglLahirBuku(p) {
  const m = String(p.TanggalLahir || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + ' ' + BULAN_BUKU[Number(m[2]) - 1] + ' ' + m[1] : '';
}
function acaraBuku() { return String(S.bukuAcara || '').trim().toUpperCase(); }

function kopFormulir(judul) {
  const acara = acaraBuku();
  return '<div class="fm-kop"><span class="fm-kop-label">FORMULIR PENDAFTARAN PEMAIN</span>' +
      (acara ? '<b class="fm-kop-acara">' + esc(acara) + '</b>' : '') + '</div>' +
    '<div class="bk-bingkai"><table class="bk-tim"><tr><th>NAMA TEAM</th><td>' + NAMA_TIM_BUKU + '</td></tr></table></div>' +
    '<div class="bk-bio-judul fm-judul">' + judul + '</div>';
}
function fotoFormulir(p, label) {
  const foto = p && p.ID ? fotoBuku(p) : '';
  return '<div class="bk-foto fm-foto">' + (foto ? '<div class="bk-foto-img" role="img" aria-label="Foto ' + esc(p.NamaLengkap) + '" style="background-image:url(\'' + esc(foto) + '\')"></div>' : '<span>' + label + '</span>') + '</div>';
}
function blokOfficial(o) {
  o = o || {};
  const baris = function (l, v) { return '<tr><th>' + l + '</th><td>' + selBuku(v) + '</td></tr>'; };
  return '<div class="fm-off">' + fotoFormulir(o, 'FOTO<br>OFFICIAL') +
    '<div class="bk-bingkai"><table class="bk-bio-data fm-off-data">' +
      baris('JABATAN DALAM TIM', String(o.Jabatan || '').toUpperCase()) +
      baris('NAMA LENGKAP', String(o.NamaLengkap || '').toUpperCase()) +
      baris('NO. HANDPHONE', o.NoHP) + '</table></div></div>';
}
function syaratHtml(p) {
  return '<span class="fm-syarat">' + syaratPemain(p).map(function (s) {
    return '<span class="fm-syarat-item"><span class="dok-cek' + (s.ada ? ' ada' : '') + '">' +
      (s.ada ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 9-10"/></svg>' : '') + '</span>' + esc(hurufAwal(s.jenis)) + '</span>';
  }).join('<span class="dok-pemisah">|</span>') + '</span>';
}
function blokFormulir(p, no) {
  const baris = function (l, v, mentah) { return '<tr><th>' + l + '</th><td>' + (mentah ? v : selBuku(v)) + '</td></tr>'; };
  const q = p || {};
  return '<div class="fm-pemain"><div class="fm-pemain-kepala"><span class="fm-chip">PEMAIN ' + no + '</span>' +
      (q.NomorPunggung ? '<span class="fm-npg">NO. PUNGGUNG <b>' + esc(q.NomorPunggung) + '</b></span>' : '') + '</div>' +
    '<div class="fm-pemain-isi">' + fotoFormulir(p, 'FOTO PEMAIN<br>TERBARU') +
      '<div class="bk-bingkai"><table class="bk-bio-data fm-data">' +
        baris('NAMA LENGKAP', String(q.NamaLengkap || '').toUpperCase()) +
        baris('TEMPAT, TGL. LAHIR', ttlBuku(q)) +
        baris('NISN', q.NISN) +
        baris('POSISI', posisiBuku(q)) +
        baris('NAMA IBU KANDUNG', String(q.NamaIbu || '').toUpperCase()) +
        baris('PERSYARATAN', syaratHtml(p), true) + '</table></div></div></div>';
}
function halamanFormulir(daftar) {
  const hal = [];
  const off = isiKosong(officialDipilih(), OFF_MIN);
  for (let i = 0; i < off.length; i += OFF_PER_HAL) {
    hal.push('<section class="a4 a4-potret fm-hal">' + kopFormulir('OFFICIAL TEAM') +
      '<div class="fm-daftar">' + off.slice(i, i + OFF_PER_HAL).map(blokOfficial).join('') + '</div></section>');
  }
  const pem = isiKosong(daftar, BARIS_MIN_REKAP);
  for (let i = 0; i < pem.length; i += FM_PER_HAL) {
    hal.push('<section class="a4 a4-potret fm-hal">' + kopFormulir('PEMAIN TERDAFTAR') +
      '<div class="fm-daftar">' + pem.slice(i, i + FM_PER_HAL).map(function (p, k) { return blokFormulir(p, i + k + 1); }).join('') + '</div></section>');
  }
  return hal;
}

// ---------- PDF vektor: Formulir Pendaftaran ----------
function kotakCekPdf(pdf, kx, ky, ada, KOTAK) {
  garisPdf(pdf, [138, 128, 148], 0.3);
  pdf.roundedRect(kx, ky, KOTAK, KOTAK, 0.6, 0.6, 'S');
  if (ada) {
    const s = KOTAK / 3.6;
    garisPdf(pdf, [214, 48, 64], 0.6);
    pdf.line(kx + 0.6 * s, ky + 1.9 * s, kx + 1.5 * s, ky + 2.9 * s);
    pdf.line(kx + 1.5 * s, ky + 2.9 * s, kx + 3.4 * s, ky + 0.4 * s);
  }
}
function timBarPdf(pdf, y) {
  const X = 16, L = 178, KIRI = 48;
  isiPdf(pdf, WARNA_PDF.pink);
  pdf.roundedRect(X, y, KIRI + 3, 10, 3, 3, 'F');
  isiPdf(pdf, WARNA_PDF.putih);
  pdf.rect(X + KIRI, y + 0.2, 3.2, 9.6, 'F');
  garisPdf(pdf, WARNA_PDF.garis, 0.3);
  pdf.line(X + KIRI, y, X + KIRI, y + 10);
  pdf.roundedRect(X, y, L, 10, 3, 3, 'S');
  teksSel(pdf, 'NAMA TEAM', X, y, KIRI, 10, { tebal: true, ukuran: 10.5, tengah: true, warna: WARNA_PDF.putih });
  teksSel(pdf, NAMA_TIM_BUKU, X + KIRI, y, L - KIRI, 10, { tebal: true, ukuran: 9.6, pad: 4, maks: 2 });
}
function kopFormulirPdf(pdf, judul) {
  const X = 16, L = 178, acara = acaraBuku();
  if (acara) {
    teksSel(pdf, 'FORMULIR PENDAFTARAN PEMAIN', X, 14, L, 5, { tebal: true, ukuran: 8, tengah: true, warna: [219, 90, 162], pad: 0 });
    teksSel(pdf, acara, X, 19, L, 7, { tebal: true, ukuran: 13.5, tengah: true, warna: [43, 38, 51], pad: 0, maks: 1 });
  } else teksSel(pdf, 'FORMULIR PENDAFTARAN PEMAIN', X, 15, L, 10, { tebal: true, ukuran: 13.5, tengah: true, warna: [43, 38, 51], pad: 0 });
  timBarPdf(pdf, 29);
  teksSel(pdf, judul, X, 42, L, 8, { tebal: true, ukuran: 12, tengah: true, warna: [43, 38, 51] });
  isiPdf(pdf, WARNA_PDF.pink);
  pdf.roundedRect(105 - 7, 50.5, 14, 1, 0.5, 0.5, 'F');
}
function fotoKotakPdf(pdf, gambar, fx, y, W, H, label) {
  if (gambar) pdf.addImage(gambar, 'JPEG', fx, y, W, H);
  else {
    isiPdf(pdf, WARNA_PDF.labelBg);
    pdf.roundedRect(fx, y, W, H, 2.5, 2.5, 'F');
    label.forEach(function (t, i) {
      teksSel(pdf, t, fx, y + (i - (label.length - 1) / 2) * 3.4, W, H, { tebal: true, ukuran: 6.8, tengah: true, warna: [154, 146, 163], pad: 1 });
    });
  }
  garisPdf(pdf, WARNA_PDF.garis, 0.3);
  pdf.roundedRect(fx, y, W, H, 2.5, 2.5, 'S');
}
// Tabel label : isi dengan sudut membulat (gaya sama seperti biodata standar).
function tabelLabelPdf(pdf, x, y, LD, HB, baris, LABEL) {
  const H = HB * baris.length;
  isiPdf(pdf, WARNA_PDF.labelBg);
  pdf.roundedRect(x, y, LABEL + 2.5, H, 2.5, 2.5, 'F');
  isiPdf(pdf, WARNA_PDF.putih);
  pdf.rect(x + LABEL, y + 0.2, 2.7, H - 0.4, 'F');
  garisPdf(pdf, [228, 221, 232], 0.2);
  pdf.line(x + LABEL, y, x + LABEL, y + H);
  for (let i = 1; i < baris.length; i++) pdf.line(x, y + i * HB, x + LD, y + i * HB);
  garisPdf(pdf, WARNA_PDF.garis, 0.3);
  pdf.roundedRect(x, y, LD, H, 2.5, 2.5, 'S');
  baris.forEach(function (b, i) {
    teksSel(pdf, b[0], x, y + i * HB, LABEL, HB, { tebal: true, ukuran: 7.2, warna: WARNA_PDF.labelTeks, pad: 3, maks: 1 });
    if (typeof b[1] === 'function') b[1](x + LABEL, y + i * HB, LD - LABEL, HB);
    else teksSel(pdf, b[1], x + LABEL, y + i * HB, LD - LABEL, HB, { ukuran: 9.2, pad: 3, maks: 1 });
  });
}
function officialPdf(pdf, kelompok, foto) {
  const X = 16, L = 178, FW = 24, FH = 32, JARAK = 6;
  kopFormulirPdf(pdf, 'OFFICIAL TEAM');
  kelompok.forEach(function (o, k) {
    o = o || {};
    const y = 58 + k * (FH + JARAK);
    fotoKotakPdf(pdf, o.ID ? foto[o.ID] : null, X, y, FW, FH, ['FOTO', 'OFFICIAL']);
    const LD = L - FW - 5;
    tabelLabelPdf(pdf, X + FW + 5, y, LD, FH / 3, [
      ['JABATAN DALAM TIM', String(o.Jabatan || '').toUpperCase()], ['NAMA LENGKAP', String(o.NamaLengkap || '').toUpperCase()], ['NO. HANDPHONE', o.NoHP]
    ], LD * 0.34);
  });
}
function formulirPdf(pdf, kelompok, awalNo, foto) {
  const X = 16, L = 178, HB = 6.6, FH = HB * 6, FW = FH * 0.75, KEPALA = 7, JARAK = 6;
  kopFormulirPdf(pdf, 'PEMAIN TERDAFTAR');
  kelompok.forEach(function (p, k) {
    const q = p || {};
    const y = 58 + k * (KEPALA + 1.5 + FH + JARAK);
    // Kepala blok: chip "PEMAIN n" + nomor punggung
    const label = 'PEMAIN ' + (awalNo + k);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8.4);
    const lw = pdf.getTextWidth(label) + 9;
    isiPdf(pdf, WARNA_PDF.pink);
    pdf.roundedRect(X, y, lw, KEPALA, 3.5, 3.5, 'F');
    teksSel(pdf, label, X, y, lw, KEPALA, { tebal: true, ukuran: 8.4, tengah: true, warna: WARNA_PDF.putih, pad: 0 });
    garisPdf(pdf, [236, 226, 236], 0.3);
    pdf.line(X + lw + 3, y + KEPALA / 2, X + L, y + KEPALA / 2);
    if (q.NomorPunggung) {
      const t = 'NO. PUNGGUNG  ' + q.NomorPunggung;
      pdf.setFontSize(8);
      const tw = pdf.getTextWidth(t) + 6;
      isiPdf(pdf, WARNA_PDF.putih); pdf.rect(X + L - tw, y, tw, KEPALA, 'F');
      teksSel(pdf, t, X + L - tw, y, tw, KEPALA, { tebal: true, ukuran: 8, kanan: true, warna: WARNA_PDF.labelTeks, pad: 0 });
    }
    const by = y + KEPALA + 1.5;
    fotoKotakPdf(pdf, q.ID ? foto[q.ID] : null, X, by, FW, FH, ['FOTO PEMAIN', 'TERBARU']);
    const LD = L - FW - 5;
    tabelLabelPdf(pdf, X + FW + 5, by, LD, HB, [
      ['NAMA LENGKAP', String(q.NamaLengkap || '').toUpperCase()], ['TEMPAT, TGL. LAHIR', ttlBuku(q)], ['NISN', q.NISN],
      ['POSISI', posisiBuku(q)], ['NAMA IBU KANDUNG', String(q.NamaIbu || '').toUpperCase()],
      ['PERSYARATAN', function (x, yy, w, h) {
        const KOTAK = 3.4;
        let cx = x + 3;
        syaratPemain(p).forEach(function (s, i) {
          if (i) {
            garisPdf(pdf, [170, 162, 180], 0.25);
            pdf.line(cx + 0.5, yy + h / 2 - 2, cx + 0.5, yy + h / 2 + 2);
            cx += 3.5;
          }
          kotakCekPdf(pdf, cx, yy + (h - KOTAK) / 2, s.ada, KOTAK);
          const t = hurufAwal(s.jenis);
          pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.2);
          teksSel(pdf, t, cx + KOTAK + 1.2, yy, pdf.getTextWidth(t) + 2, h, { ukuran: 8.2, pad: 0, maks: 1 });
          cx += KOTAK + 1.2 + pdf.getTextWidth(t) + 3;
        });
      }]
    ], LD * 0.3);
  });
}

// Catatan kaki setiap halaman: sumber dokumen (website ASTI-MALUT), waktu cetak, dan nomor halaman.
function situsBuku() {
  const h = String(location.hostname || '');
  return /google|googleusercontent|^localhost$|^127\./.test(h) || !h ? '' : h;
}
function waktuCetakBuku() {
  const d = new Date();
  const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear() + ', ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
}
function teksSumberBuku() {
  const situs = situsBuku();
  return 'Sumber dokumen: Website resmi ASTI-MALUT' + (situs ? ' · ' + situs : '');
}
function nomoriHalaman() {
  const hal = $$('#pv-halaman .a4');
  const waktu = waktuCetakBuku();
  hal.forEach(function (h, i) {
    let kaki = $('.bk-kaki', h);
    if (!kaki) { kaki = document.createElement('div'); kaki.className = 'bk-kaki'; h.appendChild(kaki); }
    kaki.innerHTML = '<span>' + esc(teksSumberBuku()) + '</span><span>Dicetak ' + esc(waktu) + ' · Halaman ' + (i + 1) + ' dari ' + hal.length + '</span>';
  });
}

function skalaHalaman(wadah) {
  if (wadah && wadah.id === 'pv-area') nomoriHalaman();
  const lebar = wadah.clientWidth - 24;
  $$('.a4', wadah).forEach(function (h) {
    h.style.zoom = '';
    const asli = h.offsetWidth;
    h.style.zoom = asli > lebar ? String(Math.max(0.2, lebar / asli)) : '';
  });
}

// ---------- Detail biodata (modal) ----------
function bukaBiodata(id) {
  const p = S.buku && S.buku.data.find(function (x) { return x.ID === id; });
  if (!p) return;
  S.bukuDetail = p;
  $('#bio-judul').textContent = 'Biodata: ' + p.NamaLengkap;
  $('#bio-isi').innerHTML = halamanBiodata([p]).join('');
  bukaModal('modal-biodata');
  skalaHalaman($('#bio-isi'));
}

// ---------- Pratinjau, cetak, unduh PDF ----------
async function bukaPratinjauBuku(daftar) {
  daftar = daftar || bukuDipilih();
  if (!daftar.length) { toast('Pilih minimal satu pemain terlebih dahulu.', 'gagal'); return false; }
  S.pvDaftar = daftar;
  const ov = $('#pratinjau-buku');
  ov.hidden = false;
  document.documentElement.classList.add('pv-buka');
  document.body.classList.add('modal-terbuka');
  $('#pv-info').textContent = (formatBuku() === 'formulir' ? 'Formulir Pendaftaran • ' : '') + daftar.length + ' pemain • ' + jumlahHalamanBuku(daftar.length) + ' halaman A4';
  $('#pv-halaman').innerHTML = susunDokumenBuku(daftar);
  $('#pv-area').scrollTop = 0;
  skalaHalaman($('#pv-area'));
  S.pvLampiranJanji = muatLampiranPratinjau(daftar);
  return true;
}

// Ambil foto sebagai base64 (khusus Unduh PDF), 5 pemain per panggilan, 3 panggilan sekaligus.
async function siapkanFotoPdf(daftar, lapor) {
  const perlu = daftar.filter(function (p) { return (p.FotoKartu || p.FotoProfil) && S.buku.foto[p.ID] === undefined; }).map(function (p) { return p.ID; });
  const kelompok = [];
  for (let i = 0; i < perlu.length; i += 5) kelompok.push(perlu.slice(i, i + 5));
  let selesai = 0;
  const kerja = async function () {
    while (kelompok.length) {
      const ids = kelompok.shift();
      try {
        const f = await panggil('fotoBukuPemain', ids);
        ids.forEach(function (id) { S.buku.foto[id] = (f && f[id]) || ''; });
      } catch (e) { ids.forEach(function (id) { S.buku.foto[id] = ''; }); }
      selesai += ids.length;
      if (lapor) lapor(selesai, perlu.length);
    }
  };
  await Promise.all([kerja(), kerja(), kerja()]);
}

function tutupPratinjauBuku() {
  S.pvDaftar = null;
  S.pvLampiran = [];
  $('#pratinjau-buku').hidden = true;
  $('#pv-halaman').innerHTML = '';
  document.documentElement.classList.remove('pv-buka');
  if (!S.modalTerbuka.length) document.body.classList.remove('modal-terbuka');
}

function tungguGambar(wadah) {
  const gambar = $$('img', wadah).map(function (img) {
    return img.complete ? Promise.resolve() : new Promise(function (ok) { img.onload = img.onerror = ok; });
  });
  return Promise.all(gambar.concat($$('.bk-foto-img', wadah).map(function (el) {
    const m = /url\(["']?(.*?)["']?\)/.exec(el.style.backgroundImage || '');
    if (!m) return Promise.resolve();
    return new Promise(function (ok) { const img = new Image(); img.onload = img.onerror = ok; img.src = m[1]; });
  })));
}

async function cetakBuku() {
  toast('Menyiapkan dokumen untuk dicetak...', 'info');
  await S.pvLampiranJanji;
  await tungguGambar($('#pv-halaman'));
  $$('#pv-halaman .a4').forEach(function (h) { h.dataset.zoom = h.style.zoom; h.style.zoom = ''; });
  const kembali = function () {
    $$('#pv-halaman .a4').forEach(function (h) { h.style.zoom = h.dataset.zoom || ''; });
    window.removeEventListener('afterprint', kembali);
  };
  window.addEventListener('afterprint', kembali);
  setTimeout(function () { window.print(); setTimeout(kembali, 800); }, 60);
}

const skripTermuat = {};
function muatSkrip(url) {
  if (!skripTermuat[url]) {
    skripTermuat[url] = new Promise(function (ok, gagalMuat) {
      const s = document.createElement('script');
      s.src = url;
      s.onload = ok;
      s.onerror = function () { delete skripTermuat[url]; gagalMuat(new Error('Pustaka PDF gagal dimuat. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
  }
  return skripTermuat[url];
}

function simpanBlob(blob, nama) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
}

// ---------- PDF vektor (jsPDF): teks tajam & rata tengah, foto resolusi tinggi ----------
const WARNA_PDF = {
  teks: [31, 27, 36], garis: [207, 198, 214], garisDalam: [221, 213, 226], kepala: [217, 225, 242], kepalaTeks: [31, 42, 68],
  zebra: [250, 248, 252], pink: [232, 121, 185], labelBg: [251, 246, 250], labelTeks: [74, 67, 82], abu: [138, 128, 148], putih: [255, 255, 255]
};

// Foto 3x4 dipotong rapi (cover, rata atas) dengan sudut membulat, hasil JPEG 600x800.
function fotoPdf(src) {
  return new Promise(function (ok) {
    if (!src) { ok(null); return; }
    const img = new Image();
    if (!/^data:/.test(src)) img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        const W = 600, H = 800, R = 54;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, W, H);
        g.beginPath();
        g.moveTo(R, 0); g.lineTo(W - R, 0); g.quadraticCurveTo(W, 0, W, R); g.lineTo(W, H - R); g.quadraticCurveTo(W, H, W - R, H);
        g.lineTo(R, H); g.quadraticCurveTo(0, H, 0, H - R); g.lineTo(0, R); g.quadraticCurveTo(0, 0, R, 0); g.closePath();
        g.clip();
        const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        g.drawImage(img, (W - w) / 2, 0, w, h);
        ok(c.toDataURL('image/jpeg', 0.92));
      } catch (e) { ok(null); }
    };
    img.onerror = function () { ok(null); };
    img.src = src;
  });
}

function teksSel(pdf, isi, x, y, w, h, o) {
  o = o || {};
  pdf.setFont('helvetica', o.tebal ? 'bold' : 'normal');
  pdf.setFontSize(o.ukuran || 9);
  pdf.setTextColor.apply(pdf, o.warna || WARNA_PDF.teks);
  const pad = o.pad === undefined ? 2.5 : o.pad;
  const baris = pdf.splitTextToSize(String(isi || ''), w - pad * 2).slice(0, o.maks || 2);
  const tinggiBaris = (o.ukuran || 9) * 0.3528 * 1.2;
  const awal = y + h / 2 - (baris.length - 1) * tinggiBaris / 2;
  const tx = o.tengah ? x + w / 2 : (o.kanan ? x + w - pad : x + pad);
  const rata = o.tengah ? 'center' : (o.kanan ? 'right' : 'left');
  baris.forEach(function (b, i) { pdf.text(b, tx, awal + i * tinggiBaris, { baseline: 'middle', align: rata }); });
}

function garisPdf(pdf, warna, tebal) { pdf.setDrawColor.apply(pdf, warna); pdf.setLineWidth(tebal); }
function isiPdf(pdf, warna) { pdf.setFillColor.apply(pdf, warna); }

function rekapPdf(pdf, daftar, awal, total) {
  const X = 16, L = 265;
  garisPdf(pdf, [43, 38, 51], 0.45);
  pdf.roundedRect(X, 14, L, 11, 3, 3, 'S');
  teksSel(pdf, NAMA_TIM_BUKU, X, 14, L, 11, { tebal: true, ukuran: 14, tengah: true });
  teksSel(pdf, 'NAMA PEMAIN', X, 27, L, 8, { tebal: true, ukuran: 11.5, tengah: true, warna: [43, 38, 51] });

  const persen = [5, 25, 10, 25, 12, 11, 12];
  const lebar = persen.map(function (p) { return L * p / 100; });
  const kolX = []; let cx = X; lebar.forEach(function (w) { kolX.push(cx); cx += w; });
  const kepala = [['NO'], ['NAMA DEPAN PEMAIN', '*SESUAI DAPODIK'], ['NOMOR PUNGGUNG'], ['TEMPAT, TGL. LAHIR', '*TGL / BLN / THN'], ['NISN'], ['DOKUMEN IDENTITAS', 'AKTA / KK'], ['POSISI']];
  const Y = 37, HK = 12, HB = 9;
  const akhir = Math.min(total, awal + BARIS_PER_REKAP);
  const nBaris = akhir - awal;
  const tinggi = HK + nBaris * HB;

  isiPdf(pdf, WARNA_PDF.kepala);
  pdf.roundedRect(X, Y, L, HK + 3, 3, 3, 'F');
  for (let i = 0; i < nBaris; i++) {
    isiPdf(pdf, i % 2 ? WARNA_PDF.zebra : WARNA_PDF.putih);
    pdf.rect(X, Y + HK + i * HB, L, HB, 'F');
  }
  kepala.forEach(function (k, c) {
    if (k.length === 1) { teksSel(pdf, k[0], kolX[c], Y, lebar[c], HK, { tebal: true, ukuran: 7.6, tengah: true, warna: WARNA_PDF.kepalaTeks, pad: 1.5 }); return; }
    teksSel(pdf, k[0], kolX[c], Y - 1.8, lebar[c], HK, { tebal: true, ukuran: 7.6, tengah: true, warna: WARNA_PDF.kepalaTeks, pad: 1.5 });
    teksSel(pdf, k[1], kolX[c], Y + 2.4, lebar[c], HK, { tebal: true, ukuran: 5.8, tengah: true, warna: [90, 100, 125], pad: 1.5 });
  });
  for (let i = 0; i < nBaris; i++) {
    const n = awal + i, p = daftar[n], y = Y + HK + i * HB;
    teksSel(pdf, (n + 1) + '.', kolX[0], y, lebar[0], HB, { tengah: true });
    if (!p) continue;
    teksSel(pdf, String(p.NamaLengkap || '').toUpperCase(), kolX[1], y, lebar[1], HB, { tebal: true, ukuran: 8.6 });
    teksSel(pdf, p.NomorPunggung, kolX[2], y, lebar[2], HB, { tengah: true });
    const umur = umurBuku(p);
    if (umur) {
      teksSel(pdf, ttlBuku(p), kolX[3], y - 1.7, lebar[3], HB, { ukuran: 8.6, maks: 1 });
      teksSel(pdf, umur, kolX[3], y + 2.3, lebar[3], HB, { tebal: true, ukuran: 6.6, warna: WARNA_PDF.abu, maks: 1 });
    } else teksSel(pdf, ttlBuku(p), kolX[3], y, lebar[3], HB, { ukuran: 8.6 });
    teksSel(pdf, p.NISN, kolX[4], y, lebar[4], HB, { tengah: true });
    // Kotak ceklist per dokumen (Akta | KK), dipisah garis tegak.
    const status = statusDokumen(p), KOTAK = 3.6, SELA = 5;
    let kx = kolX[5] + (lebar[5] - (status.length * KOTAK + (status.length - 1) * SELA)) / 2;
    const ky = y + (HB - KOTAK) / 2;
    status.forEach(function (ada, k) {
      if (k) {
        garisPdf(pdf, [170, 162, 180], 0.25);
        pdf.line(kx - SELA / 2, ky - 0.3, kx - SELA / 2, ky + KOTAK + 0.3);
      }
      garisPdf(pdf, [138, 128, 148], 0.3);
      pdf.roundedRect(kx, ky, KOTAK, KOTAK, 0.6, 0.6, 'S');
      if (ada) {
        garisPdf(pdf, [214, 48, 64], 0.6);
        pdf.line(kx + 0.6, ky + 1.9, kx + 1.5, ky + 2.9);
        pdf.line(kx + 1.5, ky + 2.9, kx + 3.4, ky + 0.4);
      }
      kx += KOTAK + SELA;
    });
    teksSel(pdf, posisiBuku(p), kolX[6], y, lebar[6], HB, { ukuran: 8.6 });
  }
  garisPdf(pdf, WARNA_PDF.garisDalam, 0.2);
  for (let c = 1; c < kolX.length; c++) pdf.line(kolX[c], Y, kolX[c], Y + tinggi);
  pdf.line(X, Y + HK, X + L, Y + HK);
  for (let i = 1; i < nBaris; i++) pdf.line(X, Y + HK + i * HB, X + L, Y + HK + i * HB);
  garisPdf(pdf, WARNA_PDF.garis, 0.3);
  pdf.roundedRect(X, Y, L, tinggi, 3, 3, 'S');
}

function biodataPdf(pdf, kelompok, foto) {
  const X = 16, L = 178, KIRI = 48;
  isiPdf(pdf, WARNA_PDF.pink);
  pdf.roundedRect(X, 16, KIRI + 3, 10, 3, 3, 'F');
  isiPdf(pdf, WARNA_PDF.putih);
  pdf.rect(X + KIRI, 16.2, 3.2, 9.6, 'F');
  garisPdf(pdf, WARNA_PDF.garis, 0.3);
  pdf.line(X + KIRI, 16, X + KIRI, 26);
  pdf.roundedRect(X, 16, L, 10, 3, 3, 'S');
  teksSel(pdf, 'NAMA TEAM', X, 16, KIRI, 10, { tebal: true, ukuran: 10.5, tengah: true, warna: WARNA_PDF.putih });
  teksSel(pdf, NAMA_TIM_BUKU, X + KIRI, 16, L - KIRI, 10, { tebal: true, ukuran: 9.6, pad: 4, maks: 2 });
  teksSel(pdf, 'BIODATA PEMAIN', X, 29, L, 8, { tebal: true, ukuran: 12, tengah: true, warna: [43, 38, 51] });
  isiPdf(pdf, WARNA_PDF.pink);
  pdf.roundedRect(105 - 7, 37.5, 14, 1, 0.5, 0.5, 'F');

  const FOTO_W = 28, H_BARIS = 7.4, H = H_BARIS * 5, JARAK = 6;
  const LD = L - 5 - FOTO_W, LABEL = LD * 0.36;
  kelompok.forEach(function (p, k) {
    p = p || {};
    const y = 44 + k * (H + JARAK);
    const baris = [['NAMA LENGKAP', String(p.NamaLengkap || '').toUpperCase()], ['POSISI', posisiBuku(p)], ['NISN', p.NISN], ['TEMPAT TGL LAHIR', ttlBuku(p)], ['NOMOR PUNGGUNG', p.NomorPunggung]];
    isiPdf(pdf, WARNA_PDF.labelBg);
    pdf.roundedRect(X, y, LABEL + 2.5, H, 2.5, 2.5, 'F');
    isiPdf(pdf, WARNA_PDF.putih);
    pdf.rect(X + LABEL, y + 0.2, 2.7, H - 0.4, 'F');
    garisPdf(pdf, [228, 221, 232], 0.2);
    pdf.line(X + LABEL, y, X + LABEL, y + H);
    for (let i = 1; i < 5; i++) pdf.line(X, y + i * H_BARIS, X + LD, y + i * H_BARIS);
    garisPdf(pdf, WARNA_PDF.garis, 0.3);
    pdf.roundedRect(X, y, LD, H, 2.5, 2.5, 'S');
    baris.forEach(function (b, i) {
      teksSel(pdf, b[0], X, y + i * H_BARIS, LABEL, H_BARIS, { tebal: true, ukuran: 7.4, warna: WARNA_PDF.labelTeks, pad: 3, maks: 1 });
      teksSel(pdf, b[1], X + LABEL, y + i * H_BARIS, LD - LABEL, H_BARIS, { ukuran: 9.2, pad: 3, maks: 1 });
    });
    const fx = X + L - FOTO_W;
    const gambar = p.ID ? foto[p.ID] : null;
    if (gambar) pdf.addImage(gambar, 'JPEG', fx, y, FOTO_W, H);
    else {
      isiPdf(pdf, WARNA_PDF.labelBg);
      pdf.roundedRect(fx, y, FOTO_W, H, 2.5, 2.5, 'F');
      teksSel(pdf, 'FOTO', fx, y - 1.6, FOTO_W, H, { tebal: true, ukuran: 7.2, tengah: true, warna: [154, 146, 163] });
      teksSel(pdf, '(3x4)', fx, y + 1.8, FOTO_W, H, { tebal: true, ukuran: 7.2, tengah: true, warna: [154, 146, 163] });
    }
    garisPdf(pdf, WARNA_PDF.garis, 0.3);
    pdf.roundedRect(fx, y, FOTO_W, H, 2.5, 2.5, 'S');
  });
}

async function unduhPdfBuku(btn) {
  if (btn) tombolMemuat(btn, true);
  const labelAsli = btn ? btn.innerHTML : '';
  try {
    const muatPustaka = muatSkrip(SKRIP_JSPDF);
    const daftar = S.pvDaftar || [];
    if (!daftar.length) throw new Error('Dokumen belum siap.');
    if (btn) btn.innerHTML = 'Menunggu lampiran...';
    await S.pvLampiranJanji;
    const lampiran = S.pvLampiran || [];
    const formulir = formatBuku() === 'formulir';
    const officials = formulir ? officialDipilih() : [];
    await siapkanFotoPdf(daftar.concat(officials), function (n, total) { if (btn) btn.innerHTML = 'Foto ' + n + '/' + total + '...'; });
    $('#pv-halaman').innerHTML = susunDokumenBuku(daftar) + halamanLampiranHtml(lampiran);
    skalaHalaman($('#pv-area'));
    const foto = {};
    const semuaFoto = daftar.concat(officials);
    for (let i = 0; i < semuaFoto.length; i++) {
      if (btn) btn.innerHTML = 'Menyusun ' + (i + 1) + '/' + semuaFoto.length + '...';
      foto[semuaFoto[i].ID] = await fotoPdf(S.buku.foto[semuaFoto[i].ID] || fotoBuku(semuaFoto[i]));
    }
    await muatPustaka;
    const pdf = new window.jspdf.jsPDF({ orientation: formulir ? 'portrait' : 'landscape', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: (formulir ? 'Formulir Pendaftaran Pemain' + (acaraBuku() ? ' - ' + acaraBuku() : '') : 'Buku Pemain') + ' - ' + NAMA_TIM_BUKU, creator: 'ASTI U9 Maluku Utara' });
    if (formulir) {
      const off = isiKosong(officials, OFF_MIN);
      for (let i = 0; i < off.length; i += OFF_PER_HAL) {
        if (i > 0) pdf.addPage('a4', 'portrait');
        officialPdf(pdf, off.slice(i, i + OFF_PER_HAL), foto);
      }
      const pem = isiKosong(daftar, BARIS_MIN_REKAP);
      for (let i = 0; i < pem.length; i += FM_PER_HAL) {
        pdf.addPage('a4', 'portrait');
        formulirPdf(pdf, pem.slice(i, i + FM_PER_HAL), i + 1, foto);
      }
    } else {
      const total = Math.max(daftar.length, BARIS_MIN_REKAP);
      for (let awal = 0; awal < total; awal += BARIS_PER_REKAP) {
        if (awal > 0) pdf.addPage('a4', 'landscape');
        rekapPdf(pdf, daftar, awal, total);
      }
      const bio = isiBiodataKosong(daftar);
      for (let i = 0; i < bio.length; i += BIO_PER_HALAMAN) {
        pdf.addPage('a4', 'portrait');
        biodataPdf(pdf, bio.slice(i, i + BIO_PER_HALAMAN), foto);
      }
    }
    lampiranPdf(pdf, lampiran);
    // Catatan kaki di setiap halaman PDF.
    const jmlHal = pdf.getNumberOfPages(), waktuCetak = waktuCetakBuku();
    for (let i = 1; i <= jmlHal; i++) {
      pdf.setPage(i);
      const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight(), M = 14, Y = PH - 8;
      garisPdf(pdf, [228, 221, 232], 0.25);
      pdf.line(M, Y - 3.2, PW - M, Y - 3.2);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(138, 128, 148);
      pdf.text(teksSumberBuku().replace('·', '-'), M, Y, { baseline: 'middle' });
      pdf.text('Dicetak ' + waktuCetak + ' - Halaman ' + i + ' dari ' + jmlHal, PW - M, Y, { baseline: 'middle', align: 'right' });
    }
    const d = new Date();
    const tgl = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    simpanBlob(pdf.output('blob'), (formulir ? 'Formulir-Pendaftaran-ASTI-MALUT-' : 'Buku-Pemain-ASTI-U9-') + tgl + '.pdf');
    toast(formulir ? 'PDF Formulir Pendaftaran berhasil dibuat.' : 'PDF Buku Pemain berhasil dibuat.', 'sukses');
  } catch (err) { gagal(err); }
  finally { if (btn) { btn.innerHTML = labelAsli; tombolMemuat(btn, false); } }
}

// ---------- Lampiran dokumen (Akta Kelahiran, Kartu Keluarga, ...) ----------
// Urutan: semua dokumen jenis pertama sesuai urutan pemain, lalu jenis berikutnya, dst.
const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';
const MAKS_HAL_LAMPIRAN = 6;
let pdfjsJanji = null;

function muatPdfJs() {
  if (!pdfjsJanji) {
    pdfjsJanji = import(PDFJS_URL).then(function (m) {
      const lib = m.getDocument ? m : (m.default || m);
      lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      return lib;
    }).catch(function () { pdfjsJanji = null; throw new Error('Pustaka pembaca PDF gagal dimuat. Periksa koneksi internet.'); });
  }
  return pdfjsJanji;
}

function daftarLampiran(daftar) {
  if (formatBuku() === 'formulir') {
    // Formulir: scan persyaratan per pemain (Pemain 1: semua dokumen, lalu Pemain 2, dst.).
    const h = [];
    daftar.forEach(function (p, i) {
      (p.Lampiran || []).forEach(function (l) { if (l.DokID) h.push({ p: p, jenis: l.Jenis, dokId: l.DokID, tipe: l.Tipe, no: i + 1 }); });
    });
    return h;
  }
  const urutJenis = [];
  daftar.forEach(function (p) { (p.Lampiran || []).forEach(function (l) { if (urutJenis.indexOf(l.Jenis) === -1) urutJenis.push(l.Jenis); }); });
  const hasil = [];
  urutJenis.forEach(function (jenis) {
    daftar.forEach(function (p) {
      (p.Lampiran || []).forEach(function (l) { if (l.Jenis === jenis && l.DokID) hasil.push({ p: p, jenis: jenis, dokId: l.DokID, tipe: l.Tipe }); });
    });
  });
  return hasil;
}

function kecilkanGambar(src, maks) {
  return new Promise(function (ok) {
    const img = new Image();
    img.onload = function () {
      const s = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      ok({ src: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height });
    };
    img.onerror = function () { ok(null); };
    img.src = src;
  });
}

// True bila kanvas hampir seluruhnya putih (PDF gagal dirender, mis. hasil scan format khusus).
function kanvasKosong(c) {
  try {
    const k = document.createElement('canvas');
    k.width = 120; k.height = Math.max(1, Math.round(120 * c.height / c.width));
    const g = k.getContext('2d');
    g.drawImage(c, 0, 0, k.width, k.height);
    const d = g.getImageData(0, 0, k.width, k.height).data;
    let isi = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) isi++;
    return isi < (d.length / 4) * 0.005;
  } catch (e) { return false; }
}

// Cadangan: gambar halaman pertama dari Google Drive (render di server).
async function halamanDariServer(dokId) {
  const f = await panggil('gambarDokumen', dokId);
  const g = await kecilkanGambar('data:' + f.mime + ';base64,' + f.base64, 1800);
  if (g) g.sumber = 'server';
  return g ? [g] : [];
}

// Ubah file dokumen (PDF / JPG / PNG) menjadi gambar per halaman.
async function halamanDokumen(f, dokId) {
  if (f.mime === 'application/pdf') {
    if (S.buku.paksaServer && S.buku.paksaServer[dokId]) return halamanDariServer(dokId);
    try {
      const hasil = await renderPdfBrowser(f);
      if (hasil.length && !hasil.some(function (h) { return h.kosong; })) return hasil;
    } catch (e) { console.error('Render PDF ' + dokId + ': ' + e.message); }
    return dokId ? halamanDariServer(dokId) : [];
  }
  const g = await kecilkanGambar('data:' + f.mime + ';base64,' + f.base64, 1800);
  return g ? [g] : [];
}

async function renderPdfBrowser(f) {
  {
    const lib = await muatPdfJs();
    const biner = atob(f.base64);
    const data = new Uint8Array(biner.length);
    for (let i = 0; i < biner.length; i++) data[i] = biner.charCodeAt(i);
    const doc = await lib.getDocument({ data: data }).promise;
    const hasil = [];
    for (let i = 1; i <= Math.min(doc.numPages, MAKS_HAL_LAMPIRAN); i++) {
      const hal = await doc.getPage(i);
      const v1 = hal.getViewport({ scale: 1 });
      const vp = hal.getViewport({ scale: Math.min(2.5, 1600 / Math.max(v1.width, v1.height)) });
      const c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      await hal.render({ canvasContext: g, canvas: c, viewport: vp }).promise;
      hasil.push({ src: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height, kosong: kanvasKosong(c) });
    }
    try { await doc.destroy(); } catch (e) { /* abaikan */ }
    return hasil;
  }
}

async function siapkanLampiran(items, lapor) {
  const perlu = [];
  items.forEach(function (it) { if (!S.buku.lampiran[it.dokId] && perlu.indexOf(it.dokId) === -1) perlu.push(it.dokId); });
  let selesai = 0;
  const antre = perlu.slice();
  const kerja = async function () {
    while (antre.length) {
      const id = antre.shift();
      try { S.buku.lampiran[id] = await halamanDokumen(await panggil('bukaDokumen', id), id); }
      catch (e) { S.buku.lampiran[id] = []; console.error('Lampiran ' + id + ': ' + e.message); toast('Lampiran ' + id + ' gagal dimuat: ' + e.message, 'gagal'); }
      selesai++;
      if (lapor) lapor(selesai, perlu.length);
    }
  };
  await Promise.all([kerja(), kerja()]);
}

function halamanLampiranHtml(items) {
  let html = '';
  items.forEach(function (it) {
    const hal = S.buku.lampiran[it.dokId] || [];
    hal.forEach(function (h, i) {
      html += '<section class="a4 bk-lampiran ' + (h.w > h.h ? 'a4-lanskap' : 'a4-potret') + '">' +
        '<div class="bk-lampiran-kepala"><span class="bk-lampiran-jenis">' + esc(labelLampiran(it)) + '</span>' +
        '<b>' + esc(namaLampiran(it)) + '</b>' +
        (hal.length > 1 ? '<span class="bk-lampiran-hal">Hal. ' + (i + 1) + '/' + hal.length + '</span>' : '') +
        (i === 0 ? '<span class="pv-lampiran-alat">' +
          '<span class="pv-sumber">' + (h.sumber === 'server' ? 'Gambar: Google Drive' : 'Gambar: browser') + '</span>' +
          '<button class="pv-render-server" type="button" data-render-server="' + esc(it.dokId) + '" title="Ambil ulang gambar dokumen dari Google Drive">' + ikon('i-segar') + ' Tampil kosong? Muat ulang dari Drive</button>' +
          '<button class="pv-render-server" type="button" data-lihat-asli="' + esc(it.dokId) + '" title="Buka file asli dokumen">' + ikon('i-mata') + ' Lihat file asli</button>' +
          '</span>' : '') + '</div>' +
        '<div class="bk-lampiran-isi"><img src="' + h.src + '" alt="' + esc(it.jenis + ' ' + it.p.NamaLengkap) + '"></div></section>';
    });
  });
  return html;
}

// Muat lampiran untuk pratinjau yang sedang terbuka, lalu tempel setelah halaman biodata.
function muatLampiranPratinjau(daftar) {
  S.pvLampiran = [];
  if (!S.bukuLampiran) return Promise.resolve();
  const items = daftar ? daftarLampiran(daftar) : [];
  if (!items.length) return Promise.resolve();
  const wadah = $('#pv-halaman');
  const status = document.createElement('p');
  status.className = 'pv-memuat pv-lampiran-status';
  status.textContent = 'Memuat lampiran dokumen...';
  wadah.appendChild(status);
  const lapor = function (n, total) { status.textContent = 'Memuat lampiran dokumen ' + n + '/' + total + '...'; };
  return siapkanLampiran(items, lapor).then(function () {
    if (S.pvDaftar !== daftar) return;
    S.pvLampiran = items;
    status.insertAdjacentHTML('beforebegin', halamanLampiranHtml(items));
    status.remove();
    skalaHalaman($('#pv-area'));
    const nHal = $$('#pv-halaman .bk-lampiran').length;
    $('#pv-info').textContent = daftar.length + ' pemain • ' + $$('#pv-halaman .a4').length + ' halaman A4 (' + nHal + ' lampiran)';
  }).catch(function (e) { status.textContent = 'Lampiran gagal dimuat: ' + e.message; status.classList.add('teks-gagal'); });
}

function labelLampiran(it) { return it.no ? 'SCAN ' + it.jenis : 'LAMPIRAN · ' + it.jenis; }
function namaLampiran(it) { return (it.no ? 'PEMAIN ' + it.no + ' · ' : '') + String(it.p.NamaLengkap || '').toUpperCase(); }

function lampiranPdf(pdf, items) {
  items.forEach(function (it) {
    const hal = S.buku.lampiran[it.dokId] || [];
    hal.forEach(function (h, i) {
      const lanskap = h.w > h.h;
      const PW = lanskap ? 297 : 210, PH = lanskap ? 210 : 297, M = 14;
      pdf.addPage('a4', lanskap ? 'landscape' : 'portrait');
      const label = labelLampiran(it);
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7.2);
      const lw = pdf.getTextWidth(label) + 6;
      isiPdf(pdf, [252, 231, 243]);
      pdf.roundedRect(M, M, lw, 6, 3, 3, 'F');
      teksSel(pdf, label, M, M, lw, 6, { tebal: true, ukuran: 7.2, tengah: true, warna: [219, 90, 162], pad: 0 });
      teksSel(pdf, namaLampiran(it), M + lw + 2, M, PW - 2 * M - lw - 30, 6, { tebal: true, ukuran: 10.5, pad: 1, maks: 1 });
      if (hal.length > 1) teksSel(pdf, 'Hal. ' + (i + 1) + '/' + hal.length, PW - M - 30, M, 30, 6, { ukuran: 8, warna: WARNA_PDF.abu, pad: 0, kanan: true });
      garisPdf(pdf, [228, 221, 232], 0.25);
      pdf.line(M, M + 9, PW - M, M + 9);
      const aw = PW - 2 * M, ah = PH - M - (M + 14);
      const s = Math.min(aw / h.w, ah / h.h);
      const w = h.w * s, t = h.h * s;
      pdf.addImage(h.src, 'JPEG', M + (aw - w) / 2, M + 14, w, t);
      garisPdf(pdf, [228, 221, 232], 0.25);
      pdf.rect(M + (aw - w) / 2, M + 14, w, t, 'S');
    });
  });
}

// Paksa satu dokumen dirender oleh Google Drive (server), lalu susun ulang halaman lampiran.
async function muatUlangDariDrive(dokId, btn) {
  tombolMemuat(btn, true);
  try {
    S.buku.paksaServer = S.buku.paksaServer || {};
    S.buku.paksaServer[dokId] = true;
    const hal = await halamanDariServer(dokId);
    if (!hal.length) throw new Error('Gambar dari Google Drive kosong.');
    S.buku.lampiran[dokId] = hal;
    $$('#pv-halaman .bk-lampiran').forEach(function (el) { el.remove(); });
    $('#pv-halaman').insertAdjacentHTML('beforeend', halamanLampiranHtml(S.pvLampiran || []));
    skalaHalaman($('#pv-area'));
    toast('Lampiran dimuat ulang dari Google Drive.', 'sukses');
  } catch (err) { gagal(err); tombolMemuat(btn, false); }
}

// ===== BLOK: M13_SURAT_IZIN =====
// Surat izin digital (khusus Admin). Data tersimpan di sheet SuratIzin, PDF dibuat di browser.
const BULAN_SURAT = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const MAKS_SISWA_SURAT = 15;
// Logo kop surat (resolusi tinggi, latar putih).
const LOGO_SURAT = 'assets/ikon/logo-surat.jpg';

function tglSurat(t) {
  const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Number(m[3]) + ' ' + BULAN_SURAT[Number(m[2]) - 1] + ' ' + m[1] : String(t || '');
}
function hariIniIso() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function siswaSurat(r) {
  try { const d = JSON.parse(r.DaftarSiswa || '[]'); return Array.isArray(d) ? d : []; } catch (e) { return []; }
}
function nomorSuratBerikut() {
  const d = new Date();
  let maks = 0;
  (S.data.SuratIzin || []).forEach(function (r) {
    if (String(r.Nomor || '').indexOf('/' + d.getFullYear()) === -1) return;
    const n = parseInt(String(r.Nomor), 10);
    if (n > maks) maks = n;
  });
  return (maks + 1) + '/ASTIMALUT/' + ROMAWI[d.getMonth()] + '/' + d.getFullYear();
}

function renderM13() {
  const d = S.data.SuratIzin || [];
  $('#tabel-m13').innerHTML = d.length ? d.map(function (r) {
    const siswa = siswaSurat(r);
    return '<tr>' + sel('Nomor', '<strong>' + esc(r.Nomor) + '</strong>') + sel('Tanggal', esc(tglSurat(r.Tanggal))) +
      sel('Kepada', esc(r.Tujuan)) + sel('Kegiatan', esc(r.NamaKegiatan)) +
      sel('Siswa', esc(siswa.map(function (x) { return x.n; }).join(', ') || '-')) +
      sel('', '<div class="aksi-tabel"><button class="tombol-garis tombol-kecil" type="button" data-surat-pdf="' + esc(r.ID) + '">' + ikon('i-dokumen') + ' PDF</button>' +
        tombolAksi('SuratIzin', r.ID).replace('<div class="aksi-tabel">', ''), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, 'Belum ada surat. Klik "Buat Surat" untuk membuat surat izin baru.');
}

function barisSiswaHtml(x) {
  x = x || {};
  return '<div class="surat-baris">' +
    '<input class="input" list="surat-pemain" data-k="n" maxlength="80" placeholder="Nama siswa" value="' + esc(x.n || '') + '" aria-label="Nama siswa">' +
    '<input class="input" data-k="s" maxlength="60" placeholder="Sekolah" value="' + esc(x.s || '') + '" aria-label="Sekolah">' +
    '<input class="input" data-k="k" maxlength="15" placeholder="Kelas" value="' + esc(x.k || '') + '" aria-label="Kelas">' +
    '<button class="tombol-ikon-kecil bahaya" type="button" data-hapus-siswa aria-label="Hapus baris">' + ikon('i-hapus') + '</button></div>';
}
function syncSiswaSurat() {
  const d = $$('#surat-siswa .surat-baris').map(function (b) {
    return { n: $('[data-k="n"]', b).value.trim(), s: $('[data-k="s"]', b).value.trim(), k: $('[data-k="k"]', b).value.trim() };
  }).filter(function (x) { return x.n || x.s || x.k; });
  $('#surat-daftar-json').value = JSON.stringify(d);
  $('#btn-surat-tambah-siswa').disabled = $$('#surat-siswa .surat-baris').length >= MAKS_SISWA_SURAT;
}
function siapkanFormSurat(baris) {
  const form = $('#form-surat');
  let daftar = [];
  try { daftar = JSON.parse(form.DaftarSiswa.value || '[]'); } catch (e) { daftar = []; }
  if (!baris) {
    const akhir = (S.data.SuratIzin || [])[0] || {};
    form.Nomor.value = nomorSuratBerikut();
    form.Tanggal.value = hariIniIso();
    form.Perihal.value = 'Permohonan Izin Belajar';
    form.Lampiran.value = '-';
    form.TujuanAlamat.value = 'Kota Ternate';
    form.Penandatangan.value = akhir.Penandatangan || '';
    form.Jabatan.value = akhir.Jabatan || 'Sekretaris';
    form.PakaiTandaTangan.value = 'Ya';
  }
  $('#surat-siswa').innerHTML = (daftar.length ? daftar : [{}]).map(barisSiswaHtml).join('');
  $('#surat-pemain').innerHTML = (S.data.Pemain || []).filter(function (p) { return p.Status === 'Aktif' && !isOfficial(p); })
    .map(function (p) { return '<option value="' + esc(String(p.NamaLengkap || '').toUpperCase()) + '">'; }).join('');
  syncSiswaSurat();
}

// ---------- PDF surat ----------
function muatGambar(src) {
  return new Promise(function (ok) {
    if (!src) { ok(null); return; }
    const img = new Image();
    if (!/^data:/.test(src)) img.crossOrigin = 'anonymous';
    img.onload = function () { ok(img); };
    img.onerror = function () { ok(null); };
    img.src = src;
  });
}
async function gambarLogoSurat() {
  const img = await muatGambar(LOGO_SURAT);
  if (!img) return null;
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.92);
  } catch (e) { return null; }
}

// ---------- Tanda tangan digital ----------
function muatTandaTangan(paksa) {
  if (S.ttd !== undefined && !paksa) return Promise.resolve(S.ttd);
  return panggil('tandaTanganSurat').then(function (t) { aturTandaTangan(t); return S.ttd; });
}
function aturTandaTangan(t) {
  S.ttd = t && t.ada ? 'data:image/png;base64,' + t.base64 : '';
  S.ttdUkuran = null;
  if (S.ttd) muatGambar(S.ttd).then(function (img) { if (img) S.ttdUkuran = { w: img.naturalWidth, h: img.naturalHeight }; });
  const box = $('#ttd-pratinjau');
  if (!box) return;
  box.innerHTML = S.ttd ? '<img src="' + S.ttd + '" alt="Tanda tangan">' : '<span>Belum ada tanda tangan</span>';
  box.classList.toggle('ada', !!S.ttd);
  $('#btn-ttd-hapus').hidden = !S.ttd;
  $('#ttd-label').textContent = S.ttd ? 'Ganti PNG' : 'Unggah PNG';
}
async function unggahTandaTangan(inp) {
  const file = inp.files && inp.files[0];
  inp.value = '';
  if (!file) return;
  if (file.type !== 'image/png') { toast('Tanda tangan harus berformat PNG.', 'gagal'); return; }
  if (file.size > 1024 * 1024) { toast('Ukuran tanda tangan maksimal 1 MB.', 'gagal'); return; }
  const lbl = $('#btn-ttd-pilih');
  tombolMemuat(lbl, true);
  try {
    aturTandaTangan(await panggil('simpanTandaTangan', await bacaFile(file)));
    toast('Tanda tangan digital tersimpan.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(lbl, false); }
}
async function hapusTandaTanganSurat() {
  if (!await konfirmasi('Hapus tanda tangan digital? Surat berikutnya akan dicetak tanpa tanda tangan.')) return;
  try { aturTandaTangan(await panggil('hapusTandaTangan')); toast('Tanda tangan dihapus.', 'sukses'); } catch (err) { gagal(err); }
}

function paragrafSurat(pdf, teks, x, y, w, o) {
  o = o || {};
  pdf.setFont('helvetica', o.tebal ? 'bold' : 'normal');
  pdf.setFontSize(o.ukuran || 10.5);
  pdf.setTextColor.apply(pdf, o.warna || [31, 27, 36]);
  const baris = pdf.splitTextToSize(String(teks || ''), w);
  const lh = (o.ukuran || 10.5) * 0.3528 * 1.55;
  baris.forEach(function (b, i) { pdf.text(b, x, y + i * lh, { align: o.kanan ? 'right' : 'left' }); });
  return y + baris.length * lh;
}

function gambarSurat(pdf, r, logo) {
  const P = S.publik && S.publik.pengaturan ? S.publik.pengaturan : {};
  const X = 20, L = 170, PINK = [219, 90, 162], ABU = [110, 102, 120], TEKS = [31, 27, 36];
  // Pita warna atas (khas dokumen digital)
  isiPdf(pdf, [240, 140, 198]); pdf.rect(0, 0, 105, 2.2, 'F');
  isiPdf(pdf, PINK); pdf.rect(105, 0, 105, 2.2, 'F');

  // Kop surat
  if (logo) pdf.addImage(logo, 'PNG', X, 11, 25, 25);
  const kx = logo ? X + 31 : X;
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15); pdf.setTextColor.apply(pdf, TEKS);
  pdf.text('AKADEMI SARANA TALENTA INDONESIA', kx, 17.5);
  pdf.setTextColor.apply(pdf, PINK);
  pdf.text('MALUKU UTARA', kx, 23.5);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.6); pdf.setTextColor.apply(pdf, ABU);
  const alamat = String(P.AlamatMarkas || 'Kelurahan Marikurubu, Ternate Tengah\nKota Ternate, Maluku Utara').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).join(', ');
  const barisAlamat = pdf.splitTextToSize(alamat, L - (kx - X)).slice(0, 2);
  barisAlamat.forEach(function (b, i) { pdf.text(b, kx, 28.4 + i * 3.9); });
  const kontak = [P.Telepon ? 'HP: ' + P.Telepon : '', P.Email ? 'Email: ' + P.Email : ''].filter(Boolean).join('   ·   ');
  if (kontak) pdf.text(kontak, kx, 28.4 + barisAlamat.length * 3.9 + 0.4);
  garisPdf(pdf, PINK, 0.8); pdf.line(X, 40, X + L, 40);
  garisPdf(pdf, [228, 221, 232], 0.25); pdf.line(X, 41.4, X + L, 41.4);

  // Tanggal, nomor, lampiran, perihal
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.5); pdf.setTextColor.apply(pdf, TEKS);
  pdf.text('Ternate, ' + tglSurat(r.Tanggal), X + L, 50, { align: 'right' });
  const meta = [['Nomor', r.Nomor], ['Lampiran', r.Lampiran || '-'], ['Perihal', r.Perihal]];
  meta.forEach(function (m, i) {
    const y = 57 + i * 6;
    pdf.setFont('helvetica', 'normal'); pdf.setTextColor.apply(pdf, ABU); pdf.text(m[0], X, y);
    pdf.text(':', X + 22, y);
    pdf.setTextColor.apply(pdf, TEKS); pdf.setFont('helvetica', i === 2 ? 'bold' : 'normal');
    pdf.text(String(m[1] || ''), X + 25, y);
    if (i === 2) { garisPdf(pdf, TEKS, 0.3); pdf.line(X + 25, y + 1, X + 25 + pdf.getTextWidth(String(m[1] || '')), y + 1); }
  });

  // Tujuan
  let y = 80;
  y = paragrafSurat(pdf, 'Kepada Yth.', X, y, L);
  y = paragrafSurat(pdf, r.Tujuan, X, y, 110, { tebal: true });
  if (r.TujuanAlamat) y = paragrafSurat(pdf, r.TujuanAlamat, X, y, 110);
  y = paragrafSurat(pdf, 'di Tempat', X, y, L);

  // Isi
  y += 5;
  y = paragrafSurat(pdf, 'Salam Olahraga,', X, y, L, { tebal: true });
  y += 1.5;
  y = paragrafSurat(pdf, 'Teriring salam serta doa semoga kita senantiasa berada dalam lindungan Tuhan Yang Maha Kuasa dalam menjalankan aktivitas sehari-hari. Aamiin.', X, y, L);
  y += 1.5;
  y = paragrafSurat(pdf, 'Sehubungan dengan keikutsertaan Akademi Sarana Talenta Indonesia Maluku Utara (ASTI-MALUT) dalam kegiatan berikut:', X, y, L);

  // Kotak kegiatan
  const info = [['Kegiatan', r.NamaKegiatan], ['Tanggal', r.TanggalKegiatan], ['Tempat', r.TempatKegiatan]].filter(function (x) { return x[1]; });
  const hKotak = 5 + info.length * 6;
  y += 2;
  isiPdf(pdf, [252, 243, 249]); pdf.roundedRect(X, y, L, hKotak, 2.5, 2.5, 'F');
  isiPdf(pdf, PINK); pdf.rect(X, y + 2, 1.2, hKotak - 4, 'F');
  info.forEach(function (it, i) {
    const yy = y + 6.5 + i * 6;
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor.apply(pdf, ABU); pdf.text(it[0], X + 6, yy);
    pdf.text(':', X + 26, yy);
    pdf.setFont('helvetica', 'bold'); pdf.setTextColor.apply(pdf, i === 0 ? PINK : TEKS);
    pdf.text(pdf.splitTextToSize(String(it[1]), L - 36)[0], X + 29, yy);
  });
  y += hKotak + 6;
  y = paragrafSurat(pdf, 'Untuk itu, kami memohon kesediaan Bapak/Ibu untuk memberikan izin belajar kepada siswa berikut:', X, y, L);

  // Tabel siswa
  y += 2;
  const kol = [12, 78, 58, 22], kx2 = [X]; kol.forEach(function (w, i) { if (i) kx2.push(kx2[i - 1] + kol[i - 1]); });
  const siswa = siswaSurat(r), HK = 8, HB = 7.5, tinggi = HK + siswa.length * HB;
  isiPdf(pdf, [252, 231, 243]); pdf.roundedRect(X, y, L, HK + 3, 2.5, 2.5, 'F');
  siswa.forEach(function (s, i) { isiPdf(pdf, i % 2 ? [250, 248, 252] : [255, 255, 255]); pdf.rect(X, y + HK + i * HB, L, HB, 'F'); });
  ['NO', 'NAMA', 'SEKOLAH', 'KELAS'].forEach(function (h, i) {
    teksSel(pdf, h, kx2[i], y, kol[i], HK, { tebal: true, ukuran: 8.6, tengah: i !== 1 && i !== 2, warna: [176, 60, 128], pad: 3 });
  });
  siswa.forEach(function (s, i) {
    const yy = y + HK + i * HB;
    teksSel(pdf, String(i + 1), kx2[0], yy, kol[0], HB, { tengah: true, ukuran: 9.6 });
    teksSel(pdf, String(s.n || '').toUpperCase(), kx2[1], yy, kol[1], HB, { tebal: true, ukuran: 9.6, pad: 3, maks: 1 });
    teksSel(pdf, s.s, kx2[2], yy, kol[2], HB, { ukuran: 9.6, pad: 3, maks: 1 });
    teksSel(pdf, s.k, kx2[3], yy, kol[3], HB, { tengah: true, ukuran: 9.6 });
  });
  garisPdf(pdf, [228, 221, 232], 0.2);
  for (let i = 1; i < kx2.length; i++) pdf.line(kx2[i], y, kx2[i], y + tinggi);
  for (let i = 0; i < siswa.length; i++) pdf.line(X, y + HK + i * HB, X + L, y + HK + i * HB);
  garisPdf(pdf, [207, 198, 214], 0.3); pdf.roundedRect(X, y, L, tinggi, 2.5, 2.5, 'S');
  y += tinggi + 8;

  y = paragrafSurat(pdf, 'Demikian surat permohonan izin belajar ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.', X, y, L);

  // Tanda tangan
  if (y > 225) { pdf.addPage('a4', 'portrait'); y = 25; }
  const tx = X + 100;
  y += 9;
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.5); pdf.setTextColor.apply(pdf, TEKS);
  pdf.text('Hormat kami,', tx, y);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Akademi Sarana Talenta Indonesia', tx, y + 5.5);
  pdf.text('Maluku Utara', tx, y + 11);
  const ny = y + 36;
  if (r.Penandatangan) {
    pdf.text(String(r.Penandatangan).toUpperCase(), tx, ny);
    garisPdf(pdf, TEKS, 0.3); pdf.line(tx, ny + 1.2, tx + pdf.getTextWidth(String(r.Penandatangan).toUpperCase()), ny + 1.2);
  } else {
    garisPdf(pdf, [170, 162, 180], 0.3); pdf.line(tx, ny + 1.2, tx + 55, ny + 1.2);
  }
  pdf.setFont('helvetica', 'normal'); pdf.setTextColor.apply(pdf, ABU);
  pdf.text(String(r.Jabatan || ''), tx, ny + 6);
  // Tanda tangan / cap digital: dibuat besar dan sedikit ke kiri, menimpa blok "Hormat kami" sampai nama
  // (seperti cap & tanda tangan basah). Digambar terakhir agar tampil di atas teks.
  if (S.ttd && r.PakaiTandaTangan !== 'Tidak') {
    const uk = S.ttdUkuran || { w: 3, h: 2 };
    const sk = Math.min(82 / uk.w, 46 / uk.h);
    const w = uk.w * sk, h = uk.h * sk;
    pdf.addImage(S.ttd, 'PNG', tx - 24, ny + 6 - h, w, h);
  }

  // Catatan kaki di setiap halaman
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    garisPdf(pdf, [228, 221, 232], 0.25); pdf.line(X, 282, X + L, 282);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(138, 128, 148);
    const situs = situsBuku();
    pdf.text('Surat digital ASTI-MALUT - ID ' + r.ID + (situs ? ' - ' + situs : '') + ' - dibuat ' + waktuCetakBuku(), X, 286);
    pdf.text('Halaman ' + i + ' dari ' + total, X + L, 286, { align: 'right' });
  }
}

function tampilkanPdf(blob, nama) {
  if (S.urlViewer) URL.revokeObjectURL(S.urlViewer);
  S.urlViewer = URL.createObjectURL(blob);
  $('#viewer-judul').textContent = nama;
  const unduh = $('#viewer-unduh');
  unduh.href = S.urlViewer;
  unduh.setAttribute('download', nama);
  $('#viewer-isi').innerHTML = '<iframe class="viewer-frame" src="' + esc(S.urlViewer) + '" title="' + esc(nama) + '"></iframe>';
  bukaModal('modal-viewer');
}

async function pdfSurat(id, btn) {
  const r = (S.data.SuratIzin || []).find(function (x) { return x.ID === id; });
  if (!r) return;
  tombolMemuat(btn, true);
  try {
    await muatSkrip(SKRIP_JSPDF);
    if (!S.publik) await muatDataPublik();
    await muatTandaTangan(false);
    if (S.ttd && !S.ttdUkuran) { const im = await muatGambar(S.ttd); if (im) S.ttdUkuran = { w: im.naturalWidth, h: im.naturalHeight }; }
    const logo = await gambarLogoSurat();
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    pdf.setProperties({ title: 'Surat ' + r.Perihal + ' - ' + r.Nomor, creator: 'ASTI-MALUT' });
    gambarSurat(pdf, r, logo);
    tampilkanPdf(pdf.output('blob'), 'Surat-Izin-' + String(r.Nomor).replace(/[^\w-]+/g, '-') + '.pdf');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

function pasangSurat() {
  $('#surat-siswa').addEventListener('input', syncSiswaSurat);
  $('#surat-siswa').addEventListener('click', function (e) {
    const h = e.target.closest('[data-hapus-siswa]');
    if (!h) return;
    const baris = $$('#surat-siswa .surat-baris');
    if (baris.length > 1) h.closest('.surat-baris').remove();
    else $$('input', baris[0]).forEach(function (i) { i.value = ''; });
    syncSiswaSurat();
  });
  $('#btn-surat-tambah-siswa').addEventListener('click', function () {
    if ($$('#surat-siswa .surat-baris').length >= MAKS_SISWA_SURAT) return;
    $('#surat-siswa').insertAdjacentHTML('beforeend', barisSiswaHtml({}));
    syncSiswaSurat();
    const akhir = $$('#surat-siswa .surat-baris').pop();
    if (akhir) $('[data-k="n"]', akhir).focus();
  });
  $('#ttd-file').addEventListener('change', function () { unggahTandaTangan(this); });
  $('#btn-ttd-hapus').addEventListener('click', hapusTandaTanganSurat);
  $('#tabel-m13').addEventListener('click', function (e) {
    const b = e.target.closest('[data-surat-pdf]');
    if (b) pdfSurat(b.dataset.suratPdf, b);
  });
}
// ===== AKHIR BLOK: M13_SURAT_IZIN =====

// ===== BLOK: M14_BAZAR =====
// Kupon Bazar: foto kupon (kamera HP / galeri) -> dibaca AI di server -> diperiksa -> disimpan -> rekap otomatis.
const MAKS_FOTO_KUPON = 1800;

function rupiah(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
function pesananKupon(k) { try { const d = JSON.parse(k.Pesanan || '[]'); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
function menuBazar() { return (S.data.BazarMenu || []).slice().sort(function (a, b) { return nilaiUrutan(a) - nilaiUrutan(b); }); }
function menuBazarAktif() { return menuBazar().filter(function (m) { return m.Aktif === 'Ya'; }); }
function acaraBazar() { return S.bzAcara || (S.bzStatus && S.bzStatus.acara) || ''; }
function kuponAcara() {
  const a = acaraBazar();
  return (S.data.BazarKupon || []).filter(function (k) { return !a || k.Acara === a; })
    .sort(function (x, y) { return String(y.Dibuat).localeCompare(String(x.Dibuat)); });
}
function teksPesanan(k) {
  return pesananKupon(k).map(function (p) { return (p.q > 1 ? p.q + '× ' : '') + hurufAwal(p.n); }).join(', ');
}

// Rekap per menu: semua menu (aktif atau pernah terjual) + total.
function hitungRekapBazar(daftar) {
  const peta = {}, urut = [];
  menuBazar().forEach(function (m) {
    if (m.Aktif !== 'Ya') return;
    peta[m.ID] = { id: m.ID, n: m.NamaMenu, h: Number(m.Harga) || 0, q: 0, sub: 0 };
    urut.push(m.ID);
  });
  let porsi = 0, total = 0;
  daftar.forEach(function (k) {
    pesananKupon(k).forEach(function (p) {
      if (!peta[p.id]) { peta[p.id] = { id: p.id, n: p.n, h: p.h, q: 0, sub: 0 }; urut.push(p.id); }
      peta[p.id].q += Number(p.q) || 0;
      peta[p.id].sub += (Number(p.h) || 0) * (Number(p.q) || 0);
    });
    porsi += pesananKupon(k).reduce(function (s, p) { return s + (Number(p.q) || 0); }, 0);
    total += Number(k.Total) || 0;
  });
  const baris = urut.map(function (id) { return peta[id]; });
  return { baris: baris, porsi: porsi, total: total };
}

function renderM14() {
  const st = S.bzStatus || {};
  if (!S.bzAcara) S.bzAcara = st.acara || '';
  // Pilihan acara: acara aktif + acara lama yang punya transaksi.
  const acara = [st.acara].concat((S.data.BazarKupon || []).map(function (k) { return k.Acara; }))
    .filter(function (a, i, arr) { return a && arr.indexOf(a) === i; });
  $('#bz-filter-acara').innerHTML = acara.map(function (a) {
    return '<option value="' + esc(a) + '"' + (a === S.bzAcara ? ' selected' : '') + '>' + esc(a) + (a === st.acara ? ' (aktif)' : '') + '</option>';
  }).join('');
  $('#bz-filter-acara').hidden = acara.length < 2;
  $('#bz-acara-sub').innerHTML = 'Acara aktif: <b>' + esc(st.acara || '-') + '</b>';
  $('#bz-status-ai').innerHTML = st.aiAktif
    ? '<span class="bz-titik ok"></span> AI aktif: nama, nomor, dan menu terbaca otomatis.'
    : '<span class="bz-titik"></span> AI belum aktif: hanya nomor kupon yang dibaca otomatis. ' + (S.pengguna && S.pengguna.Role === 'Admin' ? '<button class="bz-tautan" type="button" data-bz-atur>Pasang kunci API Gemini (gratis)</button>' : 'Hubungi Admin untuk mengaktifkan.');
  $('#bz-status-ai').innerHTML += '<br><span class="bz-titik' + (st.publik === false ? '' : ' ok') + '"></span> Halaman publik kupon: ' + (st.publik === false ? 'ditutup' : 'aktif' + (st.pin ? ' (PIN kasir: <b>' + esc(st.pin) + '</b>)' : (S.pengguna && S.pengguna.Role === 'Admin' ? ' tanpa PIN' : '')));

  // Link halaman kasir (folder /bazar/ di website yang sama, tidak ditautkan di menu publik).
  const url = urlHalamanKasir();
  $('#bz-link').hidden = !url;
  if (url) { $('#bz-url').textContent = url; $('#btn-bz-buka').href = url; }

  const daftar = kuponAcara();
  const r = hitungRekapBazar(daftar);
  $('#bz-n-kupon').textContent = daftar.length;
  $('#bz-n-porsi').textContent = r.porsi;
  $('#bz-n-total').textContent = rupiah(r.total);
  const laris = r.baris.slice().sort(function (a, b) { return b.q - a.q; })[0];
  $('#bz-n-laris').textContent = laris && laris.q ? hurufAwal(laris.n) : '–';

  $('#tabel-bz-rekap').innerHTML = r.baris.length ? r.baris.map(function (b) {
    return '<tr>' + sel('Menu', '<strong>' + esc(b.n) + '</strong>') + sel('Harga', rupiah(b.h), 'kolom-kanan') +
      sel('Terjual', '<span class="bz-jumlah' + (b.q ? ' ada' : '') + '">' + b.q + '</span>', 'kolom-tengah') + sel('Subtotal', '<strong>' + rupiah(b.sub) + '</strong>', 'kolom-kanan') + '</tr>';
  }).join('') : tdKosong(4, 'Belum ada menu');
  $('#bz-rekap-total').innerHTML = '<tr class="bz-baris-total"><td>TOTAL</td><td></td><td class="kolom-tengah">' + r.porsi + '</td><td class="kolom-kanan">' + rupiah(r.total) + '</td></tr>';

  const admin = S.pengguna && S.pengguna.Role === 'Admin';
  const menu = menuBazar();
  $('#tabel-bz-menu').innerHTML = menu.length ? menu.map(function (m, i) {
    return '<tr>' + sel('No', String(m.Urutan || i + 1), 'kolom-tengah') + sel('Menu', '<strong>' + esc(m.NamaMenu) + '</strong>') +
      sel('Harga', rupiah(m.Harga), 'kolom-kanan') + sel('Aktif', badgeYa(m.Aktif)) +
      sel('', tombolAksi('BazarMenu', m.ID), 'kolom-aksi admin-saja') + '</tr>';
  }).join('') : tdKosong(5, 'Belum ada menu');

  const q = String(S.bzCari || '').toLowerCase();
  const tampil = daftar.filter(function (k) { return !q || (k.NamaPembeli + ' ' + k.NomorKupon).toLowerCase().indexOf(q) !== -1; });
  $('#bz-n-transaksi').textContent = daftar.length;
  $('#tabel-bz-kupon').innerHTML = tampil.length ? tampil.map(function (k) {
    return '<tr>' + sel('No. Kupon', '<strong class="bz-no">' + esc(k.NomorKupon) + '</strong>') +
      sel('Nama Pembeli', k.NamaPembeli ? esc(k.NamaPembeli) : '<span class="teks-redup">Tanpa nama</span>') +
      sel('Pesanan', esc(teksPesanan(k))) + sel('Total', '<strong>' + rupiah(k.Total) + '</strong>', 'kolom-kanan') +
      sel('Dicatat', '<span class="bz-dicatat">' + esc(String(k.Dibuat || '').slice(11, 16)) + ' · ' + esc(k.DicatatOleh || '-') +
        (k.Sumber === 'ai' ? ' <span class="badge-status badge-info">AI</span>' : '') + '</span>') +
      sel('', tombolAksi('BazarKupon', k.ID, { tanpaUbah: true, tanpaHapus: !admin, ekstra: [{ aksi: 'ubahkupon', ikon: 'i-ubah', judul: 'Ubah' }] }), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, daftar.length ? 'Tidak ada transaksi yang cocok' : 'Belum ada kupon. Klik "Foto Kupon" untuk mulai mencatat.');
}

// ---------- Foto kupon ----------
// Perkecil foto (maks. 1800 px, JPEG) agar cepat dikirim; orientasi kamera ikut diterapkan browser.
function siapkanFotoKupon(file) {
  return new Promise(function (ok, tolak) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      const s = Math.min(1, MAKS_FOTO_KUPON / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const data = c.toDataURL('image/jpeg', 0.86);
      ok({ mime: 'image/jpeg', base64: data.split(',')[1], url: data });
    };
    img.onerror = function () { URL.revokeObjectURL(url); tolak(new Error('Foto tidak dapat dibuka. Gunakan foto JPG/PNG.')); };
    img.src = url;
  });
}

function bacaItemKupon(item) {
  if (!item.janji) {
    item.janji = siapkanFotoKupon(item.file).then(function (foto) {
      item.foto = foto;
      return panggil('bacaKupon', { mime: foto.mime, base64: foto.base64 });
    });
    item.janji.catch(function () { /* ditangani saat ditampilkan */ });
  }
  return item.janji;
}

function mulaiAntreKupon(files) {
  const list = Array.from(files || []).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name); }).slice(0, 40);
  if (!list.length) return;
  if (!menuBazarAktif().length) { toast('Belum ada menu bazar yang aktif.', 'gagal'); return; }
  S.bzAntre = { daftar: list.map(function (f) { return { file: f }; }), i: 0, tersimpan: 0 };
  tampilAntreKupon();
}

async function tampilAntreKupon() {
  const a = S.bzAntre;
  if (!a) return;
  const item = a.daftar[a.i];
  if (!item) {
    const n = a.tersimpan;
    S.bzAntre = null;
    tutupModal('modal-kupon');
    if (n) toast(n + ' kupon tersimpan ke rekap.', 'sukses');
    return;
  }
  const total = a.daftar.length;
  siapkanModalKupon(null, total > 1 ? 'Kupon ' + (a.i + 1) + ' dari ' + total : '');
  $('#btn-kupon-lewati').hidden = total < 2;
  $('#kupon-foto').innerHTML = '<div class="bz-memindai"><span class="bz-garis-pindai"></span><p>Menyiapkan foto...</p></div>';
  $('#kupon-info').className = 'bz-info memuat';
  $('#kupon-info').innerHTML = '<span class="bz-putar"></span> Membaca nama, nomor, dan menu...';
  aturKunciFormKupon(true);
  bukaModal('modal-kupon');
  let hasil;
  try {
    const janji = bacaItemKupon(item);
    siapkanFotoKupon(item.file).then(function (f) { if (S.bzAntre === a && a.daftar[a.i] === item && !item.selesai) tampilFotoKupon(f.url, true); }).catch(function () {});
    hasil = await janji;
  } catch (e) {
    hasil = { nomor: '', nama: '', pesanan: [], sumber: 'manual', yakin: 'rendah', catatan: 'Gagal membaca kupon: ' + e.message };
  }
  if (S.bzAntre !== a || a.daftar[a.i] !== item) return;
  item.selesai = true;
  // Siapkan kupon berikutnya di belakang layar agar antrean terasa cepat.
  if (a.daftar[a.i + 1]) bacaItemKupon(a.daftar[a.i + 1]);
  if (item.foto) tampilFotoKupon(item.foto.url, false);
  isiFormKupon({ NomorKupon: hasil.nomor, NamaPembeli: hasil.nama, Sumber: hasil.sumber, pesanan: hasil.pesanan }, hasil);
}

function tampilFotoKupon(url, memindai) {
  $('#kupon-foto').classList.remove('zoom');
  $('#kupon-foto').innerHTML = url
    ? '<div class="bz-foto-wadah' + (memindai ? ' memindai' : '') + '"><img src="' + url + '" alt="Foto kupon"><span class="bz-garis-pindai"></span></div>' +
      (memindai ? '' : '<button class="bz-foto-zoom" type="button" data-bz-zoom>' + ikon('i-cari') + ' Perbesar</button>')
    : '<div class="bz-foto-kosong">' + ikon('i-kupon', 'ikon') + '<span>Tanpa foto</span></div>';
}

function aturKunciFormKupon(kunci) {
  $$('#form-kupon input, #form-kupon button[type="submit"]').forEach(function (el) { el.disabled = kunci; });
  $('#form-kupon').classList.toggle('terkunci', kunci);
}

function siapkanModalKupon(baris, antre) {
  const f = $('#form-kupon');
  f.reset();
  $('#kupon-judul').textContent = baris ? 'Ubah Kupon' : 'Periksa Kupon';
  $('#kupon-antre').textContent = antre || '';
  $('#kupon-antre').hidden = !antre;
  $('#kupon-dobel').hidden = true;
  $('#btn-kupon-lewati').hidden = true;
}

// Isi form konfirmasi dari hasil baca (atau data lama saat diubah).
function isiFormKupon(d, hasil) {
  const f = $('#form-kupon');
  f.ID.value = d.ID || '';
  f.Sumber.value = d.Sumber || 'manual';
  f.NomorKupon.value = d.NomorKupon || '';
  f.NamaPembeli.value = d.NamaPembeli || '';
  const dipilih = {};
  (d.pesanan || []).forEach(function (p) { dipilih[p.id] = p.q || 1; });
  const menu = menuBazarAktif().slice();
  Object.keys(dipilih).forEach(function (id) {
    if (!menu.some(function (m) { return m.ID === id; })) {
      const lama = menuBazar().find(function (m) { return m.ID === id; }) || (d.lama || []).find(function (p) { return p.id === id; });
      if (lama) menu.push({ ID: id, NamaMenu: lama.NamaMenu || lama.n, Harga: lama.Harga !== undefined ? lama.Harga : lama.h });
    }
  });
  $('#kupon-menu').innerHTML = menu.map(function (m, i) {
    const q = dipilih[m.ID] || 0;
    return '<div class="bz-item' + (q ? ' aktif' : '') + '" data-bz-item="' + esc(m.ID) + '" data-harga="' + (Number(m.Harga) || 0) + '">' +
      '<label class="bz-item-cek"><span class="buku-cek"><input type="checkbox" data-bz-cek' + (q ? ' checked' : '') + '><span></span></span>' +
      '<span class="bz-item-no">' + (i + 1) + '</span><span class="bz-item-nama"><b>' + esc(m.NamaMenu) + '</b><small>' + rupiah(m.Harga) + '</small></span></label>' +
      '<div class="bz-qty"><button type="button" data-qty="-1" aria-label="Kurangi">−</button><input type="number" min="1" max="99" value="' + (q || 1) + '" data-bz-qty aria-label="Jumlah ' + esc(m.NamaMenu) + '"' + (q ? '' : ' disabled') + '><button type="button" data-qty="1" aria-label="Tambah">+</button></div></div>';
  }).join('');
  const info = $('#kupon-info');
  if (!hasil) { info.className = 'bz-info'; info.innerHTML = ikon('i-info') + ' Ubah data bila ada yang salah, lalu Simpan.'; }
  else if (hasil.sumber === 'ai' && hasil.yakin === 'tinggi' && !hasil.catatan) {
    info.className = 'bz-info ok'; info.innerHTML = ikon('i-cek') + ' Terbaca otomatis oleh AI. Periksa sekali lagi, lalu Simpan.';
  } else {
    info.className = 'bz-info waspada';
    info.innerHTML = ikon('i-info') + ' ' + esc(hasil.catatan || (hasil.sumber === 'ai' ? 'Sebagian tulisan kurang jelas. Periksa nama, nomor, dan menu.' : 'Lengkapi data kupon secara manual.'));
  }
  aturKunciFormKupon(false);
  hitungTotalKupon();
  cekDobelKupon(hasil && hasil.duplikat);
  const kosong = !f.NomorKupon.value ? f.NomorKupon : (!f.NamaPembeli.value ? f.NamaPembeli : null);
  if (kosong && window.matchMedia('(min-width: 700px)').matches) kosong.focus();
}

function pesananForm() {
  return $$('#kupon-menu .bz-item').filter(function (el) { return $('[data-bz-cek]', el).checked; }).map(function (el) {
    return { id: el.dataset.bzItem, q: Math.max(1, Math.min(99, parseInt($('[data-bz-qty]', el).value, 10) || 1)), h: Number(el.dataset.harga) || 0 };
  });
}
function hitungTotalKupon() {
  const p = pesananForm();
  $('#kupon-total').textContent = rupiah(p.reduce(function (s, x) { return s + x.h * x.q; }, 0));
  $$('#kupon-menu .bz-item').forEach(function (el) {
    const on = $('[data-bz-cek]', el).checked;
    el.classList.toggle('aktif', on);
    $('[data-bz-qty]', el).disabled = !on;
  });
}
function cekDobelKupon(dariServer) {
  const f = $('#form-kupon');
  const nomor = f.NomorKupon.value.replace(/\s+/g, '');
  const acara = f.ID.value ? ((S.data.BazarKupon || []).find(function (k) { return k.ID === f.ID.value; }) || {}).Acara : (S.bzStatus && S.bzStatus.acara);
  let dobel = nomor ? (S.data.BazarKupon || []).find(function (k) { return k.NomorKupon === nomor && k.Acara === acara && k.ID !== f.ID.value; }) : null;
  if (!dobel && dariServer && dariServer.ID !== f.ID.value && !f.ID.value) dobel = dariServer;
  const el = $('#kupon-dobel');
  el.hidden = !dobel;
  if (dobel) {
    el.innerHTML = ikon('i-info') + ' <span>Nomor <b>' + esc(nomor) + '</b> sudah tercatat atas nama <b>' + esc(dobel.NamaPembeli || 'tanpa nama') + '</b>. Kupon yang sama tidak bisa dicatat dua kali.</span>' +
      '<button class="tombol-garis tombol-kecil" type="button" data-bz-lama="' + esc(dobel.ID) + '">Buka data lama</button>';
  }
  return !!dobel;
}

function bukaKuponManual() {
  if (!menuBazarAktif().length) { toast('Belum ada menu bazar yang aktif.', 'gagal'); return; }
  S.bzAntre = null;
  siapkanModalKupon(null, '');
  tampilFotoKupon('', false);
  isiFormKupon({ Sumber: 'manual', pesanan: [] }, null);
  bukaModal('modal-kupon');
  $('#form-kupon').NomorKupon.focus();
}
function bukaKuponUbah(id) {
  const k = (S.data.BazarKupon || []).find(function (x) { return x.ID === id; });
  if (!k) return;
  S.bzAntre = null;
  siapkanModalKupon(k, '');
  tampilFotoKupon('', false);
  const lama = pesananKupon(k);
  isiFormKupon({ ID: k.ID, Sumber: k.Sumber, NomorKupon: k.NomorKupon, NamaPembeli: k.NamaPembeli, pesanan: lama, lama: lama }, null);
  bukaModal('modal-kupon');
}

async function simpanKuponForm(e) {
  e.preventDefault();
  const f = $('#form-kupon');
  const nomor = f.NomorKupon.value.replace(/\s+/g, '');
  f.NomorKupon.classList.toggle('salah', !nomor);
  if (!nomor) { toast('Nomor kupon wajib diisi.', 'gagal'); f.NomorKupon.focus(); return; }
  const pesanan = pesananForm();
  if (!pesanan.length) { toast('Pilih minimal satu menu.', 'gagal'); return; }
  if (cekDobelKupon(null)) { toast('Nomor kupon sudah tercatat.', 'gagal'); return; }
  const btn = $('#btn-kupon-simpan');
  tombolMemuat(btn, true);
  try {
    const hasil = await panggil('simpanKupon', {
      ID: f.ID.value, NomorKupon: nomor, NamaPembeli: f.NamaPembeli.value.trim(), Sumber: f.Sumber.value,
      Pesanan: JSON.stringify(pesanan.map(function (p) { return { id: p.id, q: p.q }; }))
    });
    upsert('BazarKupon', hasil);
    if (hasil.Acara) S.bzAcara = hasil.Acara;
    renderM14();
    toast('Kupon ' + hasil.NomorKupon + ' tersimpan · ' + rupiah(hasil.Total), 'sukses');
    const a = S.bzAntre;
    if (a) { a.tersimpan++; a.i++; tombolMemuat(btn, false); tampilAntreKupon(); return; }
    tutupModal('modal-kupon');
  } catch (err) { gagal(err); }
  tombolMemuat(btn, false);
}

// ---------- Pengaturan & Excel ----------
function bukaPengaturanBazar() {
  const st = S.bzStatus || {};
  const f = $('#form-bazar');
  f.reset();
  f.acara.value = st.acara || '';
  f.model.value = st.model && st.model !== 'gemini-flash-latest' ? st.model : '';
  f.publik.value = st.publik === false ? 'Tidak' : 'Ya';
  f.pin.value = st.pin || '';
  $('#bz-kunci-status').innerHTML = st.aiAktif ? '<span class="bz-titik ok"></span> Kunci API sudah terpasang. Kosongkan kolom bila tidak ingin mengganti.' : '<span class="bz-titik"></span> Kunci API belum terpasang.';
  f.kunci.placeholder = st.aiAktif ? '•••••••• (sudah terpasang)' : 'Tempel kunci API di sini';
  bukaModal('modal-bazar');
}
async function simpanPengaturanBazar(e) {
  e.preventDefault();
  const f = $('#form-bazar');
  if (!f.acara.value.trim()) { f.acara.classList.add('salah'); toast('Nama acara wajib diisi.', 'gagal'); return; }
  const btn = $('button[type="submit"]', f);
  tombolMemuat(btn, true);
  try {
    S.bzStatus = await panggil('aturBazar', { acara: f.acara.value.trim(), kunci: f.kunci.value.trim(), model: f.model.value.trim(), hapusKunci: f.hapusKunci.checked, publik: f.publik.value, pin: f.pin.value.trim() });
    S.bzAcara = S.bzStatus.acara;
    tutupModal('modal-bazar');
    renderM14();
    toast('Pengaturan bazar tersimpan.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

// Laporan PDF penjualan kupon (vektor jsPDF, A4 tegak): ringkasan, rekap per menu, daftar transaksi, tanda tangan.
async function unduhPdfBazar(btn) {
  tombolMemuat(btn, true);
  try {
    await muatSkrip(SKRIP_JSPDF);
    const logo = await gambarLogoSurat();
    const acara = acaraBazar() || 'Bazar ASTI-MALUT';
    const daftar = kuponAcara().slice().reverse();
    const r = hitungRekapBazar(daftar);
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    pdf.setProperties({ title: 'Laporan Penjualan Kupon - ' + acara, creator: 'ASTI-MALUT' });
    const X = 16, L = 178, BAWAH = 272;
    const PINK = [219, 90, 162], PINK_TUA = [176, 60, 128], PINK_MUDA = [252, 231, 243], UNGU = [168, 95, 166];
    const TEKS = [31, 27, 36], ABU = [122, 112, 131], GARIS = [232, 224, 236], ZEBRA = [251, 248, 252];
    const waktu = waktuCetakBuku();

    const pitaAtas = function () {
      isiPdf(pdf, [240, 140, 198]); pdf.rect(0, 0, 105, 2.4, 'F');
      isiPdf(pdf, PINK); pdf.rect(105, 0, 105, 2.4, 'F');
    };
    const judulBagian = function (teks, y) {
      isiPdf(pdf, PINK); pdf.roundedRect(X, y + 1, 1.6, 6, 0.8, 0.8, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11.5); pdf.setTextColor.apply(pdf, TEKS);
      pdf.text(teks, X + 4.5, y + 4, { baseline: 'middle' });
      return y + 11;
    };

    // ---------- Kop ----------
    pitaAtas();
    if (logo) pdf.addImage(logo, 'JPEG', X, 10, 24, 24);
    const kx = logo ? X + 29 : X;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor.apply(pdf, PINK);
    pdf.text('LAPORAN PENJUALAN', kx, 15.5);
    pdf.setFontSize(20); pdf.setTextColor.apply(pdf, TEKS);
    pdf.text('KUPON BAZAR', kx, 23.5);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.2); pdf.setTextColor.apply(pdf, ABU);
    pdf.text('Akademi Sarana Talenta Indonesia Maluku Utara (ASTI-MALUT)', kx, 29.5);
    // Kotak acara (kanan)
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9);
    const teksAcara = pdf.splitTextToSize(acara, 58)[0];
    const lwA = Math.max(40, pdf.getTextWidth(teksAcara) + 10);
    isiPdf(pdf, PINK_MUDA); pdf.roundedRect(X + L - lwA, 11, lwA, 15, 3, 3, 'F');
    teksSel(pdf, 'ACARA', X + L - lwA, 11.6, lwA, 6, { tebal: true, ukuran: 6.5, tengah: true, warna: PINK_TUA, pad: 0 });
    teksSel(pdf, teksAcara, X + L - lwA, 17.4, lwA, 7, { tebal: true, ukuran: 9, tengah: true, warna: TEKS, pad: 2, maks: 1 });
    teksSel(pdf, 'Dicetak ' + waktu, X + L - 70, 27, 70, 5, { ukuran: 7, kanan: true, warna: ABU, pad: 0 });
    garisPdf(pdf, PINK, 0.7); pdf.line(X, 38, X + L, 38);
    garisPdf(pdf, GARIS, 0.25); pdf.line(X, 39.3, X + L, 39.3);

    // ---------- Kartu ringkasan ----------
    const laris = r.baris.slice().sort(function (a, b) { return b.q - a.q; })[0];
    const kartu = [
      { w: 60, label: 'TOTAL PENJUALAN', nilai: rupiah(r.total), utama: true },
      { w: 34, label: 'KUPON TERCATAT', nilai: String(daftar.length) },
      { w: 34, label: 'PORSI TERJUAL', nilai: String(r.porsi) },
      { w: 44, label: 'MENU TERLARIS', nilai: laris && laris.q ? hurufAwal(laris.n) : '-', kecil: true }
    ];
    let cx = X;
    const ky = 45, kh = 22;
    kartu.forEach(function (k) {
      if (k.utama) { isiPdf(pdf, PINK); pdf.roundedRect(cx, ky, k.w, kh, 3, 3, 'F'); }
      else { isiPdf(pdf, ZEBRA); pdf.roundedRect(cx, ky, k.w, kh, 3, 3, 'F'); garisPdf(pdf, GARIS, 0.3); pdf.roundedRect(cx, ky, k.w, kh, 3, 3, 'S'); }
      teksSel(pdf, k.label, cx + 4, ky + 2.5, k.w - 6, 6, { tebal: true, ukuran: 6.6, warna: k.utama ? [255, 255, 255] : ABU, pad: 0 });
      teksSel(pdf, k.nilai, cx + 4, ky + 9, k.w - 6, 10, { tebal: true, ukuran: k.kecil ? 9.5 : (k.utama ? 15 : 16), warna: k.utama ? [255, 255, 255] : TEKS, pad: 0, maks: 2 });
      cx += k.w + 2;
    });

    // ---------- Rekap per menu ----------
    let y = judulBagian('REKAP PER MENU', 74);
    const kolM = [10, 62, 26, 20, 34, 26], tx = [X];
    kolM.forEach(function (w, i) { if (i) tx.push(tx[i - 1] + kolM[i - 1]); });
    const HK = 8.5, HB = 8;
    const kepalaTabel = function (judul, kol, xs, yy, rata) {
      isiPdf(pdf, PINK_MUDA); pdf.roundedRect(X, yy, L, HK, 2.5, 2.5, 'F');
      judul.forEach(function (j, i) { teksSel(pdf, j, xs[i], yy, kol[i], HK, { tebal: true, ukuran: 7.2, warna: PINK_TUA, tengah: rata[i] === 't', kanan: rata[i] === 'k', pad: 2.5 }); });
      return yy + HK;
    };
    y = kepalaTabel(['NO', 'MENU', 'HARGA', 'TERJUAL', 'PROPORSI', 'SUBTOTAL'], kolM, tx, y, ['t', 'l', 'k', 't', 'l', 'k']);
    const maksQ = Math.max(1, Math.max.apply(null, r.baris.map(function (b) { return b.q; }).concat([0])));
    r.baris.forEach(function (b, i) {
      if (i % 2) { isiPdf(pdf, ZEBRA); pdf.rect(X, y, L, HB, 'F'); }
      teksSel(pdf, String(i + 1), tx[0], y, kolM[0], HB, { tengah: true, ukuran: 8.6 });
      teksSel(pdf, String(b.n || '').toUpperCase(), tx[1], y, kolM[1], HB, { tebal: true, ukuran: 8.4, pad: 2.5, maks: 1 });
      teksSel(pdf, rupiah(b.h), tx[2], y, kolM[2], HB, { ukuran: 8.4, kanan: true, pad: 2.5 });
      teksSel(pdf, String(b.q), tx[3], y, kolM[3], HB, { tebal: true, ukuran: 9, tengah: true, warna: b.q ? PINK_TUA : ABU });
      isiPdf(pdf, [240, 234, 243]); pdf.roundedRect(tx[4] + 2.5, y + 3, kolM[4] - 5, 2.2, 1.1, 1.1, 'F');
      if (b.q) { isiPdf(pdf, PINK); pdf.roundedRect(tx[4] + 2.5, y + 3, Math.max(2.2, (kolM[4] - 5) * b.q / maksQ), 2.2, 1.1, 1.1, 'F'); }
      teksSel(pdf, rupiah(b.sub), tx[5], y, kolM[5], HB, { tebal: true, ukuran: 8.4, kanan: true, pad: 2.5 });
      garisPdf(pdf, GARIS, 0.2); pdf.line(X, y + HB, X + L, y + HB);
      y += HB;
    });
    garisPdf(pdf, PINK, 0.6); pdf.line(X, y, X + L, y);
    teksSel(pdf, 'TOTAL', tx[1], y, kolM[1], 9, { tebal: true, ukuran: 9.4 });
    teksSel(pdf, String(r.porsi), tx[3], y, kolM[3], 9, { tebal: true, ukuran: 9.4, tengah: true, warna: PINK_TUA });
    teksSel(pdf, rupiah(r.total), tx[4], y, kolM[4] + kolM[5], 9, { tebal: true, ukuran: 10, kanan: true, warna: PINK_TUA, pad: 2.5 });
    y += 15;

    // ---------- Daftar transaksi ----------
    const kolT = [9, 26, 38, 61, 25, 19], tt = [X];
    kolT.forEach(function (w, i) { if (i) tt.push(tt[i - 1] + kolT[i - 1]); });
    const judulT = ['NO', 'NO. KUPON', 'NAMA PEMBELI', 'PESANAN', 'TOTAL', 'WAKTU'], rataT = ['t', 'l', 'l', 'l', 'k', 't'];
    const halamanBaru = function () {
      pdf.addPage('a4', 'portrait');
      pitaAtas();
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); pdf.setTextColor.apply(pdf, TEKS);
      pdf.text('LAPORAN KUPON BAZAR', X, 12);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor.apply(pdf, ABU);
      pdf.text(acara, X + L, 12, { align: 'right' });
      garisPdf(pdf, GARIS, 0.3); pdf.line(X, 15, X + L, 15);
      return 21;
    };
    if (y + 30 > BAWAH) y = halamanBaru();
    y = judulBagian('DAFTAR TRANSAKSI (' + daftar.length + ' KUPON)', y);
    y = kepalaTabel(judulT, kolT, tt, y, rataT);
    if (!daftar.length) {
      teksSel(pdf, 'Belum ada transaksi tercatat.', X, y, L, 12, { ukuran: 9, tengah: true, warna: ABU });
      y += 12;
    }
    daftar.forEach(function (k, i) {
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
      const baris = pdf.splitTextToSize(teksPesanan(k), kolT[3] - 5).slice(0, 4);
      const h = Math.max(8, baris.length * 3.6 + 4.2);
      if (y + h > BAWAH) { y = halamanBaru(); y = kepalaTabel(judulT, kolT, tt, y, rataT); }
      if (i % 2) { isiPdf(pdf, ZEBRA); pdf.rect(X, y, L, h, 'F'); }
      teksSel(pdf, String(i + 1), tt[0], y, kolT[0], h, { tengah: true, ukuran: 8 });
      teksSel(pdf, k.NomorKupon, tt[1], y, kolT[1], h, { tebal: true, ukuran: 8.4, pad: 2.5, maks: 1 });
      teksSel(pdf, k.NamaPembeli || '-', tt[2], y, kolT[2], h, { ukuran: 8.4, pad: 2.5, maks: 2, warna: k.NamaPembeli ? TEKS : ABU });
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor.apply(pdf, TEKS);
      const awal = y + h / 2 - (baris.length - 1) * 3.6 / 2;
      baris.forEach(function (b, j) { pdf.text(b, tt[3] + 2.5, awal + j * 3.6, { baseline: 'middle' }); });
      teksSel(pdf, rupiah(k.Total), tt[4], y, kolT[4], h, { tebal: true, ukuran: 8.4, kanan: true, pad: 2.5 });
      teksSel(pdf, String(k.Dibuat || '').slice(11, 16) || '-', tt[5], y, kolT[5], h, { ukuran: 8, tengah: true, warna: ABU });
      garisPdf(pdf, GARIS, 0.2); pdf.line(X, y + h, X + L, y + h);
      y += h;
    });

    // ---------- Penutup & tanda tangan ----------
    if (y + 52 > BAWAH) y = halamanBaru();
    y += 8;
    isiPdf(pdf, ZEBRA); pdf.roundedRect(X, y, L, 11, 3, 3, 'F');
    teksSel(pdf, 'Total penjualan ' + daftar.length + ' kupon (' + r.porsi + ' porsi)', X + 4, y, 110, 11, { ukuran: 8.8, pad: 0, warna: TEKS });
    teksSel(pdf, rupiah(r.total), X + L - 70, y, 66, 11, { tebal: true, ukuran: 11, kanan: true, pad: 0, warna: PINK_TUA });
    y += 19;
    const d = new Date();
    teksSel(pdf, 'Ternate, ' + d.getDate() + ' ' + BULAN_SURAT[d.getMonth()] + ' ' + d.getFullYear(), X + L - 70, y, 70, 5, { ukuran: 8.8, kanan: true, pad: 0 });
    y += 7;
    [['Dibuat oleh,', 'Panitia / Kasir'], ['Mengetahui,', 'Bendahara']].forEach(function (t, i) {
      const bx = i ? X + L - 62 : X + 4, bw = 58;
      teksSel(pdf, t[0], bx, y, bw, 5, { ukuran: 8.8, tengah: true, pad: 0 });
      garisPdf(pdf, [150, 140, 160], 0.3); pdf.line(bx + 6, y + 26, bx + bw - 6, y + 26);
      teksSel(pdf, t[1], bx, y + 27.5, bw, 5, { tebal: true, ukuran: 8.4, tengah: true, pad: 0, warna: ABU });
    });

    // ---------- Catatan kaki ----------
    const n = pdf.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      pdf.setPage(i);
      garisPdf(pdf, GARIS, 0.25); pdf.line(X, 285, X + L, 285);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(138, 128, 148);
      pdf.text(teksSumberBuku().replace('·', '-'), X, 289, { baseline: 'middle' });
      pdf.text('Dicetak ' + waktu + ' - Halaman ' + i + ' dari ' + n, X + L, 289, { baseline: 'middle', align: 'right' });
    }
    const nama = 'Laporan-' + String(acara).replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') + '.pdf';
    simpanBlob(pdf.output('blob'), nama);
    toast('Laporan PDF diunduh.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

function urlHalamanKasir() {
  const h = String(location.hostname || '');
  if (!h || /google|googleusercontent/.test(h)) return '';
  return location.origin + location.pathname.replace(/[^\/]*$/, '') + 'bazar/';
}
function salinTeks(t) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
  return new Promise(function (ok, tolak) {
    const a = document.createElement('textarea');
    a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select();
    try { document.execCommand('copy') ? ok() : tolak(); } catch (e) { tolak(e); } finally { a.remove(); }
  });
}

function pasangBazar() {
  $('#btn-bz-salin').addEventListener('click', function () {
    salinTeks(urlHalamanKasir()).then(function () { toast('Link halaman kasir disalin.', 'sukses'); }, function () { toast('Gagal menyalin. Salin link secara manual.', 'gagal'); });
  });
  $('#bz-kamera').addEventListener('change', function () { const f = this.files; mulaiAntreKupon(f); this.value = ''; });
  $('#bz-galeri').addEventListener('change', function () { const f = this.files; mulaiAntreKupon(f); this.value = ''; });
  $('#btn-bz-manual').addEventListener('click', bukaKuponManual);
  $('#btn-bz-atur').addEventListener('click', bukaPengaturanBazar);
  $('#bz-status-ai').addEventListener('click', function (e) { if (e.target.closest('[data-bz-atur]')) bukaPengaturanBazar(); });
  $('#btn-bz-pdf').addEventListener('click', function () { unduhPdfBazar(this); });
  $('#bz-filter-acara').addEventListener('change', function () { S.bzAcara = this.value; renderM14(); });
  $('#bz-cari').addEventListener('input', jeda(function () { S.bzCari = $('#bz-cari').value.trim(); renderM14(); }, 200));
  $('#form-kupon').addEventListener('submit', simpanKuponForm);
  $('#form-bazar').addEventListener('submit', simpanPengaturanBazar);
  $('#form-kupon').addEventListener('input', function (e) {
    if (e.target.name === 'NomorKupon') cekDobelKupon(null);
    if (e.target.matches('[data-bz-qty]')) hitungTotalKupon();
  });
  $('#form-kupon').addEventListener('change', function (e) { if (e.target.matches('[data-bz-cek], [data-bz-qty]')) hitungTotalKupon(); });
  $('#form-kupon').addEventListener('click', function (e) {
    const q = e.target.closest('[data-qty]');
    if (q) {
      const item = q.closest('.bz-item');
      const cek = $('[data-bz-cek]', item), inp = $('[data-bz-qty]', item);
      const n = (cek.checked ? parseInt(inp.value, 10) || 1 : 0) + Number(q.dataset.qty);
      cek.checked = n >= 1;
      inp.value = Math.max(1, Math.min(99, n));
      hitungTotalKupon();
      return;
    }
    const lama = e.target.closest('[data-bz-lama]');
    if (lama) { bukaKuponUbah(lama.dataset.bzLama); return; }
    const z = e.target.closest('[data-bz-zoom]');
    if (z) {
      const besar = $('#kupon-foto').classList.toggle('zoom');
      z.innerHTML = ikon(besar ? 'i-x' : 'i-cari') + (besar ? ' Perkecil' : ' Perbesar');
    }
  });
  $('#btn-kupon-lewati').addEventListener('click', function () {
    const a = S.bzAntre;
    if (!a) return;
    a.i++;
    tampilAntreKupon();
  });
}
// ===== AKHIR BLOK: M14_BAZAR =====

// ===== BLOK: M14_CETAK_KUPON =====
// Cetak kupon (Admin): desain upload (gambar PNG/JPG tanpa nomor), nomor urut otomatis yang posisinya
// bisa digeser, dan ukuran kertas bebas.
const KERTAS_KUPON = { A4: [210, 297], F4: [215, 330], Letter: [216, 279], Legal: [216, 356], A3: [297, 420], A5: [148, 210] };
const RASIO_KUPON = 1600 / 559;
const CETAK_BAWAAN = {
  awalan: '122026', digit: 4, kertas: 'A4', orientasi: 'potret', kw: 210, kh: 297, margin: 8, jarak: 4, lebar: 190, potong: 'Ya',
  pos: {
    stub: { aktif: true, x: 11.6, y: 50, uk: 13, rot: 270, warna: '#2A2430' },
    kolom: { aktif: true, x: 47.2, y: 63.2, uk: 8, rot: 0, warna: '#2A2430' }
  }
};

function cfgCetak() {
  const c = Object.assign({}, CETAK_BAWAAN, (S.kp && S.kp.cfg) || {});
  c.pos = { stub: Object.assign({}, CETAK_BAWAAN.pos.stub, ((S.kp && S.kp.cfg && S.kp.cfg.pos) || {}).stub || {}),
    kolom: Object.assign({}, CETAK_BAWAAN.pos.kolom, ((S.kp && S.kp.cfg && S.kp.cfg.pos) || {}).kolom || {}) };
  return c;
}
function angkaKp(v, min, maks, bawaan) { const n = Number(v); return isFinite(n) && v !== '' ? Math.min(maks, Math.max(min, n)) : bawaan; }
function nomorKupon(cfg, n) { return String(cfg.awalan || '') + String(n).padStart(Number(cfg.digit) || 4, '0'); }
function rasioDesain(cfg) {
  if (S.kp.desainUkuran) return S.kp.desainUkuran.w / S.kp.desainUkuran.h;
  return RASIO_KUPON;
}
function tataLetakKupon(cfg) {
  let wh = cfg.kertas === 'Kustom' ? [angkaKp(cfg.kw, 50, 1000, 210), angkaKp(cfg.kh, 50, 1000, 297)] : (KERTAS_KUPON[cfg.kertas] || KERTAS_KUPON.A4).slice();
  if ((cfg.orientasi === 'lanskap') !== (wh[0] > wh[1])) wh = [wh[1], wh[0]];
  const W = wh[0], H = wh[1], m = angkaKp(cfg.margin, 0, 40, 8), g = angkaKp(cfg.jarak, 0, 30, 4);
  const cw = angkaKp(cfg.lebar, 30, 1000, 190), ch = cw / rasioDesain(cfg);
  const kol = Math.max(0, Math.floor((W - 2 * m + g) / (cw + g) + 1e-6)), bar = Math.max(0, Math.floor((H - 2 * m + g) / (ch + g) + 1e-6));
  const gw = kol * cw + Math.max(0, kol - 1) * g, gh = bar * ch + Math.max(0, bar - 1) * g;
  return { W: W, H: H, cw: cw, ch: ch, g: g, kol: kol, bar: bar, per: kol * bar, ox: (W - gw) / 2, oy: (H - gh) / 2 };
}

function kuponUploadHtml(no, cfg, tinggiMm, edit) {
  let h = '<img class="kp-desain" src="' + S.kp.desain + '" alt="">';
  ['stub', 'kolom'].forEach(function (k) {
    const p = cfg.pos[k];
    if (!p.aktif && !edit) return;
    const rot = Number(p.rot) || 0;
    h += '<span class="kp-no' + (edit ? ' kp-geser' : '') + (p.aktif ? '' : ' mati') + '" data-pos="' + k + '" style="left:' + p.x + '%;top:' + p.y + '%;font-size:' + (p.uk / 100 * tinggiMm).toFixed(2) + 'mm;color:' + esc(p.warna) +
      ';transform:translate(-50%,-50%) rotate(' + (rot === 270 ? -90 : rot) + 'deg)">' + esc(no) + '</span>';
  });
  return h;
}
function kuponHtml(no, cfg, L, edit) {
  return '<div class="kp-kupon kp-up" style="width:' + L.cw + 'mm;height:' + L.ch.toFixed(2) + 'mm">' +
    (S.kp.desain ? kuponUploadHtml(no, cfg, L.ch, edit) : '') + '</div>';
}
function halamanKupon(cfg, nomor) {
  const L = tataLetakKupon(cfg);
  if (!L.per) return { L: L, html: [] };
  const hal = [];
  for (let i = 0; i < nomor.length; i += L.per) {
    let isi = '';
    nomor.slice(i, i + L.per).forEach(function (no, k) {
      const c = k % L.kol, r = Math.floor(k / L.kol);
      isi += '<div class="kp-slot" style="left:' + (L.ox + c * (L.cw + L.g)).toFixed(2) + 'mm;top:' + (L.oy + r * (L.ch + L.g)).toFixed(2) + 'mm">' + kuponHtml(no, cfg, L, false) + '</div>';
    });
    hal.push('<section class="kp-hal' + (cfg.potong === 'Ya' ? ' kp-potong' : '') + '" style="width:' + L.W + 'mm;height:' + L.H + 'mm">' + isi + '</section>');
  }
  return { L: L, html: hal };
}

// ---------- Modal pengaturan cetak ----------
async function bukaCetakKupon(btn) {
  tombolMemuat(btn, true);
  try {
    const d = await panggil('infoCetakKupon', !S.kp || S.kp.desain === undefined);
    S.kp = Object.assign(S.kp || {}, { cfg: d.cfg || {}, terakhir: d.terakhir || {}, menu: d.menu || [] });
    if (d.desain) await aturDesainKupon(d.desain);
    try { await document.fonts.load('700 40px Oswald'); } catch (e) { /* abaikan */ }
    isiFormCetak();
    bukaModal('modal-cetak');
    pratinjauCetak();
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}
function aturDesainKupon(d) {
  S.kp.desain = d && d.ada ? 'data:' + d.mime + ';base64,' + d.base64 : '';
  S.kp.desainUkuran = null;
  if (!S.kp.desain) return Promise.resolve();
  return new Promise(function (ok) {
    const img = new Image();
    img.onload = function () { S.kp.desainUkuran = { w: img.naturalWidth, h: img.naturalHeight }; ok(); };
    img.onerror = function () { ok(); };
    img.src = S.kp.desain;
  });
}
function isiFormCetak() {
  const f = $('#form-cetak'), c = cfgCetak();
  ['awalan', 'digit', 'kertas', 'orientasi', 'kw', 'kh', 'margin', 'jarak', 'lebar', 'potong'].forEach(function (k) { if (f[k]) f[k].value = c[k]; });
  ['stub', 'kolom'].forEach(function (k) {
    const p = c.pos[k];
    f[k + 'Aktif'].checked = !!p.aktif; f[k + 'Uk'].value = p.uk; f[k + 'Rot'].value = String(p.rot); f[k + 'Warna'].value = p.warna;
  });
  f.mulai.value = (Number((S.kp.terakhir || {})[c.awalan]) || 0) + 1;
  f.jumlah.value = f.jumlah.value || 100;
  S.kp.cfgForm = c;
  aturDesainForm();
}
function aturDesainForm() {
  $('#kp-btn-hapus-desain').hidden = !S.kp.desain;
  $('#kp-upload-ada').hidden = !S.kp.desain;
  $('#kp-upload-kosong').hidden = !!S.kp.desain;
  $('#kp-label-upload').textContent = S.kp.desain ? 'Ganti Desain' : 'Upload Desain';
}
function bacaFormCetak() {
  const f = $('#form-cetak'), c = cfgCetak();
  const o = {
    desain: 'upload',
    awalan: f.awalan.value.replace(/[^\w\-]/g, '').slice(0, 14), digit: angkaKp(f.digit.value, 2, 8, 4),
    kertas: f.kertas.value, orientasi: f.orientasi.value, kw: angkaKp(f.kw.value, 50, 1000, 210), kh: angkaKp(f.kh.value, 50, 1000, 297),
    margin: angkaKp(f.margin.value, 0, 40, 8), jarak: angkaKp(f.jarak.value, 0, 30, 4), lebar: angkaKp(f.lebar.value, 30, 1000, 190), potong: f.potong.value,
    pos: {}
  };
  ['stub', 'kolom'].forEach(function (k) {
    o.pos[k] = { aktif: f[k + 'Aktif'].checked, x: c.pos[k].x, y: c.pos[k].y, uk: angkaKp(f[k + 'Uk'].value, 2, 40, c.pos[k].uk), rot: Number(f[k + 'Rot'].value) || 0, warna: /^#[0-9a-f]{6}$/i.test(f[k + 'Warna'].value) ? f[k + 'Warna'].value : '#2A2430' };
    if (S.kp.posGeser && S.kp.posGeser[k]) { o.pos[k].x = S.kp.posGeser[k].x; o.pos[k].y = S.kp.posGeser[k].y; }
  });
  return o;
}
function daftarNomorForm(cfg) {
  const f = $('#form-cetak');
  const mulai = Math.max(0, Math.floor(Number(f.mulai.value) || 1)), jumlah = Math.max(1, Math.min(1000, Math.floor(Number(f.jumlah.value) || 1)));
  const out = [];
  for (let i = 0; i < jumlah; i++) out.push(nomorKupon(cfg, mulai + i));
  return { mulai: mulai, jumlah: jumlah, nomor: out };
}
function skalaKe(el, wadah, maksTinggi) {
  el.style.transform = '';
  let s = Math.min(1, (wadah.clientWidth - 2) / el.offsetWidth);
  if (maksTinggi) s = Math.min(s, maksTinggi / el.offsetHeight);
  el.style.transform = 'scale(' + s + ')';
  el.style.transformOrigin = 'top left';
  el.style.marginLeft = Math.max(0, (wadah.clientWidth - el.offsetWidth * s) / 2) + 'px';
  wadah.style.height = (el.offsetHeight * s + 2) + 'px';
}
function pratinjauCetak() {
  if (!S.kp) return;
  const cfg = bacaFormCetak();
  S.kp.cfgForm = cfg;
  $('#kp-kustom').hidden = cfg.kertas !== 'Kustom';
  const L = tataLetakKupon(cfg);
  const n = daftarNomorForm(cfg);
  const lembar = L.per ? Math.ceil(n.jumlah / L.per) : 0;
  $('#kp-tinggi').textContent = L.ch.toFixed(1).replace('.', ',') + ' mm';
  $('#kp-info-nomor').innerHTML = 'Nomor <b>' + esc(n.nomor[0]) + '</b> s/d <b>' + esc(n.nomor[n.nomor.length - 1]) + '</b>' +
    ((S.kp.terakhir || {})[cfg.awalan] ? ' · terakhir dicetak: <b>' + esc(nomorKupon(cfg, S.kp.terakhir[cfg.awalan])) + '</b>' : '');
  const info = $('#kp-info-kertas');
  if (!L.per) { info.className = 'kp-info bahaya'; info.innerHTML = ikon('i-info') + ' Kupon terlalu besar untuk kertas ini. Perkecil lebar kupon, margin, atau pilih kertas lebih besar.'; }
  else { info.className = 'kp-info'; info.innerHTML = ikon('i-dokumen') + ' <span><b>' + L.per + ' kupon</b> per lembar (' + L.kol + ' × ' + L.bar + ') · <b>' + lembar + ' lembar</b> untuk ' + n.jumlah + ' kupon · kertas ' + L.W + ' × ' + L.H + ' mm</span>'; }
  // pratinjau satu kupon (bisa geser nomor untuk desain upload)
  const sat = $('#kp-pv-kupon');
  sat.innerHTML = !S.kp.desain ? '<div class="kp-kosong">' + ikon('i-unggah', 'ikon') + '<br>Upload desain kupon terlebih dahulu</div>' : kuponHtml(n.nomor[0], cfg, L, true);
  const elK = $('.kp-kupon', sat);
  if (elK) skalaKe(elK, sat); else sat.style.height = '';
  // pratinjau lembar pertama
  const lem = $('#kp-pv-lembar');
  const h = L.per && S.kp.desain ? halamanKupon(cfg, n.nomor.slice(0, L.per)).html[0] : '';
  lem.innerHTML = h || '';
  const elH = $('.kp-hal', lem);
  if (elH) skalaKe(elH, lem, Math.max(260, Math.min(460, window.innerHeight * 0.45))); else lem.style.height = '';
}

// Geser posisi nomor pada desain upload.
function pasangGeserNomor() {
  $('#kp-pv-kupon').addEventListener('pointerdown', function (e) {
    const t = e.target.closest('.kp-geser');
    if (!t) return;
    e.preventDefault();
    const kupon = t.closest('.kp-kupon');
    const k = t.dataset.pos;
    t.setPointerCapture(e.pointerId);
    t.classList.add('digeser');
    const gerak = function (ev) {
      const r = kupon.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100));
      const y = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100));
      S.kp.posGeser = S.kp.posGeser || {};
      S.kp.posGeser[k] = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
      t.style.left = S.kp.posGeser[k].x + '%'; t.style.top = S.kp.posGeser[k].y + '%';
    };
    const lepas = function () {
      t.removeEventListener('pointermove', gerak); t.removeEventListener('pointerup', lepas); t.removeEventListener('pointercancel', lepas);
      t.classList.remove('digeser');
      pratinjauCetak();
    };
    t.addEventListener('pointermove', gerak); t.addEventListener('pointerup', lepas); t.addEventListener('pointercancel', lepas);
  });
}

async function simpanCetakForm(diam) {
  const cfg = bacaFormCetak();
  await panggil('simpanCetakKupon', cfg);
  S.kp.cfg = cfg; S.kp.posGeser = null;
  if (!diam) toast('Pengaturan cetak tersimpan.', 'sukses');
  return cfg;
}
async function unggahDesainKuponForm(inp) {
  let file = inp.files && inp.files[0];
  inp.value = '';
  if (!file) return;
  if (!/^image\/(png|jpeg)$/.test(file.type)) { toast('Desain harus berupa gambar PNG atau JPG.', 'gagal'); return; }
  const lbl = $('#kp-btn-upload');
  tombolMemuat(lbl, true);
  try {
    file = await kompresBilaPerlu(file);
    await aturDesainKupon(await panggil('unggahDesainKupon', await bacaFile(file)));
    S.kp.posGeser = null;
    aturDesainForm();
    pratinjauCetak();
    toast('Desain kupon tersimpan. Geser nomor ke posisi yang tepat.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(lbl, false); }
}
async function hapusDesainKuponForm() {
  if (!await konfirmasi('Hapus desain kupon? Anda perlu mengunggah desain lagi sebelum mencetak.')) return;
  try {
    await aturDesainKupon(await panggil('hapusDesainKupon'));
    aturDesainForm();
    pratinjauCetak();
  } catch (err) { gagal(err); }
}

// ---------- Pratinjau cetak (semua lembar) ----------
async function bukaPratinjauKupon(btn) {
  tombolMemuat(btn, true);
  try {
    const cfg = await simpanCetakForm(true);
    const L = tataLetakKupon(cfg);
    if (!L.per) throw new Error('Kupon terlalu besar untuk kertas ini.');
    if (!S.kp.desain) throw new Error('Upload desain kupon terlebih dahulu.');
    const n = daftarNomorForm(cfg);
    S.kp.cetak = { cfg: cfg, awal: n.mulai, akhir: n.mulai + n.jumlah - 1 };
    const hasil = halamanKupon(cfg, n.nomor);
    let gaya = $('#kp-gaya-halaman');
    if (!gaya) { gaya = document.createElement('style'); gaya.id = 'kp-gaya-halaman'; document.head.appendChild(gaya); }
    gaya.textContent = '@page kupon { size: ' + L.W + 'mm ' + L.H + 'mm; margin: 0; } @media print { html.kp-buka .kp-hal { page: kupon; } }';
    tutupModal('modal-cetak');
    $('#kp-halaman').innerHTML = hasil.html.join('');
    $('#kp-pv-info').textContent = n.jumlah + ' kupon (' + n.nomor[0] + ' – ' + n.nomor[n.nomor.length - 1] + ') · ' + hasil.html.length + ' lembar ' + (cfg.kertas === 'Kustom' ? L.W + '×' + L.H + ' mm' : cfg.kertas);
    $('#pratinjau-kupon').hidden = false;
    document.documentElement.classList.add('kp-buka');
    document.body.classList.add('modal-terbuka');
    skalaKupon();
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}
function skalaKupon() {
  const w = $('#kp-area');
  const lebar = w.clientWidth - 24;
  $$('.kp-hal', w).forEach(function (h) {
    h.style.zoom = '';
    const a = h.offsetWidth;
    h.style.zoom = a > lebar ? String(Math.max(0.15, lebar / a)) : '';
  });
}
function tutupPratinjauKupon() {
  $('#pratinjau-kupon').hidden = true;
  $('#kp-halaman').innerHTML = '';
  document.documentElement.classList.remove('kp-buka');
  if (!S.modalTerbuka.length) document.body.classList.remove('modal-terbuka');
}
function cetakKupon() {
  $$('#kp-halaman .kp-hal').forEach(function (h) { h.dataset.zoom = h.style.zoom; h.style.zoom = ''; });
  const kembali = function () {
    $$('#kp-halaman .kp-hal').forEach(function (h) { h.style.zoom = h.dataset.zoom || ''; });
    window.removeEventListener('afterprint', kembali);
  };
  window.addEventListener('afterprint', kembali);
  setTimeout(function () { window.print(); setTimeout(kembali, 800); }, 80);
}
async function tandaiKuponTercetak(btn) {
  const c = S.kp && S.kp.cetak;
  if (!c) return;
  tombolMemuat(btn, true);
  try {
    S.kp.terakhir = await panggil('tandaiNomorKupon', c.cfg.awalan, c.akhir);
    toast('Tercatat: nomor sampai ' + nomorKupon(c.cfg, c.akhir) + ' sudah dicetak. Cetakan berikutnya mulai ' + nomorKupon(c.cfg, c.akhir + 1) + '.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

function pasangCetakKupon() {
  $('#btn-bz-cetak').addEventListener('click', function () { bukaCetakKupon(this); });
  const f = $('#form-cetak');
  f.addEventListener('input', jeda(pratinjauCetak, 150));
  f.addEventListener('change', function (e) {
    if (e.target.name === 'awalan') f.mulai.value = (Number((S.kp.terakhir || {})[f.awalan.value]) || 0) + 1;
    pratinjauCetak();
  });
  f.addEventListener('submit', function (e) { e.preventDefault(); bukaPratinjauKupon($('#kp-btn-pratinjau')); });
  $('#kp-file-desain').addEventListener('change', function () { unggahDesainKuponForm(this); });
  $('#kp-btn-hapus-desain').addEventListener('click', hapusDesainKuponForm);
  $('#kp-btn-simpan').addEventListener('click', function () { const b = this; tombolMemuat(b, true); simpanCetakForm(false).catch(gagal).finally(function () { tombolMemuat(b, false); }); });
  $('#kp-btn-posisi-awal').addEventListener('click', function () {
    S.kp.posGeser = { stub: { x: CETAK_BAWAAN.pos.stub.x, y: CETAK_BAWAAN.pos.stub.y }, kolom: { x: CETAK_BAWAAN.pos.kolom.x, y: CETAK_BAWAAN.pos.kolom.y } };
    pratinjauCetak();
  });
  pasangGeserNomor();
  $('#pratinjau-kupon').addEventListener('click', function (e) {
    const a = e.target.closest('[data-kp]');
    if (!a) return;
    if (a.dataset.kp === 'kembali') tutupPratinjauKupon();
    else if (a.dataset.kp === 'cetak') cetakKupon();
    else if (a.dataset.kp === 'tandai') tandaiKuponTercetak(a);
  });
  window.addEventListener('resize', jeda(function () {
    if (!$('#pratinjau-kupon').hidden) skalaKupon();
    if (!$('#modal-cetak').hidden) pratinjauCetak();
  }, 150));
}
// ===== AKHIR BLOK: M14_CETAK_KUPON =====

function pasangBuku() {
  $$('.tab-tim-btn').forEach(function (b) {
    b.addEventListener('click', function () { pergi(b.dataset.timTab === 'buku' ? 'tim/buku' : 'tim'); });
  });
  const w = $('#buku-pemain');
  w.addEventListener('click', function (e) {
    const detail = e.target.closest('[data-buku-detail]');
    if (detail) { bukaBiodata(detail.dataset.bukuDetail); return; }
    const fb = e.target.closest('[data-format]');
    if (fb) {
      S.bukuFormat = fb.dataset.format === 'formulir' ? 'formulir' : 'standar';
      simpanPref('astiBukuFormat', S.bukuFormat);
      aturFormatBuku();
      return;
    }
    const a = e.target.closest('[data-buku]');
    if (!a || a.disabled) return;
    const k = a.dataset.buku;
    if (k === 'login') { try { sessionStorage.setItem('astiLanjut', 'tim/buku'); } catch (er) { /* abaikan */ } pergi('login'); }
    else if (k === 'muat') { S.buku = null; renderBuku(); }
    else if (k === 'semua') { bukuTampil().forEach(function (p) { S.buku.pilih[p.ID] = true; }); isiTabelBuku(); }
    else if (k === 'batal') { S.buku.pilih = {}; isiTabelBuku(); }
    else if (k === 'pratinjau') bukaPratinjauBuku();
    else if (k === 'cetak') bukaPratinjauBuku().then(function (ok) { if (ok) cetakBuku(); });
    else if (k === 'unduh') bukaPratinjauBuku().then(function (ok) { if (ok) unduhPdfBuku($('[data-pv="unduh"]')); });
  });
  w.addEventListener('change', function (e) {
    const c = e.target.closest('[data-buku-cek]');
    if (c) {
      if (c.checked) S.buku.pilih[c.dataset.bukuCek] = true; else delete S.buku.pilih[c.dataset.bukuCek];
      isiTabelBuku();
    } else if (e.target.id === 'bk-cek-semua') {
      const on = e.target.checked;
      bukuTampil().forEach(function (p) { if (on) S.buku.pilih[p.ID] = true; else delete S.buku.pilih[p.ID]; });
      isiTabelBuku();
    } else if (e.target.id === 'bk-posisi') { S.buku.pos = e.target.value; isiTabelBuku(); }
    else if (e.target.id === 'bk-lampiran') { S.bukuLampiran = e.target.checked; }
    else if (e.target.closest('[data-off-cek]')) {
      const id = e.target.dataset.offCek;
      if (e.target.checked) S.buku.pilihOff[id] = true; else delete S.buku.pilihOff[id];
      e.target.closest('.buku-off').classList.toggle('aktif', e.target.checked);
    }
  });
  const cari = jeda(function () { if (S.buku) { S.buku.q = $('#bk-cari').value.trim(); isiTabelBuku(); } }, 200);
  w.addEventListener('input', function (e) {
    if (e.target.id === 'bk-cari') cari();
    else if (e.target.id === 'bk-acara') { S.bukuAcara = e.target.value; simpanPref('astiBukuAcara', S.bukuAcara); }
  });

  $('#pratinjau-buku').addEventListener('click', function (e) {
    const rs = e.target.closest('[data-render-server]');
    if (rs) { muatUlangDariDrive(rs.dataset.renderServer, rs); return; }
    const asli = e.target.closest('[data-lihat-asli]');
    if (asli) { bukaViewer(asli.dataset.lihatAsli); return; }
    const a = e.target.closest('[data-pv]');
    if (!a || a.disabled) return;
    if (a.dataset.pv === 'kembali') tutupPratinjauBuku();
    else if (a.dataset.pv === 'cetak') cetakBuku();
    else if (a.dataset.pv === 'unduh') unduhPdfBuku(a);
  });
  $('#btn-bio-pratinjau').addEventListener('click', function () {
    const p = S.bukuDetail;
    tutupModal('modal-biodata');
    if (p) bukaPratinjauBuku([p]);
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-buka-buku]')) pergi('tim/buku');
  });
  window.addEventListener('resize', jeda(function () {
    if (!$('#pratinjau-buku').hidden) skalaHalaman($('#pv-area'));
    if (!$('#modal-biodata').hidden) skalaHalaman($('#bio-isi'));
  }, 150));
}
// ===== AKHIR BLOK: BUKU_PEMAIN =====


// ===== BLOK: H3_PROFIL_PEMAIN =====
function renderProfil() {
  const p = S.publik.pemain.find(function (x) { return x.ID === S.profilId; });
  if (!p || isOfficial(p)) { toast('Pemain tidak ditemukan.', 'gagal'); pergi('tim', true); return; }
  $('#profil-posisi').textContent = p.Posisi;
  $('#profil-label').textContent = p.LabelAkademi || '';
  $('#profil-label').hidden = !p.LabelAkademi;
  $('#profil-nama').textContent = p.NamaLengkap;
  $('#profil-nomor').textContent = '#' + p.NomorPunggung;

  const foto = $('#profil-foto');
  const u = urlAman(p.FotoProfil || p.FotoKartu);
  foto.hidden = !u;
  if (u) { foto.src = u; foto.alt = p.NamaLengkap; foto.dataset.lightbox = 'profil'; foto.dataset.judul = p.NamaLengkap; }
  else { foto.removeAttribute('src'); delete foto.dataset.lightbox; }

  $('#bio-tempat').textContent = p.TempatLahir ? p.TempatLahir.toUpperCase() : '-';
  $('#bio-tanggal').textContent = tglBio(p.TanggalLahir);
  $('#bio-tinggi').textContent = p.TinggiBadan ? p.TinggiBadan + ' CM' : '-';
  $('#bio-berat').textContent = p.BeratBadan ? p.BeratBadan + ' KG' : '-';

  S.dokProfil = {};
  const logo = ASET.logoPutih;
  $('#profil-dokumen').innerHTML = S.publik.jenisDokumen.map(function (j) {
    return '<button class="kartu-dokumen" type="button" data-jenis="' + esc(j.ID) + '">' +
      '<span class="kd-kunci">' + ikon('i-gembok') + 'Dokumen Privat</span>' +
      (logo ? '<img class="kd-logo" src="' + esc(logo) + '" alt="">' : '') +
      '<h3 class="kd-judul">' + esc(j.NamaDokumen) + '</h3>' +
      '<p class="kd-nama">' + esc(p.NamaLengkap) + '</p></button>';
  }).join('');
  if (S.token) muatStatusDokumenProfil(p.ID);

  const tautan = $('#profil-tautan');
  const link = urlAman(p.LinkProfilEksternal);
  $('#profil-tautan-nama').textContent = p.NamaLengkap;
  if (link) {
    tautan.href = link;
    tautan.classList.remove('tautan-nonaktif');
    tautan.removeAttribute('aria-disabled');
    tautan.title = 'Buka profil ' + p.NamaLengkap;
  } else {
    tautan.removeAttribute('href');
    tautan.classList.add('tautan-nonaktif');
    tautan.setAttribute('aria-disabled', 'true');
    tautan.removeAttribute('title');
  }
}

function muatStatusDokumenProfil(pemainId) {
  panggil('dokumenPemain', pemainId).then(function (daftar) {
    if (S.profilId !== pemainId) return;
    daftar.forEach(function (x) {
      S.dokProfil[x.JenisDokumenID] = x.dokumen;
      const kartu = $('.kartu-dokumen[data-jenis="' + x.JenisDokumenID + '"]');
      if (!kartu) return;
      const st = x.dokumen ? x.dokumen.StatusVerifikasi : 'Belum Ada';
      kartu.insertAdjacentHTML('afterbegin', '<span class="kd-status status-dok ' + kelasStatusDok(st) + '">' + esc(st) + '</span>');
    });
  }).catch(function () { /* pengguna tanpa izin dokumen: kartu tetap terkunci */ });
}

function klikKartuDokumen(jenisId) {
  if (!S.token) {
    $('#info-teks').textContent = 'Dokumen ini privat, silakan login sebagai Admin/Pengurus.';
    bukaModal('modal-info');
    return;
  }
  const dok = S.dokProfil[jenisId];
  if (dok) bukaViewer(dok.ID);
  else toast('Dokumen belum diunggah. Kelola di menu Dokumen Pemain.', 'info');
}
// ===== AKHIR BLOK: H3_PROFIL_PEMAIN =====


// ===== BLOK: H4_GALERI =====
function renderGaleri() {
  $$('.tab-link').forEach(function (b) {
    const aktif = b.dataset.tipe === S.galeriTipe;
    b.classList.toggle('aktif', aktif);
    b.setAttribute('aria-selected', aktif ? 'true' : 'false');
  });
  const isi = S.publik.galeri.filter(function (g) { return g.Tipe === S.galeriTipe; });
  $('#galeri-grid').innerHTML = isi.length ? isi.slice(0, S.galeriBatas).map(kartuGaleri).join('') : '<p class="teks-kosong">Belum ada data</p>';
  $('#btn-muat-galeri').hidden = isi.length <= S.galeriBatas;
  amati($('#galeri-grid'));
}
// ===== AKHIR BLOK: H4_GALERI =====


// ===== BLOK: H5_PRESTASI =====
function renderPrestasi() {
  const d = S.publik.prestasi;
  $('#prestasi-grid').innerHTML = d.length ? d.map(function (p) {
    return '<article class="kartu-prestasi animasi-muncul"><h3 class="kpr-peringkat">' + esc(p.Peringkat) + '</h3>' +
      '<div class="kpr-gambar">' + gambar(p.GambarTrofi, p.Peringkat + ' - ' + p.NamaKejuaraan, '', 'prestasi') + '</div>' +
      '<p class="kpr-nama">' + esc(p.NamaKejuaraan) + '</p>' + (p.Tahun ? '<p class="kpr-tahun">' + esc(p.Tahun) + '</p>' : '') + '</article>';
  }).join('') : '<p class="teks-kosong">Belum ada data prestasi</p>';
  amati($('#prestasi-grid'));
}
// ===== AKHIR BLOK: H5_PRESTASI =====


// ===== BLOK: H6_KONTAK =====
// Google reCAPTCHA v2 dipakai bila Admin sudah mengisi Site Key + Secret Key;
// selain itu memakai captcha bawaan (kode dari server).
function siapkanCaptchaKontak() {
  const site = S.publik && S.publik.recaptchaSiteKey;
  $('#recaptcha-wadah').hidden = !site;
  $('#captcha-bawaan').hidden = !!site;
  if (!site) { muatCaptchaKontak(); return; }
  if (S.recaptchaWidget !== undefined && S.recaptchaKey === site) { window.grecaptcha.reset(S.recaptchaWidget); return; }
  muatRecaptcha().then(function () {
    if (S.recaptchaWidget !== undefined && S.recaptchaKey === site) return;
    $('#recaptcha-wadah').innerHTML = '';
    S.recaptchaKey = site;
    S.recaptchaWidget = window.grecaptcha.render('recaptcha-wadah', {
      sitekey: site,
      'expired-callback': function () { toast('Verifikasi CAPTCHA kedaluwarsa. Silakan centang ulang.', 'info'); }
    });
  }).catch(function (err) {
    gagal(err);
    $('#recaptcha-wadah').hidden = true;
  });
}

function muatRecaptcha() {
  if (window.grecaptcha && window.grecaptcha.render) return Promise.resolve();
  if (S.janjiRecaptcha) return S.janjiRecaptcha;
  S.janjiRecaptcha = new Promise(function (resolve, reject) {
    window.recaptchaSiap = function () { resolve(); };
    const sc = document.createElement('script');
    sc.src = 'https://www.google.com/recaptcha/api.js?onload=recaptchaSiap&render=explicit&hl=id';
    sc.async = true;
    sc.onerror = function () { S.janjiRecaptcha = null; reject(new Error('Google reCAPTCHA gagal dimuat. Periksa koneksi internet.')); };
    document.head.appendChild(sc);
  });
  return S.janjiRecaptcha;
}

function muatCaptchaKontak() {
  const kotak = $('#kontak-captcha-gambar');
  kotak.innerHTML = '<span class="teks-memuat">Memuat...</span>';
  $('#kontak-captcha-kode').value = '';
  panggil('buatCaptcha').then(function (c) {
    S.kontakCaptchaId = c.id;
    kotak.innerHTML = c.svg;
  }).catch(function (err) { kotak.innerHTML = '<span class="teks-gagal">Gagal</span>'; gagal(err); });
}

function resetCaptchaKontak() {
  if (S.publik && S.publik.recaptchaSiteKey) { if (window.grecaptcha && S.recaptchaWidget !== undefined) window.grecaptcha.reset(S.recaptchaWidget); }
  else muatCaptchaKontak();
}

function kirimKontak(e) {
  e.preventDefault();
  const form = e.target;
  if (!cekWajib(form)) return;
  const data = Object.fromEntries(new FormData(form));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.Email)) { form.Email.classList.add('salah'); toast('Alamat email tidak valid.', 'gagal'); return; }
  if (S.publik && S.publik.recaptchaSiteKey) {
    data.captchaToken = (window.grecaptcha && S.recaptchaWidget !== undefined) ? window.grecaptcha.getResponse(S.recaptchaWidget) : '';
    if (!data.captchaToken) { toast('Silakan centang "I\'m not a robot" terlebih dahulu.', 'gagal'); return; }
  } else {
    data.captchaId = S.kontakCaptchaId || '';
    data.captchaKode = $('#kontak-captcha-kode').value.trim();
    if (!data.captchaKode) { $('#kontak-captcha-kode').classList.add('salah'); toast('Kode captcha wajib diisi.', 'gagal'); return; }
  }
  const btn = $('#btn-kirim-pesan');
  tombolMemuat(btn, true);
  panggil('kirimPesan', data).then(function () {
    form.reset();
    toast('Pesan terkirim. Terima kasih!', 'sukses');
  }).catch(gagal).finally(function () { tombolMemuat(btn, false); resetCaptchaKontak(); });
}
// ===== AKHIR BLOK: H6_KONTAK =====


// ===== BLOK: LOGIN =====

function kirimLogin(e) {
  e.preventDefault();
  const u = $('#login-username').value.trim();
  const p = $('#login-password').value;
  if (!u || !p) { toast('Username dan password wajib diisi.', 'gagal'); return; }
  const btn = $('#btn-login');
  tombolMemuat(btn, true);
  panggil('login', u, p).then(function (hasil) {
    S.token = hasil.token;
    S.pengguna = hasil.pengguna;
    simpanSesi(hasil.token);
    $('#form-login').reset();
    perbaruiNavLogin();
    toast('Selamat datang, ' + hasil.pengguna.NamaLengkap + '.', 'sukses');
    let lanjut = '';
    try { lanjut = sessionStorage.getItem('astiLanjut') || ''; sessionStorage.removeItem('astiLanjut'); } catch (er) { lanjut = ''; }
    pergi(lanjut && !hasil.pengguna.harusGantiPassword ? lanjut : 'admin/m1');
  }).catch(function (err) { gagal(err); })
    .finally(function () { tombolMemuat(btn, false); });
}

function lihatPassword() {
  const inp = $('#login-password');
  const tampil = inp.type === 'password';
  inp.type = tampil ? 'text' : 'password';
  $('#btn-lihat-pw use').setAttribute('href', tampil ? '#i-mata' : '#i-mata-tutup');
  $('#btn-lihat-pw').setAttribute('aria-label', tampil ? 'Sembunyikan password' : 'Tampilkan password');
}
// ===== AKHIR BLOK: LOGIN =====


// ===== BLOK: ADMIN_CORE =====
const INFO_TABEL = {
  SliderBerita: { form: 'slider', hapus: 'hapusSlider', menu: 'm2', label: 'slide' },
  Jadwal: { form: 'jadwal', hapus: 'hapusJadwal', menu: 'm3', label: 'jadwal' },
  Pemain: { form: 'pemain', hapus: 'hapusPemain', menu: 'm4', label: 'pemain', ekstra: ' Dokumen privat dan penghargaan pemain ini juga akan dihapus.' },
  JenisDokumen: { form: 'jenis', hapus: 'hapusJenisDokumen', menu: 'm5', label: 'jenis dokumen' },
  SorotanPertandingan: { form: 'sorotan', hapus: 'hapusSorotan', menu: 'm6', label: 'sorotan', ekstra: ' Semua penghargaan di sorotan ini juga akan dihapus.' },
  PenghargaanPemain: { form: 'penghargaan', hapus: 'hapusPenghargaan', menu: 'm6', label: 'penghargaan' },
  Galeri: { form: 'galeri', hapus: 'hapusGaleri', menu: 'm7', label: 'item galeri' },
  Prestasi: { form: 'prestasi', hapus: 'hapusPrestasi', menu: 'm8', label: 'prestasi' },
  Sponsor: { form: 'sponsor', hapus: 'hapusSponsor', menu: 'm9', label: 'sponsor' },
  PesanKontak: { hapus: 'hapusPesan', menu: 'm10', label: 'pesan' },
  Pengguna: { form: 'pengguna', hapus: 'hapusPengguna', menu: 'm12', label: 'akun', ekstra: ' Pengguna ini tidak akan bisa login lagi.' },
  SuratIzin: { form: 'surat', hapus: 'hapusSurat', menu: 'm13', label: 'surat' },
  BazarMenu: { form: 'menubazar', hapus: 'hapusMenuBazar', menu: 'm14', label: 'menu', ekstra: ' Transaksi lama tetap tersimpan.' },
  BazarKupon: { form: 'menubazar', hapus: 'hapusKupon', menu: 'm14', label: 'transaksi kupon', ekstra: ' Penjualan kupon ini akan dikeluarkan dari rekap.' }
};

const JUDUL_FORM = {
  slider: 'Slide', jadwal: 'Jadwal', pemain: 'Pemain', jenis: 'Jenis Dokumen', sorotan: 'Sorotan',
  penghargaan: 'Penghargaan', galeri: 'Item Galeri', prestasi: 'Prestasi', sponsor: 'Sponsor', pengguna: 'Akun', surat: 'Surat Izin', menubazar: 'Menu Bazar'
};

const BAWAAN_FORM = {
  slider: { Aktif: 'Ya' }, jadwal: { Status: 'Akan Datang' },
  pemain: { LabelAkademi: 'ASTI AKADEMI MALUT', TimUtama: 'Tidak', Status: 'Aktif', Posisi: 'Goalkeepers' },
  jenis: { Aktif: 'Ya' }, sorotan: { Aktif: 'Ya' }, menubazar: { Aktif: 'Ya' }, galeri: { Aktif: 'Ya', Tipe: 'Photo' },
  sponsor: { Aktif: 'Ya' }, prestasi: { Peringkat: 'Juara 1' }, pengguna: { Role: 'Pengurus', Status: 'Aktif' }
};

function masukAdmin(menu) {
  if (!S.token) { pergi('login', true); return; }
  $('#situs').hidden = true;
  $('#area-admin').hidden = false;
  document.documentElement.classList.add('mode-admin');
  if (S.pengguna && S.pilihan) { tampilMenu(menu); return; }
  panggil('muatAwal').then(function (d) {
    S.pengguna = d.pengguna;
    S.pilihan = d.pilihan;
    S.maksMB = d.maksFileMB || 5;
    S.dashboard = d.dashboard;
    isiPilihan();
    terapkanPeran();
    if (d.pengguna.harusGantiPassword) bukaGantiPw(true);
    tampilMenu(menu);
  }).catch(gagal);
}

// Urutan kosong = paling akhir.
function nilaiUrutan(x) {
  const u = String(x.Urutan === undefined || x.Urutan === null ? '' : x.Urutan).trim();
  return u === '' || isNaN(Number(u)) ? 1e9 : Number(u);
}

// Cadangan pilihan bila server belum diperbarui (agar dropdown tidak kosong).
const PILIHAN_CADANGAN = { TimUtama: ['Ya', 'Tidak', 'Pinjaman'], YaTidak: ['Ya', 'Tidak'] };

function isiPilihan() {
  $$('select[data-pilihan]').forEach(function (sel) {
    const opsi = S.pilihan[sel.dataset.pilihan] || PILIHAN_CADANGAN[sel.dataset.pilihan] || [];
    const semua = sel.dataset.semua ? '<option value="">' + esc(sel.dataset.semua) + '</option>' : '';
    sel.innerHTML = semua + opsi.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + '</option>'; }).join('');
  });
}

function terapkanPeran() {
  const p = S.pengguna;
  document.body.classList.toggle('peran-pengurus', p.Role !== 'Admin');
  $$('.admin-link[data-role]').forEach(function (a) { a.hidden = a.dataset.role !== p.Role; });
  $('#admin-nama').textContent = p.NamaLengkap;
  $('#admin-role').textContent = p.Role;
}

function bolehMenu(menu) {
  const a = $('.admin-link[data-menu="' + menu + '"]');
  return !!a && !a.hidden;
}

function tampilMenu(menu) {
  if (!bolehMenu(menu)) menu = 'm1';
  if (S.wajibGantiPw) return;
  $$('.menu').forEach(function (s) { s.hidden = s.id !== menu; });
  $$('.admin-link').forEach(function (a) { a.classList.toggle('aktif', a.dataset.menu === menu); });
  const sec = document.getElementById(menu);
  $('#admin-judul').textContent = sec.dataset.judul || '';
  window.scrollTo(0, 0);
  muatMenu(menu, false);
}

function barisMemuat(id, kolom) {
  const el = document.getElementById(id);
  const baris = '<div class="k-tbaris"><span class="k k-thumb"></span><span class="k k-baris"></span><span class="k k-baris k-pendek"></span></div>';
  if (el) el.innerHTML = '<tr><td colspan="' + kolom + '"><div class="teks-memuat kerangka kerangka-tabel" role="status" aria-label="Memuat">' + baris + baris + baris + baris + '</div></td></tr>';
}

function muatTabel(tabel, paksa) {
  if (S.data[tabel] && !paksa) return Promise.resolve(S.data[tabel]);
  return panggil('ambilData', tabel).then(function (rows) { S.data[tabel] = rows; return rows; });
}

function muatMenu(menu, paksa) {
  const render = RENDER_MENU[menu];
  let janji;
  if (menu === 'm1') janji = muatDashboard(paksa);
  else if (menu === 'm2') { if (paksa || !S.data.SliderBerita) barisMemuat('tabel-m2', 6); janji = muatTabel('SliderBerita', paksa); }
  else if (menu === 'm3') { if (paksa || !S.data.Jadwal) barisMemuat('tabel-m3', 6); janji = muatTabel('Jadwal', paksa); }
  else if (menu === 'm4') { if (paksa || !S.data.Pemain) barisMemuat('tabel-m4', 9); janji = muatTabel('Pemain', paksa); }
  else if (menu === 'm5') {
    if (paksa || !S.data.matriks) { barisMemuat('tabel-jenis', 4); barisMemuat('matriks-badan', 2); }
    janji = (S.data.matriks && !paksa) ? Promise.resolve() : panggil('matriksDokumen').then(function (d) { S.data.matriks = d; });
  }
  else if (menu === 'm6') {
    if (paksa || !S.data.SorotanPertandingan) { barisMemuat('tabel-sorotan', 4); barisMemuat('tabel-penghargaan', 6); }
    janji = Promise.all([muatTabel('SorotanPertandingan', paksa), muatTabel('PenghargaanPemain', paksa), muatTabel('Pemain', paksa)]);
  }
  else if (menu === 'm7') { if (paksa || !S.data.Galeri) barisMemuat('tabel-m7', 6); janji = muatTabel('Galeri', paksa); }
  else if (menu === 'm8') { if (paksa || !S.data.Prestasi) barisMemuat('tabel-m8', 6); janji = muatTabel('Prestasi', paksa); }
  else if (menu === 'm9') { if (paksa || !S.data.Sponsor) barisMemuat('tabel-m9', 6); janji = muatTabel('Sponsor', paksa); }
  else if (menu === 'm10') { if (paksa || !S.data.PesanKontak) barisMemuat('tabel-m10', 6); janji = muatTabel('PesanKontak', paksa); }
  else if (menu === 'm11') janji = (S.data.pengaturan && !paksa) ? Promise.resolve() : panggil('ambilPengaturan').then(function (d) { S.data.pengaturan = d; });
  else if (menu === 'm13') {
    if (paksa || !S.data.SuratIzin) barisMemuat('tabel-m13', 6);
    janji = Promise.all([muatTabel('SuratIzin', paksa), muatTabel('Pemain', false), muatTandaTangan(paksa)]);
  }
  else if (menu === 'm14') {
    if (paksa || !S.data.BazarKupon) { barisMemuat('tabel-bz-kupon', 6); barisMemuat('tabel-bz-rekap', 4); }
    const status = (S.bzStatus && !paksa) ? Promise.resolve() : panggil('statusBazar').then(function (d) { S.bzStatus = d; });
    janji = status.then(function () { return Promise.all([muatTabel('BazarMenu', paksa), muatTabel('BazarKupon', paksa)]); });
  }
  else if (menu === 'm12') {
    if (paksa || !S.data.Pengguna) barisMemuat('tabel-m12', 5);
    janji = (S.data.Pengguna && !paksa) ? Promise.resolve() : panggil('daftarPengguna').then(function (d) { S.data.Pengguna = d; });
  }
  return Promise.resolve(janji).then(function () { if (render) render(); }).catch(function (e) {
    $$('#' + menu + ' .teks-memuat').forEach(function (el) { el.className = 'teks-gagal'; el.textContent = 'Gagal memuat: ' + e.message; });
    gagal(e);
  });
}

function sel(label, isi, kelas) { return '<td data-label="' + esc(label) + '"' + (kelas ? ' class="' + kelas + '"' : '') + '>' + isi + '</td>'; }
function tdKosong(kolom, teks) { return '<tr><td colspan="' + kolom + '"><p class="teks-kosong">' + esc(teks || 'Belum ada data') + '</p></td></tr>'; }
function thumb(url) { const u = urlAman(url); return u ? '<img class="thumb" src="' + esc(u) + '" alt="" loading="lazy">' : '<span class="thumb-kosong">' + ikon('i-gambar') + '</span>'; }
function badgeYa(v) { return '<span class="badge-status ' + (v === 'Ya' || v === 'Aktif' ? 'badge-ya' : 'badge-tidak') + '">' + esc(v || '-') + '</span>'; }
function tombolAksi(tabel, id, opsi) {
  opsi = opsi || {};
  const kelas = opsi.adminSaja ? ' admin-saja' : '';
  let h = '<div class="aksi-tabel' + kelas + '">';
  (opsi.ekstra || []).forEach(function (x) { h += '<button class="tombol-ikon-kecil" type="button" data-aksi="' + x.aksi + '" data-tabel="' + tabel + '" data-id="' + esc(id) + '" title="' + esc(x.judul) + '" aria-label="' + esc(x.judul) + '">' + ikon(x.ikon) + '</button>'; });
  if (!opsi.tanpaUbah) h += '<button class="tombol-ikon-kecil" type="button" data-aksi="ubah" data-tabel="' + tabel + '" data-id="' + esc(id) + '" title="Ubah" aria-label="Ubah">' + ikon('i-ubah') + '</button>';
  if (!opsi.tanpaHapus) h += '<button class="tombol-ikon-kecil bahaya" type="button" data-aksi="hapus" data-tabel="' + tabel + '" data-id="' + esc(id) + '" title="Hapus" aria-label="Hapus">' + ikon('i-hapus') + '</button>';
  return h + '</div>';
}
function cocokCari(teks, q) { return !q || String(teks).toLowerCase().indexOf(q.toLowerCase()) !== -1; }
function tandaiKotor() { S.publikKotor = true; S.dashboardKotor = true; }
// ===== AKHIR BLOK: ADMIN_CORE =====


// ===== BLOK: FORM_ADMIN =====
function cekWajib(form) {
  let ok = true;
  $$('[required]', form).forEach(function (el) {
    const kosong = !String(el.value || '').trim();
    el.classList.toggle('salah', kosong);
    if (kosong && ok) {
      ok = false;
      const label = el.closest('.field') ? el.closest('.field').querySelector('.field-label') : null;
      toast((label ? label.textContent.replace(/\*.*$/, '').trim() : 'Kolom') + ' wajib diisi.', 'gagal');
      el.focus();
    }
  });
  return ok;
}

function bukaForm(nama, baris) {
  const form = document.getElementById('form-' + nama);
  $$('#modal-form .form-admin').forEach(function (f) { f.hidden = f !== form; });
  form.reset();
  $$('.salah', form).forEach(function (el) { el.classList.remove('salah'); });
  if (nama === 'penghargaan') isiPilihanPenghargaan();
  const nilai = Object.assign({}, baris ? {} : (BAWAAN_FORM[nama] || {}), baris || {});
  if (nama === 'penghargaan' && !baris) nilai.SorotanID = $('#filter-sorotan').value;
  $$('[name]', form).forEach(function (el) { el.value = nilai[el.name] !== undefined ? nilai[el.name] : ''; });
  $$('.field-gambar', form).forEach(function (f) { pratinjau(f, nilai[f.dataset.kolom]); });
  if (nama === 'galeri') aturFieldVideo();
  if (nama === 'pengguna') {
    $('#field-password-baru').hidden = !!baris;
    form.Password.required = !baris;
    form.Username.readOnly = false;
  }
  $('#modal-form-judul').textContent = (baris ? 'Ubah ' : 'Tambah ') + (JUDUL_FORM[nama] || '');
  if (nama === 'pemain') aturFieldOfficial();
  if (nama === 'surat') siapkanFormSurat(baris);
  bukaModal('modal-form');
}

// Form Pemain: Posisi "Coach & Officials" menyederhanakan isian menjadi
// Nama Lengkap, Nama Panggilan, Jabatan, dan Upload Foto.
function aturFieldOfficial() {
  const form = $('#form-pemain');
  const official = form.Posisi.value === POSISI_OFFICIAL;
  form.classList.toggle('mode-official', official);
  $$('.khusus-pemain', form).forEach(function (el) { el.hidden = official; });
  $$('.khusus-official', form).forEach(function (el) { el.hidden = !official; });
  form.NomorPunggung.required = !official;
  form.Jabatan.required = official;
  $('#label-foto-pemain').textContent = official ? 'Upload Foto' : 'Foto Kartu (halaman Tim)';
  $('#modal-form-judul').textContent = $('#modal-form-judul').textContent.replace(/(Pemain|Coach & Official)$/, official ? 'Coach & Official' : 'Pemain');
}

function aturFieldVideo() {
  const form = $('#form-galeri');
  const tipe = form.Tipe.value;
  const video = tipe === 'Video', wallpaper = tipe === 'Wallpaper';
  $('#field-link-video').hidden = !(video || wallpaper);
  $('#input-link-video').required = video;
  $('#label-link-galeri').textContent = video
    ? 'Link Video * (YouTube, Google Drive, atau file .mp4)'
    : 'URL Download (link file JPG di Google Drive)';
  $('#input-link-video').placeholder = video ? 'https://www.youtube.com/watch?v=...' : 'https://drive.google.com/file/d/.../view';
  $('#label-thumbnail-galeri').textContent = wallpaper ? 'Upload Wallpaper (JPG)' : 'Thumbnail';
  $('#file-thumbnail-galeri').accept = wallpaper ? 'image/jpeg' : 'image/png,image/jpeg,image/webp';
  if (!video && !wallpaper) $('#input-link-video').value = '';
}

function pratinjau(field, url) {
  const img = $('.pratinjau-gambar img', field);
  const u = urlAman(url) || (String(url || '').indexOf('blob:') === 0 ? url : '');
  img.hidden = !u;
  if (u) img.src = u; else img.removeAttribute('src');
}

// ===== BLOK: KOMPRES_UNGGAH =====
// File di atas batas (5 MB) otomatis dikompres di browser sebelum diunggah.
// PDF: tiap halaman dirender ulang sebagai gambar JPEG lalu disusun kembali menjadi PDF
// (kualitas diturunkan bertahap sampai ukurannya <= batas). File di bawah batas tidak diubah.
const SKRIP_PDFLIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
function batasUnggah() { return (S.maksMB || 5) * 1024 * 1024; }
function ukuranMB(b) { return (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'; }
function gantiEkstensi(n, ext) { return String(n || 'file').replace(/\.[^.]+$/, '') + '.' + ext; }

async function kompresBilaPerlu(file, lapor) {
  const maks = batasUnggah();
  if (!file || file.size <= maks) return file;
  if (file.type === 'application/pdf') return kompresPdf(file, maks, lapor);
  if (/^image\/(jpeg|png|webp)$/.test(file.type)) return kompresGambar(file, maks, lapor);
  return file;
}

async function kompresGambar(file, maks, lapor) {
  if (lapor) lapor('Mengompres gambar...');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise(function (ok, tolak) {
      const i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = function () { tolak(new Error('Gambar tidak bisa dibaca untuk dikompres.')); };
      i.src = url;
    });
    const png = file.type === 'image/png';
    const tipe = png ? 'image/png' : 'image/jpeg';
    const tahap = [[3200, 0.85], [2600, 0.8], [2200, 0.75], [1800, 0.7], [1400, 0.65], [1100, 0.6]];
    for (const t of tahap) {
      const s = Math.min(1, t[0] / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d');
      if (!png) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise(function (ok) { c.toBlob(ok, tipe, t[1]); });
      if (blob && blob.size <= maks) return new File([blob], gantiEkstensi(file.name, png ? 'png' : 'jpg'), { type: tipe });
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error('Gambar masih lebih dari ' + (S.maksMB || 5) + ' MB setelah dikompres. Gunakan gambar yang lebih kecil.');
}

async function kompresPdf(file, maks, lapor) {
  if (lapor) lapor('Menyiapkan kompres PDF...');
  const lib = await muatPdfJs();
  await muatSkrip(SKRIP_PDFLIB);
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const n = doc.numPages;
    const tahap = [[150, 0.8], [120, 0.72], [100, 0.65], [85, 0.58], [72, 0.5]];
    for (let k = 0; k < tahap.length; k++) {
      const dpi = tahap[k][0], kualitas = tahap[k][1];
      const pdf = await window.PDFLib.PDFDocument.create();
      for (let i = 1; i <= n; i++) {
        if (lapor) lapor('Mengompres PDF ' + i + '/' + n + (k ? ' (tahap ' + (k + 1) + ')' : '') + '...');
        const hal = await doc.getPage(i);
        const v1 = hal.getViewport({ scale: 1 });
        const vp = hal.getViewport({ scale: dpi / 72 });
        const c = document.createElement('canvas');
        c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const g = c.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
        await hal.render({ canvasContext: g, canvas: c, viewport: vp }).promise;
        if (k === 0 && kanvasKosong(c)) {
          throw new Error('PDF ini tidak bisa dikompres otomatis (halaman ' + i + ' terbaca kosong di browser). Perkecil file dengan aplikasi lain, misalnya ilovepdf.com, lalu unggah lagi.');
        }
        const jpg = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', kualitas); });
        const gambar = await pdf.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
        const halBaru = pdf.addPage([v1.width, v1.height]);
        halBaru.drawImage(gambar, { x: 0, y: 0, width: v1.width, height: v1.height });
        c.width = c.height = 0;
      }
      const blob = new Blob([await pdf.save()], { type: 'application/pdf' });
      if (blob.size <= maks) return new File([blob], file.name, { type: 'application/pdf' });
    }
  } finally { try { await doc.destroy(); } catch (e) { /* abaikan */ } }
  throw new Error('PDF masih lebih dari ' + (S.maksMB || 5) + ' MB setelah dikompres. Kurangi jumlah halamannya lalu unggah lagi.');
}
// ===== AKHIR BLOK: KOMPRES_UNGGAH =====

function bacaFile(file) {
  return new Promise(function (resolve, reject) {
    if (file.size > S.maksMB * 1024 * 1024) { reject(new Error('Ukuran file maksimal ' + S.maksMB + ' MB.')); return; }
    const r = new FileReader();
    r.onload = function () { resolve({ nama: file.name, mime: file.type, base64: String(r.result).split(',')[1] || '' }); };
    r.onerror = function () { reject(new Error('File gagal dibaca.')); };
    r.readAsDataURL(file);
  });
}

function upsert(tabel, baris) {
  const arr = S.data[tabel] || (S.data[tabel] = []);
  const i = arr.findIndex(function (r) { return r.ID === baris.ID; });
  if (i >= 0) arr[i] = Object.assign({}, arr[i], baris); else arr.push(baris);
}

async function simpanForm(e) {
  e.preventDefault();
  const form = e.target;
  if (!cekWajib(form)) return;
  const btn = $('button[type="submit"]', form);
  const labelAsli = btn.innerHTML;
  tombolMemuat(btn, true);
  try {
    if (form.id === 'form-pengguna') await simpanPenggunaForm(form);
    else if (form.id === 'form-reset') await simpanResetForm(form);
    else {
      const tabel = form.dataset.tabel;
      const data = Object.fromEntries(new FormData(form));
      if (tabel === 'Galeri' && data.Tipe !== 'Video' && data.Tipe !== 'Wallpaper') data.LinkURL = '';
      if (tabel === 'Galeri' && data.Tipe === 'Wallpaper') {
        const fw = $('#file-thumbnail-galeri').files[0];
        if (fw && fw.type !== 'image/jpeg') throw new Error('Upload Wallpaper harus berupa file JPG.');
        if (!fw && !data.Thumbnail && !data.LinkURL) throw new Error('Isi Upload Wallpaper (JPG) atau URL Download.');
      }
      if (tabel === 'Galeri' && data.Tipe === 'Video' && !embedVideo(data.LinkURL)) throw new Error('Link Video harus link YouTube, Google Drive, atau file .mp4/.webm.');
      const files = {};
      for (const inp of $$('.input-file[data-file]', form)) {
        if (inp.files && inp.files[0]) files[inp.dataset.file] = await bacaFile(await kompresBilaPerlu(inp.files[0], function (t) { btn.textContent = t; }));
      }
      const hasil = await panggil(form.dataset.fungsi, data, Object.keys(files).length ? files : null);
      if (tabel === 'JenisDokumen') S.data.matriks = null;
      else if (tabel === 'SorotanPertandingan' && hasil.Aktif === 'Ya') {
        (S.data.SorotanPertandingan || []).forEach(function (s) { if (s.ID !== hasil.ID) s.Aktif = 'Tidak'; });
        upsert(tabel, hasil);
      } else upsert(tabel, hasil);
      if (tabel === 'Pemain') { S.data.matriks = null; S.buku = null; }
      tandaiKotor();
      tutupModal('modal-form');
      toast('Data berhasil disimpan.', 'sukses');
      muatMenu(form.dataset.menu, false);
    }
  } catch (err) { gagal(err); }
  finally { btn.innerHTML = labelAsli; tombolMemuat(btn, false); }
}

async function hapusData(tabel, id) {
  const info = INFO_TABEL[tabel];
  const ok = await konfirmasi('Hapus ' + info.label + ' ini?' + (info.ekstra || '') + ' Tindakan ini tidak bisa dibatalkan.');
  if (!ok) return;
  try {
    await panggil(info.hapus, id);
    S.data[tabel] = (S.data[tabel] || []).filter(function (r) { return r.ID !== id; });
    if (tabel === 'Pemain') { S.data.matriks = null; S.data.PenghargaanPemain = null; S.buku = null; }
    if (tabel === 'SorotanPertandingan') S.data.PenghargaanPemain = (S.data.PenghargaanPemain || []).filter(function (x) { return x.SorotanID !== id; });
    if (tabel === 'JenisDokumen') S.data.matriks = null;
    tandaiKotor();
    toast('Data berhasil dihapus.', 'sukses');
    muatMenu(info.menu, false);
  } catch (err) { gagal(err); }
}

function cariBaris(tabel, id) {
  if (tabel === 'JenisDokumen') return (S.data.matriks ? S.data.matriks.jenis : []).find(function (r) { return r.ID === id; });
  return (S.data[tabel] || []).find(function (r) { return r.ID === id; });
}

function klikAksi(e) {
  const b = e.target.closest('[data-aksi]');
  if (!b) return;
  const aksi = b.dataset.aksi, tabel = b.dataset.tabel, id = b.dataset.id;
  if (aksi === 'ubah') { const r = cariBaris(tabel, id); if (r) bukaForm(INFO_TABEL[tabel].form, r); }
  else if (aksi === 'hapus') hapusData(tabel, id);
  else if (aksi === 'baca') bacaPesan(id);
  else if (aksi === 'tandai') tandaiPesan(id, b.dataset.status);
  else if (aksi === 'reset') bukaReset(id);
  else if (aksi === 'ubahkupon') bukaKuponUbah(id);
  else if (aksi === 'dok') bukaModalDokumen(b.dataset.pemain, b.dataset.jenis);
}
// ===== AKHIR BLOK: FORM_ADMIN =====


// ===== BLOK: M1_DASHBOARD =====
function muatDashboard(paksa) {
  if (S.dashboard && !paksa && !S.dashboardKotor) return Promise.resolve();
  return panggil('dashboard').then(function (d) { S.dashboard = d; S.dashboardKotor = false; });
}

function muatChart() {
  if (window.Chart) return Promise.resolve();
  if (S.janjiChart) return S.janjiChart;
  S.janjiChart = new Promise(function (resolve, reject) {
    const s = document.createElement('script');
    s.src = URL_CHART;
    s.onload = resolve;
    s.onerror = function () { S.janjiChart = null; reject(new Error('Grafik gagal dimuat. Periksa koneksi internet.')); };
    document.head.appendChild(s);
  });
  return S.janjiChart;
}

function renderM1() {
  const d = S.dashboard;
  if (!d) return;
  $('#d-pemain').textContent = d.kartu.pemainAktif;
  $('#d-jadwal').textContent = d.kartu.jadwalMendatang;
  $('#d-dokumen').textContent = d.kartu.dokumenBelumVerifikasi;
  $('#d-pesan').textContent = d.kartu.pesanBaru;
  $('#d-belum-total').textContent = d.dokumenBelumLengkap.total;
  $('#d-tanpalink-total').textContent = d.tanpaLink.total;
  $('#d-belum').innerHTML = d.dokumenBelumLengkap.daftar.length ? d.dokumenBelumLengkap.daftar.map(function (p) {
    return '<li><span class="dr-utama">#' + esc(p.NomorPunggung) + ' ' + esc(p.NamaLengkap) + '</span><span class="dr-sub">Belum ada: ' + esc(p.Kurang) + '</span></li>';
  }).join('') : '<li><span class="dr-sub">Semua dokumen lengkap</span></li>';
  $('#d-tanpalink').innerHTML = d.tanpaLink.daftar.length ? d.tanpaLink.daftar.map(function (p) {
    return '<li><span class="dr-utama">#' + esc(p.NomorPunggung) + ' ' + esc(p.NamaLengkap) + '</span></li>';
  }).join('') : '<li><span class="dr-sub">Semua pemain sudah punya link</span></li>';
  $('#d-jadwal-dekat').innerHTML = d.jadwalTerdekat.length ? d.jadwalTerdekat.map(function (j) {
    return '<li><span class="dr-utama">' + esc(j.NamaTurnamen) + '</span><span class="dr-sub">' + esc(tglPanjang(j.Tanggal)) + ' • ' + esc(j.Waktu) + ' WIT • ' + esc(j.Lokasi) + '</span></li>';
  }).join('') : '<li><span class="dr-sub">Belum ada jadwal mendatang</span></li>';

  muatChart().then(function () {
    gambarGrafik('posisi', 'bar', d.grafikPosisi, ['#E879B9', '#F4A9D3', '#DB5AA2', '#F9D5E8']);
    gambarGrafik('dokumen', 'doughnut', d.grafikDokumen, ['#1E9E5A', '#D98A00', '#C62828', '#BDB7C4']);
  }).catch(gagal);
}

function gambarGrafik(kunci, jenis, data, warna) {
  if (S.grafik[kunci]) S.grafik[kunci].destroy();
  const cs = getComputedStyle(document.documentElement);
  const warnaTeks = cs.getPropertyValue('--text-redup').trim() || '#6E6878';
  const warnaGaris = cs.getPropertyValue('--garis').trim() || '#ECE7F1';
  const warnaPermukaan = cs.getPropertyValue('--surface').trim() || '#FFFFFF';
  S.grafik[kunci] = new Chart(document.getElementById('grafik-' + kunci), {
    type: jenis,
    data: { labels: data.label, datasets: [{ data: data.nilai, backgroundColor: warna, borderRadius: jenis === 'bar' ? 6 : 0, borderWidth: jenis === 'bar' ? 0 : 3, borderColor: warnaPermukaan }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: jenis !== 'bar', position: 'bottom', labels: { color: warnaTeks, usePointStyle: true, padding: 16, font: { family: 'Montserrat' } } } },
      scales: jenis === 'bar' ? { y: { beginAtZero: true, ticks: { precision: 0, color: warnaTeks }, grid: { color: warnaGaris }, border: { display: false } }, x: { ticks: { color: warnaTeks }, grid: { display: false } } } : {}
    }
  });
}
// ===== AKHIR BLOK: M1_DASHBOARD =====


// ===== BLOK: M2_SLIDER_BERITA =====
function renderM2() {
  const d = S.data.SliderBerita || [];
  $('#tabel-m2').innerHTML = d.length ? d.map(function (r) {
    return '<tr>' + sel('Gambar', thumb(r.Gambar)) + sel('Label', esc(r.LabelKategori || '-')) + sel('Judul', esc(r.Judul)) +
      sel('Urutan', esc(r.Urutan || '-')) + sel('Aktif', badgeYa(r.Aktif)) + sel('', tombolAksi('SliderBerita', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6);
}
// ===== AKHIR BLOK: M2_SLIDER_BERITA =====


// ===== BLOK: M3_JADWAL =====
function renderM3() {
  const d = S.data.Jadwal || [];
  const bulan = [];
  d.forEach(function (j) { const k = String(j.Tanggal).slice(0, 7); if (k && bulan.indexOf(k) === -1) bulan.push(k); });
  bulan.sort().reverse();
  const fb = $('#filter-m3-bulan');
  const pilihBulan = fb.value;
  fb.innerHTML = '<option value="">Semua Bulan</option>' + bulan.map(function (k) { return '<option value="' + k + '">' + esc(namaBulan(k)) + '</option>'; }).join('');
  fb.value = bulan.indexOf(pilihBulan) !== -1 ? pilihBulan : '';

  const q = $('#cari-m3').value.trim(), st = $('#filter-m3-status').value, bl = fb.value;
  const isi = d.filter(function (j) {
    return cocokCari(j.NamaTurnamen + ' ' + j.Lokasi, q) && (!st || j.Status === st) && (!bl || String(j.Tanggal).slice(0, 7) === bl);
  }).sort(function (a, b) { return (b.Tanggal + b.Waktu).localeCompare(a.Tanggal + a.Waktu); });
  const kelas = { 'Akan Datang': 'badge-info', 'Selesai': 'badge-ya', 'Ditunda': 'badge-peringatan' };
  $('#tabel-m3').innerHTML = isi.length ? isi.map(function (r) {
    return '<tr>' + sel('Tanggal', esc(tglPanjang(r.Tanggal))) + sel('Waktu', esc(r.Waktu) + ' WIT') + sel('Turnamen', esc(r.NamaTurnamen)) +
      sel('Lokasi', esc(r.Lokasi)) + sel('Status', '<span class="badge-status ' + (kelas[r.Status] || '') + '">' + esc(r.Status) + '</span>') +
      sel('', tombolAksi('Jadwal', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, d.length ? 'Tidak ada jadwal yang cocok' : 'Belum ada data');
}
// ===== AKHIR BLOK: M3_JADWAL =====


// ===== BLOK: M4_PEMAIN =====
function renderM4() {
  const d = S.data.Pemain || [];
  const q = $('#cari-m4').value.trim(), pos = $('#filter-m4-posisi').value, st = $('#filter-m4-status').value;
  const isi = d.filter(function (p) {
    return cocokCari(p.NamaLengkap + ' ' + p.NamaPanggilan + ' ' + p.NomorPunggung, q) && (!pos || p.Posisi === pos) && (!st || p.Status === st);
  }).sort(function (a, b) { return urutPosisi(a) - urutPosisi(b) || (isOfficial(a) ? urutJabatan(a) - urutJabatan(b) : 0) || nilaiUrutan(a) - nilaiUrutan(b) || String(a.Dibuat || '').localeCompare(String(b.Dibuat || '')); });
  $('#tabel-m4').innerHTML = isi.length ? isi.map(function (p) {
    if (isOfficial(p)) {
      return '<tr class="baris-official">' + sel('Foto', thumb(p.FotoKartu)) + sel('No', '-') +
        sel('Nama', esc(p.NamaLengkap)) + sel('Posisi', esc(p.Jabatan || '-') + '<small class="sub-official">' + esc(POSISI_OFFICIAL) + '</small>') +
        sel('Umur', '-') + sel('Tim Utama', '-') + sel('Link Profil', '-') +
        sel('Status', badgeYa(p.Status)) + sel('', tombolAksi('Pemain', p.ID, { adminSaja: true }), 'kolom-aksi') + '</tr>';
    }
    const link = urlAman(p.LinkProfilEksternal);
    return '<tr>' + sel('Foto', thumb(p.FotoKartu || p.FotoProfil)) + sel('No', '<strong>' + esc(p.NomorPunggung) + '</strong>') +
      sel('Nama', esc(p.NamaLengkap)) + sel('Posisi', esc(p.Posisi)) + sel('Umur', p.Umur ? esc(p.Umur) + ' thn' : '-') +
      sel('Tim Utama', p.TimUtama === 'Pinjaman' ? '<span class="badge-status badge-pinjam">Pinjaman</span>' : badgeYa(p.TimUtama)) +
      sel('Link Profil', link ? '<a class="link-status link-ada" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + ikon('i-tautan') + 'Terisi</a>' : '<span class="link-status link-kosong">Belum diisi</span>') +
      sel('Status', badgeYa(p.Status)) + sel('', tombolAksi('Pemain', p.ID, { adminSaja: true }), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(9, d.length ? 'Tidak ada pemain yang cocok' : 'Belum ada data');
}

function ujiLink() {
  const u = urlAman($('#input-link-profil').value.trim());
  if (!u) { toast('Isi URL yang diawali http:// atau https:// terlebih dahulu.', 'gagal'); return; }
  window.open(u, '_blank', 'noopener');
}
// ===== AKHIR BLOK: M4_PEMAIN =====


// ===== BLOK: M5_DOKUMEN_PEMAIN =====
function kelasStatusDok(st) {
  return { 'Terverifikasi': 'status-ok', 'Belum Diverifikasi': 'status-menunggu', 'Ditolak': 'status-tolak' }[st] || 'status-belum-ada';
}

function renderM5() {
  const m = S.data.matriks;
  if (!m) return;
  $('#tabel-jenis').innerHTML = m.jenis.length ? m.jenis.map(function (j) {
    return '<tr>' + sel('Nama Dokumen', esc(j.NamaDokumen)) + sel('Urutan', esc(j.Urutan || '-')) + sel('Aktif', badgeYa(j.Aktif)) +
      sel('', tombolAksi('JenisDokumen', j.ID), 'kolom-aksi admin-saja') + '</tr>';
  }).join('') : tdKosong(4);

  const jenis = m.jenis.filter(function (j) { return j.Aktif === 'Ya'; });
  $('#matriks-kepala').innerHTML = '<tr><th>Pemain</th>' + jenis.map(function (j) { return '<th>' + esc(j.NamaDokumen) + '</th>'; }).join('') + '</tr>';
  const peta = {};
  m.dokumen.forEach(function (d) { peta[d.PemainID + '|' + d.JenisDokumenID] = d; });
  const pemain = m.pemain.filter(function (p) { return p.Status === 'Aktif'; });
  $('#matriks-badan').innerHTML = pemain.length && jenis.length ? pemain.map(function (p) {
    return '<tr>' + sel('Pemain', '<span class="matriks-nama">#' + esc(p.NomorPunggung) + ' ' + esc(p.NamaLengkap) + '<small>' + esc(p.Posisi) + '</small></span>') +
      jenis.map(function (j) {
        const d = peta[p.ID + '|' + j.ID];
        const st = d ? d.StatusVerifikasi : 'Belum Ada';
        return sel(j.NamaDokumen, '<button class="sel-matriks" type="button" data-aksi="dok" data-pemain="' + esc(p.ID) + '" data-jenis="' + esc(j.ID) + '"><span class="status-dok ' + kelasStatusDok(st) + '">' + esc(st) + '</span></button>');
      }).join('') + '</tr>';
  }).join('') : tdKosong(jenis.length + 1, 'Belum ada pemain aktif atau jenis dokumen aktif');
}

function bukaModalDokumen(pemainId, jenisId) {
  const m = S.data.matriks;
  const p = m.pemain.find(function (x) { return x.ID === pemainId; });
  const j = m.jenis.find(function (x) { return x.ID === jenisId; });
  if (!p || !j) return;
  S.dokAktif = { pemainId: pemainId, jenisId: jenisId };
  isiModalDokumen();
  bukaModal('modal-dokumen');
}

function isiModalDokumen() {
  const a = S.dokAktif, m = S.data.matriks;
  const p = m.pemain.find(function (x) { return x.ID === a.pemainId; });
  const j = m.jenis.find(function (x) { return x.ID === a.jenisId; });
  const d = m.dokumen.find(function (x) { return x.PemainID === a.pemainId && x.JenisDokumenID === a.jenisId; });
  a.dok = d || null;
  $('#dok-judul').textContent = j.NamaDokumen;
  $('#dok-sub').textContent = '#' + p.NomorPunggung + ' ' + p.NamaLengkap + ' • ' + p.Posisi;
  const baris = function (l, v) { return '<div class="info-baris"><span>' + esc(l) + '</span><span>' + esc(v || '-') + '</span></div>'; };
  $('#dok-info').innerHTML = d
    ? baris('Status', d.StatusVerifikasi) + baris('Nama File', d.NamaFile) + baris('Tipe / Ukuran', d.TipeFile + ' • ' + d.UkuranKB + ' KB') +
      baris('Diunggah oleh', d.DiunggahOleh) + baris('Diperbarui', d.DiperbaruiPada) + baris('Diverifikasi oleh', d.DiverifikasiOleh) +
      baris('Tanggal Verifikasi', d.TanggalVerifikasi) + baris('Catatan', d.CatatanVerifikasi)
    : baris('Status', 'Belum Ada');
  $('#btn-dok-lihat').hidden = !d;
  $('#dok-verifikasi').hidden = !d;
  $('#btn-dok-hapus').hidden = !d;
  $('#btn-dok-unggah').innerHTML = ikon('i-unggah') + (d ? ' Ganti File' : ' Unggah');
  $('#dok-catatan').value = d ? (d.CatatanVerifikasi || '') : '';
  $('#dok-file').value = '';
}

function perbaruiDokumen(baru, hapusId) {
  const m = S.data.matriks;
  m.dokumen = m.dokumen.filter(function (x) { return x.ID !== hapusId && !(baru && x.PemainID === baru.PemainID && x.JenisDokumenID === baru.JenisDokumenID); });
  if (baru) m.dokumen.push(baru);
  S.buku = null; // Buku Pemain & lampiran dimuat ulang agar memakai file terbaru
  tandaiKotor();
  renderM5();
  isiModalDokumen();
}

async function unggahDokumen() {
  const inp = $('#dok-file');
  if (!inp.files || !inp.files[0]) { toast('Pilih file dokumen terlebih dahulu.', 'gagal'); return; }
  const btn = $('#btn-dok-unggah');
  const labelAsli = btn.innerHTML;
  tombolMemuat(btn, true);
  try {
    const asli = inp.files[0];
    const kecil = await kompresBilaPerlu(asli, function (t) { btn.textContent = t; });
    if (kecil !== asli) toast('File dikompres dari ' + ukuranMB(asli.size) + ' menjadi ' + ukuranMB(kecil.size) + '.', 'info');
    btn.textContent = 'Mengunggah...';
    const file = await bacaFile(kecil);
    const hasil = await panggil('unggahDokumen', S.dokAktif.pemainId, S.dokAktif.jenisId, file);
    perbaruiDokumen(hasil);
    toast('Dokumen berhasil diunggah: ' + hasil.NamaFile + ' (' + hasil.UkuranKB + ' KB). Status kembali menjadi Belum Diverifikasi.', 'sukses');
  } catch (err) { gagal(err); }
  finally { btn.innerHTML = labelAsli; tombolMemuat(btn, false); }
}

async function verifikasiDokumen(status) {
  const d = S.dokAktif && S.dokAktif.dok;
  if (!d) return;
  const catatan = $('#dok-catatan').value.trim();
  if (status === 'Ditolak' && !catatan) { $('#dok-catatan').classList.add('salah'); toast('Catatan wajib diisi saat dokumen ditolak.', 'gagal'); return; }
  $('#dok-catatan').classList.remove('salah');
  const btn = status === 'Ditolak' ? $('#btn-dok-tolak') : $('#btn-dok-setujui');
  tombolMemuat(btn, true);
  try {
    const hasil = await panggil('verifikasiDokumen', d.ID, status, catatan);
    perbaruiDokumen(hasil);
    toast(status === 'Ditolak' ? 'Dokumen ditandai ditolak.' : 'Dokumen terverifikasi.', 'sukses');
  } catch (err) { gagal(err); }
  finally { tombolMemuat(btn, false); }
}

async function hapusDokumen() {
  const d = S.dokAktif && S.dokAktif.dok;
  if (!d) return;
  if (!await konfirmasi('Hapus file dokumen ini secara permanen?')) return;
  try {
    await panggil('hapusDokumen', d.ID);
    perbaruiDokumen(null, d.ID);
    toast('Dokumen dihapus.', 'sukses');
  } catch (err) { gagal(err); }
}

async function bukaViewer(dokId) {
  toast('Membuka dokumen...', 'info');
  try {
    const f = await panggil('bukaDokumen', dokId);
    const biner = atob(f.base64);
    const bytes = new Uint8Array(biner.length);
    for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
    if (S.urlViewer) URL.revokeObjectURL(S.urlViewer);
    S.urlViewer = URL.createObjectURL(new Blob([bytes], { type: f.mime }));
    $('#viewer-judul').textContent = f.NamaFile;
    const unduh = $('#viewer-unduh');
    unduh.href = S.urlViewer;
    unduh.setAttribute('download', f.NamaFile);
    $('#viewer-isi').innerHTML = f.mime === 'application/pdf'
      ? '<iframe class="viewer-frame" src="' + esc(S.urlViewer) + '" title="' + esc(f.NamaFile) + '"></iframe>'
      : '<img class="viewer-img" src="' + esc(S.urlViewer) + '" alt="' + esc(f.NamaFile) + '">';
    bukaModal('modal-viewer');
  } catch (err) { gagal(err); }
}
// ===== AKHIR BLOK: M5_DOKUMEN_PEMAIN =====


// ===== BLOK: M6_SOROTAN_PERTANDINGAN =====
function renderM6() {
  const s = S.data.SorotanPertandingan || [];
  $('#tabel-sorotan').innerHTML = s.length ? s.map(function (r) {
    return '<tr>' + sel('Gambar', thumb(r.GambarTeamOfTheMatch)) + sel('Nama Turnamen', esc(r.NamaTurnamen)) + sel('Aktif', badgeYa(r.Aktif)) +
      sel('', tombolAksi('SorotanPertandingan', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(4);

  const fs = $('#filter-sorotan');
  const pilih = fs.value;
  fs.innerHTML = s.length ? s.map(function (r) { return '<option value="' + esc(r.ID) + '">' + esc(r.NamaTurnamen) + (r.Aktif === 'Ya' ? ' (aktif)' : '') + '</option>'; }).join('') : '<option value="">Belum ada sorotan</option>';
  const aktif = s.find(function (r) { return r.Aktif === 'Ya'; });
  fs.value = s.some(function (r) { return r.ID === pilih; }) ? pilih : (aktif ? aktif.ID : (s[0] ? s[0].ID : ''));
  $('#btn-tambah-penghargaan').disabled = !s.length;
  renderPenghargaan();
}

function renderPenghargaan() {
  const id = $('#filter-sorotan').value;
  const nama = {};
  (S.data.Pemain || []).forEach(function (p) { nama[p.ID] = p.NamaLengkap; });
  const d = (S.data.PenghargaanPemain || []).filter(function (x) { return x.SorotanID === id; })
    .sort(function (a, b) { return nilaiUrutan(a) - nilaiUrutan(b) || String(a.Dibuat || '').localeCompare(String(b.Dibuat || '')); });
  $('#tabel-penghargaan').innerHTML = d.length ? d.map(function (r) {
    return '<tr>' + sel('Foto', thumb(r.Foto)) + sel('Pemain', esc(r.NamaPemain || nama[r.PemainID] || '-')) + sel('Kategori', esc(r.Kategori || '-')) +
      sel('Gelar', '<strong>' + esc(r.Gelar) + '</strong>') + sel('Urutan', esc(r.Urutan || '-')) +
      sel('', tombolAksi('PenghargaanPemain', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, id ? 'Belum ada penghargaan di sorotan ini' : 'Tambahkan sorotan terlebih dahulu');
}

function isiPilihanPenghargaan() {
  $('#pilih-sorotan').innerHTML = (S.data.SorotanPertandingan || []).map(function (r) { return '<option value="' + esc(r.ID) + '">' + esc(r.NamaTurnamen) + '</option>'; }).join('');
  $('#pilih-pemain').innerHTML = '<option value="">Pilih pemain</option>' + (S.data.Pemain || []).filter(function (p) { return p.Status === 'Aktif' && !isOfficial(p); })
    .map(function (p) { return '<option value="' + esc(p.ID) + '">#' + esc(p.NomorPunggung) + ' ' + esc(p.NamaLengkap) + '</option>'; }).join('');
}
// ===== AKHIR BLOK: M6_SOROTAN_PERTANDINGAN =====


// ===== BLOK: M7_GALERI =====
function renderM7() {
  const d = S.data.Galeri || [];
  const t = $('#filter-m7-tipe').value;
  const isi = d.filter(function (g) { return !t || g.Tipe === t; })
    .sort(function (a, b) { return String(b.TanggalKegiatan + b.Dibuat).localeCompare(String(a.TanggalKegiatan + a.Dibuat)); });
  $('#tabel-m7').innerHTML = isi.length ? isi.map(function (r) {
    return '<tr>' + sel('Thumbnail', thumb(r.Thumbnail)) + sel('Tipe', '<span class="badge-status badge-info">' + esc(r.Tipe) + '</span>') + sel('Judul', esc(r.Judul)) +
      sel('Tanggal', r.TanggalKegiatan ? esc(tglSingkat(r.TanggalKegiatan)) : '-') + sel('Aktif', badgeYa(r.Aktif)) +
      sel('', tombolAksi('Galeri', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, d.length ? 'Tidak ada item untuk tipe ini' : 'Belum ada data');
}
// ===== AKHIR BLOK: M7_GALERI =====


// ===== BLOK: M8_PRESTASI =====
function renderM8() {
  const d = S.data.Prestasi || [];
  $('#tabel-m8').innerHTML = d.length ? d.map(function (r) {
    return '<tr>' + sel('Trofi', thumb(r.GambarTrofi)) + sel('Peringkat', '<strong>' + esc(r.Peringkat) + '</strong>') + sel('Kejuaraan', esc(r.NamaKejuaraan)) +
      sel('Tahun', esc(r.Tahun || '-')) + sel('Urutan', esc(r.Urutan || '-')) + sel('', tombolAksi('Prestasi', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6);
}
// ===== AKHIR BLOK: M8_PRESTASI =====


// ===== BLOK: M9_SPONSOR =====
function renderM9() {
  const d = S.data.Sponsor || [];
  $('#tabel-m9').innerHTML = d.length ? d.map(function (r) {
    const link = urlAman(r.LinkURL);
    return '<tr>' + sel('Logo', thumb(r.Logo)) + sel('Nama Sponsor', esc(r.NamaSponsor)) +
      sel('Link', link ? '<a class="link-status link-ada" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + ikon('i-tautan') + 'Buka</a>' : '<span class="link-status link-kosong">-</span>') +
      sel('Urutan', esc(r.Urutan || '-')) + sel('Aktif', badgeYa(r.Aktif)) + sel('', tombolAksi('Sponsor', r.ID), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6);
}
// ===== AKHIR BLOK: M9_SPONSOR =====


// ===== BLOK: M10_PESAN_KONTAK =====
function renderM10() {
  const d = S.data.PesanKontak || [];
  const q = $('#cari-m10').value.trim(), st = $('#filter-m10-status').value;
  const isi = d.filter(function (p) { return cocokCari(p.NamaLengkap + ' ' + p.Email + ' ' + p.Subjek, q) && (!st || p.Status === st); })
    .sort(function (a, b) { return String(b.Dibuat).localeCompare(String(a.Dibuat)); });
  $('#tabel-m10').innerHTML = isi.length ? isi.map(function (r) {
    const baru = r.Status === 'Baru';
    return '<tr' + (baru ? ' class="baris-baru"' : '') + '>' + sel('Tanggal', esc(String(r.Dibuat).slice(0, 16))) + sel('Nama', esc(r.NamaLengkap)) +
      sel('Email', esc(r.Email)) + sel('Subjek', esc(r.Subjek)) +
      sel('Status', '<span class="badge-status ' + (baru ? 'badge-info' : 'badge-tidak') + '">' + esc(r.Status) + '</span>') +
      sel('', tombolAksi('PesanKontak', r.ID, {
        tanpaUbah: true,
        ekstra: [
          { aksi: 'baca', ikon: 'i-mata', judul: 'Baca pesan' },
          { aksi: 'tandai', ikon: baru ? 'i-cek' : 'i-surat', judul: baru ? 'Tandai sudah dibaca' : 'Tandai belum dibaca' }
        ]
      }).replace('data-aksi="tandai"', 'data-aksi="tandai" data-status="' + (baru ? 'Sudah Dibaca' : 'Baru') + '"'), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(6, d.length ? 'Tidak ada pesan yang cocok' : 'Belum ada pesan');
}

function bacaPesan(id) {
  const r = (S.data.PesanKontak || []).find(function (x) { return x.ID === id; });
  if (!r) return;
  $('#pesan-subjek').textContent = r.Subjek;
  $('#pesan-dari').textContent = r.NamaLengkap + ' • ' + r.Email + ' • ' + String(r.Dibuat).slice(0, 16);
  $('#pesan-isi').textContent = r.Pesan;
  $('#pesan-balas').target = '_blank';
  $('#pesan-balas').href = 'mailto:' + encodeURIComponent(r.Email) + '?subject=' + encodeURIComponent('Re: ' + r.Subjek);
  bukaModal('modal-pesan');
  if (r.Status === 'Baru') tandaiPesan(id, 'Sudah Dibaca', true);
}

function tandaiPesan(id, status, diam) {
  panggil('tandaiPesan', id, status).then(function (hasil) {
    upsert('PesanKontak', hasil);
    S.dashboardKotor = true;
    renderM10();
    if (!diam) toast('Status pesan diperbarui.', 'sukses');
  }).catch(gagal);
}
// ===== AKHIR BLOK: M10_PESAN_KONTAK =====


// ===== BLOK: M11_PENGATURAN =====
function renderM11() {
  const p = S.data.pengaturan || {};
  const form = $('#form-pengaturan');
  $$('[name]', form).forEach(function (el) { el.value = p[el.name] || ''; });
  $('#input-recaptcha-secret').value = '';
  $('#status-recaptcha').textContent = p.RecaptchaSiteKey && p.RecaptchaSecretTersimpan
    ? 'Google reCAPTCHA aktif di halaman Kontak Kami. Secret Key tersimpan aman di server (tidak ditampilkan).'
    : 'Google reCAPTCHA belum aktif: Kontak Kami memakai captcha kode bawaan. Isi Site Key dan Secret Key untuk mengaktifkan.';
}

function simpanPengaturan(e) {
  e.preventDefault();
  const btn = $('#btn-simpan-pengaturan');
  tombolMemuat(btn, true);
  panggil('simpanPengaturan', Object.fromEntries(new FormData(e.target))).then(function (p) {
    S.data.pengaturan = p;
    S.publikKotor = true;
    renderM11();
    toast('Pengaturan tersimpan.', 'sukses');
  }).catch(gagal).finally(function () { tombolMemuat(btn, false); });
}
// ===== AKHIR BLOK: M11_PENGATURAN =====


// ===== BLOK: M12_PENGGUNA =====
function renderM12() {
  const d = S.data.Pengguna || [];
  $('#tabel-m12').innerHTML = d.length ? d.map(function (u) {
    return '<tr>' + sel('Username', '<strong>' + esc(u.Username) + '</strong>') + sel('Nama Lengkap', esc(u.NamaLengkap)) +
      sel('Role', '<span class="badge-status badge-info">' + esc(u.Role) + '</span>') + sel('Status', badgeYa(u.Status)) +
      sel('', tombolAksi('Pengguna', u.ID, { tanpaHapus: !!(S.pengguna && S.pengguna.ID === u.ID), ekstra: [{ aksi: 'reset', ikon: 'i-gembok', judul: 'Reset password' }] }), 'kolom-aksi') + '</tr>';
  }).join('') : tdKosong(5);
}

async function simpanPenggunaForm(form) {
  const data = Object.fromEntries(new FormData(form));
  if (!data.ID && (!data.Password || data.Password.length < 6)) throw new Error('Password awal minimal 6 karakter.');
  const hasil = await panggil('simpanPengguna', data);
  upsert('Pengguna', hasil);
  tutupModal('modal-form');
  renderM12();
  toast('Akun tersimpan.', 'sukses');
}

function bukaReset(id) {
  const u = (S.data.Pengguna || []).find(function (x) { return x.ID === id; });
  if (!u) return;
  const form = $('#form-reset');
  $$('#modal-form .form-admin').forEach(function (f) { f.hidden = f !== form; });
  form.reset();
  form.ID.value = id;
  $('#reset-untuk').textContent = 'Reset password untuk ' + u.NamaLengkap + ' (' + u.Username + '). Pengguna wajib menggantinya saat login berikutnya.';
  $('#modal-form-judul').textContent = 'Reset Password';
  bukaModal('modal-form');
}

async function simpanResetForm(form) {
  const hasil = await panggil('resetPassword', form.ID.value, form.Password.value);
  upsert('Pengguna', hasil);
  tutupModal('modal-form');
  toast('Password berhasil direset.', 'sukses');
}
// ===== AKHIR BLOK: M12_PENGGUNA =====


// ===== BLOK: AKUN =====
function bukaGantiPw(wajib) {
  S.wajibGantiPw = !!wajib;
  $('#form-gantipw').reset();
  $('#btn-gantipw-tutup').hidden = !!wajib;
  $('#gantipw-ket').textContent = wajib
    ? 'Demi keamanan, ganti password awal Anda sebelum memakai dashboard.'
    : 'Masukkan password lama dan password baru.';
  bukaModal('modal-gantipw');
}

function kirimGantiPw(e) {
  e.preventDefault();
  const f = e.target;
  if (!cekWajib(f)) return;
  if (f.baru.value !== f.ulang.value) { f.ulang.classList.add('salah'); toast('Ulangi password baru tidak sama.', 'gagal'); return; }
  const btn = $('button[type="submit"]', f);
  tombolMemuat(btn, true);
  panggil('gantiPassword', f.lama.value, f.baru.value).then(function (p) {
    const wasWajib = S.wajibGantiPw;
    S.pengguna = p;
    S.wajibGantiPw = false;
    tutupModal('modal-gantipw');
    toast('Password berhasil diganti.', 'sukses');
    if (wasWajib) { S.dashboard = null; tampilMenu(S.hash.split('/')[1] || 'm1'); }
  }).catch(gagal).finally(function () { tombolMemuat(btn, false); });
}

function keluar() {
  const t = S.token;
  S.token = ''; S.buku = null; S.pengguna = null; S.pilihan = null; S.data = {}; S.dashboard = null; S.wajibGantiPw = false;
  simpanSesi('');
  document.body.classList.remove('peran-pengurus');
  perbaruiNavLogin();
  if (t) kirimKeApi('logout', [t]).catch(function () { /* sesi tetap dihapus di browser */ });
  toast('Anda telah keluar.', 'info');
  pergi('beranda');
}
// ===== AKHIR BLOK: AKUN =====


// ===== BLOK: INIT =====
const RENDER_MENU = {
  m1: renderM1, m2: renderM2, m3: renderM3, m4: renderM4, m5: renderM5, m6: renderM6,
  m7: renderM7, m8: renderM8, m9: renderM9, m10: renderM10, m11: renderM11, m12: renderM12, m13: renderM13, m14: renderM14
};

function pasangEvent() {
  pasangBuku();
  pasangSurat();
  pasangBazar();
  pasangCetakKupon();

  $('#btn-burger').addEventListener('click', function () {
    const h = $('#situs-header');
    const buka = !h.classList.contains('nav-terbuka');
    h.classList.toggle('nav-terbuka', buka);
    this.setAttribute('aria-expanded', buka ? 'true' : 'false');
  });

  document.addEventListener('click', function (e) {
    const tab = e.target.closest('[data-tab]');
    if (tab) { S.galeriTipe = tab.dataset.tab; S.galeriBatas = 6; if (S.hash === 'galeri') renderHal('galeri'); }
    const tutup = e.target.closest('[data-tutup]');
    if (tutup) { const m = tutup.closest('.modal'); if (m) tutupModal(m.id); }
    const tambah = e.target.closest('[data-form]');
    if (tambah && !tambah.disabled) bukaForm(tambah.dataset.form, null);
    const muat = e.target.closest('[data-muat]');
    if (muat) {
      if (muat.dataset.muat === 'm1') S.dashboardKotor = true;
      muatMenu(muat.dataset.muat, true);
    }
    const kartuDok = e.target.closest('.kartu-dokumen');
    if (kartuDok) klikKartuDokumen(kartuDok.dataset.jenis);
    const tombolTema = e.target.closest('[data-tema-toggle]');
    if (tombolTema) { gantiTema(); return; }
    klikAksi(e);
    const img = e.target.closest('img[data-lightbox]');
    if (img && !e.target.closest('.modal')) { e.preventDefault(); bukaLightbox(img); return; }
    const unduh = e.target.closest('[data-unduh]');
    if (unduh) { e.preventDefault(); if (!unduh.disabled) unduhWallpaper(unduh); return; }
    const putar = e.target.closest('[data-video]');
    if (putar) { e.preventDefault(); bukaVideo(putar.dataset.video); return; }
    klikTautan(e);
  });

  // Popup hanya tertutup lewat tombol Batal / ikon X (atribut data-tutup); klik di luar popup tidak menutup.
  document.addEventListener('keydown', function (e) {
    if (!$('#lightbox').hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) geserLightbox(e.key === 'ArrowLeft' ? -1 : 1);
  });
  $('#lb-prev').addEventListener('click', function () { geserLightbox(-1); });
  $('#lb-next').addEventListener('click', function () { geserLightbox(1); });
  let sentuhX = null;
  $('#lightbox').addEventListener('touchstart', function (e) { sentuhX = e.touches[0].clientX; }, { passive: true });
  $('#lightbox').addEventListener('touchend', function (e) {
    if (sentuhX === null) return;
    const dx = e.changedTouches[0].clientX - sentuhX;
    if (Math.abs(dx) > 50) geserLightbox(dx > 0 ? -1 : 1);
    sentuhX = null;
  });
  $('#form-galeri [name="Tipe"]').addEventListener('change', aturFieldVideo);
  $('#form-pemain [name="Posisi"]').addEventListener('change', aturFieldOfficial);

  $('#hero-prev').addEventListener('click', function () { geserHero(-1, true); });
  $('#hero-next').addEventListener('click', function () { geserHero(1, true); });
  $('#jadwal-prev').addEventListener('click', function () { geserCarousel('beranda-jadwal', -1); });
  $('#jadwal-next').addEventListener('click', function () { geserCarousel('beranda-jadwal', 1); });
  $('#tim-prev').addEventListener('click', function () { geserCarousel('beranda-tim', -1); });
  $('#tim-next').addEventListener('click', function () { geserCarousel('beranda-tim', 1); });

  $('#filter-bulan').addEventListener('change', renderJadwal);
  pasangPilihBulan();
  $$('.tab-link').forEach(function (b) {
    b.addEventListener('click', function () { S.galeriTipe = b.dataset.tipe; S.galeriBatas = 6; renderGaleri(); });
  });
  $('#btn-muat-galeri').addEventListener('click', function () { S.galeriBatas += 6; renderGaleri(); });
  $('#form-kontak').addEventListener('submit', kirimKontak);

  $('#form-login').addEventListener('submit', kirimLogin);
  $('#btn-lihat-pw').addEventListener('click', lihatPassword);
  $('#btn-lupa').addEventListener('click', function () { $('#login-info').hidden = !$('#login-info').hidden; });

  $$('#modal-form .form-admin').forEach(function (f) { f.addEventListener('submit', simpanForm); });
  $$('.input-file[data-file]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      const field = inp.closest('.field-gambar');
      if (inp.files && inp.files[0]) pratinjau(field, URL.createObjectURL(inp.files[0]));
    });
  });
  $$('.field-gambar input[type="url"]').forEach(function (inp) {
    inp.addEventListener('change', function () { pratinjau(inp.closest('.field-gambar'), inp.value.trim()); });
  });
  $$('input, textarea, select').forEach(function (el) { el.addEventListener('input', function () { el.classList.remove('salah'); }); });
  $('#btn-uji-link').addEventListener('click', ujiLink);
  $('#btn-kontak-captcha').addEventListener('click', muatCaptchaKontak);

  const cariM3 = jeda(renderM3), cariM4 = jeda(renderM4), cariM10 = jeda(renderM10);
  $('#cari-m3').addEventListener('input', cariM3);
  $('#filter-m3-bulan').addEventListener('change', renderM3);
  $('#filter-m3-status').addEventListener('change', renderM3);
  $('#cari-m4').addEventListener('input', cariM4);
  $('#filter-m4-posisi').addEventListener('change', renderM4);
  $('#filter-m4-status').addEventListener('change', renderM4);
  $('#filter-sorotan').addEventListener('change', renderPenghargaan);
  $('#filter-m7-tipe').addEventListener('change', renderM7);
  $('#cari-m10').addEventListener('input', cariM10);
  $('#filter-m10-status').addEventListener('change', renderM10);

  $('#btn-dok-lihat').addEventListener('click', function () { if (S.dokAktif && S.dokAktif.dok) bukaViewer(S.dokAktif.dok.ID); });
  $('#btn-dok-unggah').addEventListener('click', unggahDokumen);
  $('#btn-dok-setujui').addEventListener('click', function () { verifikasiDokumen('Terverifikasi'); });
  $('#btn-dok-tolak').addEventListener('click', function () { verifikasiDokumen('Ditolak'); });
  $('#btn-dok-hapus').addEventListener('click', hapusDokumen);

  $('#form-pengaturan').addEventListener('submit', simpanPengaturan);
  $('#form-gantipw').addEventListener('submit', kirimGantiPw);
  $('#btn-ganti-pw').addEventListener('click', function () { bukaGantiPw(false); });
  $('#btn-logout').addEventListener('click', keluar);
  $('#btn-logout-hp').addEventListener('click', keluar);
}

// ===== BLOK: TEMA =====
// Light / Dark / Sistem. Preferensi disimpan di localStorage (per perangkat).
const URUTAN_TEMA = ['sistem', 'terang', 'gelap'];
const LABEL_TEMA = { sistem: 'Sistem (ikuti perangkat)', terang: 'Terang', gelap: 'Gelap' };
const mediaGelap = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function prefTema() {
  let p = 'sistem';
  try { p = localStorage.getItem('astiTema') || 'sistem'; } catch (e) { p = 'sistem'; }
  return URUTAN_TEMA.indexOf(p) === -1 ? 'sistem' : p;
}

function terapkanTema(pref) {
  const gelap = pref === 'gelap' || (pref === 'sistem' && !!mediaGelap && mediaGelap.matches);
  const root = document.documentElement;
  root.setAttribute('data-tema', gelap ? 'gelap' : 'terang');
  root.setAttribute('data-pref-tema', pref);
  $$('[data-tema-toggle]').forEach(function (b) {
    b.title = 'Tema: ' + LABEL_TEMA[pref];
    b.setAttribute('aria-label', 'Ganti tema (sekarang: ' + LABEL_TEMA[pref] + ')');
  });
  if (S.dashboard && window.Chart && !$('#area-admin').hidden && !$('#m1').hidden) renderM1();
}

function gantiTema() {
  const baru = URUTAN_TEMA[(URUTAN_TEMA.indexOf(prefTema()) + 1) % URUTAN_TEMA.length];
  try { localStorage.setItem('astiTema', baru); } catch (e) { /* penyimpanan tidak tersedia: tema berlaku sesi ini */ }
  terapkanTema(baru);
  toast('Tema: ' + LABEL_TEMA[baru], 'info');
}

function pasangTema() {
  terapkanTema(prefTema());
  if (!mediaGelap) return;
  const ikuti = function () { if (prefTema() === 'sistem') terapkanTema('sistem'); };
  if (mediaGelap.addEventListener) mediaGelap.addEventListener('change', ikuti);
  else if (mediaGelap.addListener) mediaGelap.addListener(ikuti);
}
// ===== AKHIR BLOK: TEMA =====

function mulai() {
  pasangTema();
  pasangEvent();
  pasangAset(ASET);
  perbaruiNavLogin();
  amati();
  muatDataPublik();
  S.hash = location.hash.slice(1) || 'beranda';
  const ikutiHash = function () {
    const h = location.hash.slice(1) || 'beranda';
    if (h === S.hash) return;
    S.hash = h;
    rute();
  };
  window.addEventListener('hashchange', ikutiHash);
  window.addEventListener('popstate', ikutiHash);
  rute();
}

mulai();
// ===== AKHIR BLOK: INIT =====
