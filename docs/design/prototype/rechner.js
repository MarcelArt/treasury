/* Treasury · Rechner prototype runtime.
 * Classic script, loaded after ../shared/treasury-sample.js. Each screen file sets <body data-screen="…">.
 * URL parameters: state=<screen state>, theme=system|light|dark, lang=en|id, sync=<indicator state>, toast=undo|update,
 * frame=phone|tablet (only the design board sets this, to emulate safe areas). */
(function () {
  const TS = window.TS, I = TS.icon, E = TS.esc;
  const q = new URLSearchParams(location.search);
  const store = { get: (k) => { try { return localStorage.getItem('treasury.proto.' + k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem('treasury.proto.' + k, v); } catch (e) { /* file:// may block */ } } };
  const P = {
    screen: document.body.dataset.screen,
    state: q.get('state') || 'default',
    theme: q.get('theme') || store.get('theme') || 'system',
    lang: q.get('lang') || store.get('lang') || ((navigator.language || 'en').toLowerCase().startsWith('id') ? 'id' : 'en'),
    sync: q.get('sync') || 'synced',
    toast: q.get('toast') || '',
    frame: q.get('frame') || '',
  };
  TS.lang = P.lang === 'id' ? 'id' : 'en';
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const t = P.theme === 'system' ? (mq.matches ? 'dark' : 'light') : P.theme;
    document.documentElement.dataset.theme = t;
    if (P.frame) document.documentElement.dataset.frame = P.frame;
    document.documentElement.lang = TS.lang;
  }
  mq.addEventListener && mq.addEventListener('change', () => { if (P.theme === 'system') applyTheme(); });
  const isTablet = () => window.matchMedia('(min-width: 768px)').matches;

  /* ================= Extra sample data (prototype only) ================= */
  TS.wallets.push({ id: 'w5', name: 'Arisan 2025', currency: 'IDR', balance: 0, archived: true });
  const active = () => TS.wallets.filter((w) => !w.archived);
  const byName = (a, b) => a.name.localeCompare(b.name, TS.locale());
  const totals = () => {
    const t = {}; active().forEach((w) => { t[w.currency] = (t[w.currency] || 0) + w.balance; });
    return Object.entries(t).map(([currency, amount]) => ({ currency, amount }));
  };
  // November 2026, so History has enough rows for "Show more" and Summary has a previous month.
  const NOV = [
    ['30', '19:05', 'expense', 2200000, 'w1', 'Kopi susu gula aren', ['kopi']], ['30', '09:00', 'income', 350000000, 'w3', 'Sewa bulan Desember (Pak Hadi)', ['sewa']],
    ['29', '11:40', 'expense', 32000000, 'w2', 'Beras 25 kg', ['dapur', 'belanja']], ['28', '18:30', 'expense', 6500000, 'w1', 'Makan malam keluarga', ['makan']],
    ['27', '14:10', 'income', 175000000, 'w2', 'Pesanan nasi kotak 50 porsi', ['pesanan']], ['27', '07:55', 'expense', 19800000, 'w1', 'Belanja pasar', ['dapur', 'pasar']],
    ['26', '20:00', 'expense', 299, 'w4', 'iCloud 200 GB', ['subscription']], ['25', '16:20', 'expense', 3000000, 'w1', 'Bensin motor', ['transport']],
    ['24', '10:05', 'expense', 21500000, 'w2', 'Gas LPG 12 kg', ['dapur']], ['23', '12:30', 'expense', 500000, 'w1', 'Parkir Mal Paris van Java', ['parkir']],
    ['22', '08:15', 'expense', 10000000, 'w1', 'Pulsa dan paket data', ['pulsa']], ['21', '13:00', 'expense', 4800000, 'w1', 'Lunch with Rina', ['makan']],
    ['20', '09:30', 'expense', 15000000, 'w3', 'Iuran kebersihan RT', ['rumah']], ['19', '17:45', 'expense', 1800000, 'w1', 'Ojek ke Pasar Baru', ['transport']],
    ['18', '15:00', 'income', 90000000, 'w2', 'Pelunasan katering arisan', ['pesanan']], ['17', '07:40', 'expense', 24500000, 'w2', 'Ayam 10 kg, telur 5 kg', ['dapur', 'belanja']],
    ['16', '19:10', 'expense', 2500000, 'w1', 'Kopi dan roti', ['ngopi']], ['15', '10:00', 'expense', 20000000, 'w3', 'Token listrik PLN', ['listrik']],
    ['14', '08:20', 'expense', 18000000, 'w1', 'Belanja pasar', ['dapur', 'pasar']], ['13', '21:00', 'expense', 1699, 'w4', 'Spotify Family', ['subscription']],
    ['12', '11:15', 'expense', 750000, 'w1', 'Fotokopi dokumen', []], ['11', '16:40', 'expense', 3500000, 'w1', 'Potong rambut', []],
    ['10', '09:00', 'income', 850000000, 'w1', 'Gaji November', ['gaji']], ['09', '12:00', 'expense', 21500000, 'w2', 'Gas LPG 12 kg', ['dapur']],
    ['08', '18:00', 'income', 60000, 'w4', 'Freelance invoice #13', ['freelance']], ['07', '07:30', 'expense', 2000000, 'w1', 'Kopi susu', ['kopi']],
    ['06', '10:45', 'expense', 12000000, 'w2', 'Kemasan nasi kotak 100 pcs', ['belanja']], ['04', '19:30', 'expense', 2200000, 'w1', 'Martabak manis', ['makan']],
    ['03', '08:00', 'expense', 500000, 'w1', 'Parkir stasiun', ['parkir']], ['01', '09:20', 'expense', 1800000, 'w1', 'Ojek ke kantor', ['transport']],
  ];
  NOV.forEach(([d, t, kind, amount, wallet, desc, tags], i) => TS.entries.push({ id: 'n' + i, at: `2026-11-${d}T${t}`, kind, amount, wallet, desc, tags }));
  const TAGS = () => {
    const c = {}; TS.entries.forEach((e) => e.tags.forEach((t) => { c[t] = (c[t] || 0) + 1; }));
    return Object.entries(c).map(([tag, n]) => ({ tag, n })).sort((a, b) => a.tag.localeCompare(b.tag));
  };
  const entriesOf = (wid) => TS.entries.filter((e) => e.wallet === wid);
  const monthOf = (e) => e.at.slice(0, 7);
  function monthly(month, walletId) {
    const rows = {};
    TS.entries.forEach((e) => {
      if (monthOf(e) !== month) return;
      if (walletId ? e.wallet !== walletId : !!e.transferId) return;
      const cur = TS.wallet(e.wallet).currency;
      const r = rows[cur] || (rows[cur] = { currency: cur, income: 0, expense: 0 });
      r[e.kind] += e.amount;
    });
    return Object.values(rows).map((r) => ({ ...r, net: r.income - r.expense })).sort((a, b) => (a.currency === 'IDR' ? -1 : b.currency === 'IDR' ? 1 : a.currency.localeCompare(b.currency)));
  }
  function tagBreakdown(month, walletId) {
    const out = {};
    TS.entries.forEach((e) => {
      if (monthOf(e) !== month || e.kind !== 'expense' || e.transferId) return;
      if (walletId && e.wallet !== walletId) return;
      const cur = TS.wallet(e.wallet).currency;
      (e.tags.length ? e.tags : ['']).forEach((t) => { const k = cur + '|' + t; out[k] = (out[k] || 0) + e.amount; });
    });
    const g = {};
    Object.entries(out).forEach(([k, total]) => { const [cur, tag] = k.split('|'); (g[cur] = g[cur] || []).push({ tag, total }); });
    Object.values(g).forEach((l) => l.sort((a, b) => b.total - a.total));
    return g;
  }
  // Earlier months have no sample entries; the chart uses these sample totals (hundredths) for them.
  const SERIES_SAMPLE = { IDR: { '2026-07': [1210000000, 890000000], '2026-08': [1265000000, 982000000], '2026-09': [1190000000, 1041000000], '2026-10': [1320000000, 913000000] }, USD: { '2026-07': [30000, 1699], '2026-08': [0, 1998], '2026-09': [52000, 1699], '2026-10': [45000, 1998] } };
  const MONTHS6 = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  function series(cur, walletId) {
    return MONTHS6.map((m) => {
      const r = monthly(m, walletId).find((x) => x.currency === cur);
      if (r) return { m, inc: r.income, exp: r.expense };
      const s = !walletId && SERIES_SAMPLE[cur] && SERIES_SAMPLE[cur][m];
      return { m, inc: s ? s[0] : 0, exp: s ? s[1] : 0 };
    });
  }
  const monthName = (m, style = 'long') => new Intl.DateTimeFormat(TS.locale(), style === 'short' ? { month: 'short' } : { month: 'long', year: 'numeric' }).format(new Date(m + '-15T12:00:00'));

  /* ================= Copy for the screens added after the pick ================= */
  const X = {
    en: {
      tagline: 'A cash-flow ledger for your wallets: what came in, what went out.',
      promise: ['Kept on this device first, so it works offline.', 'Synced to a file in your own Google Drive.', 'Our server never sees your ledger or your Google sign-in.'],
      continueGoogle: 'Continue with Google', privacy: 'Privacy',
      signinErr: { cancelled: 'Sign-in was cancelled.', blocked: 'Allow pop-ups for this site and try again.', scope: 'Treasury needs access to its own Drive files to store your ledger.', offline: 'Connect to the internet to sign in the first time.' },
      emptyTitle: 'No wallets yet', emptyBody: 'A wallet is a pot of money you track on its own, like Personal or Catering. Each wallet has one currency and starts at zero.', createFirst: 'Create your first wallet', noTotals: 'Totals appear once you have a wallet.',
      archivedN: (n) => `Archived (${n})`, name: 'Name', namePh: 'e.g. Personal', currency: 'Currency', searchCur: 'Search currencies', common: 'Common', allCur: 'All currencies',
      locked: "Currency can't change after the first entry", lockedWhy: 'This wallet already has entries in this currency.', createWallet: 'Create wallet', editWallet: 'Edit wallet', newWallet: 'New wallet',
      edit: 'Edit', archive: 'Archive', unarchive: 'Unarchive', deleteHint: 'Wallets with entries can be archived instead.', deleteQ: (n) => `Delete “${n}”?`, deleteBody: "This wallet has no entries. Deleting it can't be undone.",
      walletsTitle: 'Wallets', entries: 'Entries', back: 'Back', noEntries: 'No entries in this wallet yet.', archivedTag: 'Archived', selectWallet: 'Select a wallet to see its balance and entries.',
      amountErr: 'Enter an amount greater than 0', descErr: 'Add a description', date: 'Date', time: 'Time', useNow: 'Use now', chars: (n) => `${n}/200`, newTag: (t) => `Add “${t}”`, usedN: (n) => `${n}×`,
      noMatch: 'No entries match these filters.', sameCur: (c) => `Transfers stay within one currency (${c}).`, showing: (n, t) => `Showing ${n} of ${t}`,
      summaryTitle: 'Summary', allWallets: 'All wallets', transfersNote: "Transfers between wallets aren't counted here.", walletIncl: 'Transfers in and out of this wallet are included.',
      net: 'Net', byTag: 'Expenses by tag', untagged: 'Untagged', overlap: 'An entry with several tags counts toward each of them, so these rows can add up to more than the expense total.', sixMonths: 'Last 6 months',
      emptyMonth: (m) => `No income or expenses in ${m}`, prevMonth: 'Previous month', nextMonth: 'Next month', chartLabel: (c) => `Income and expense per month in ${c}`,
      tagsTitle: 'Tags', filterTags: 'Filter tags', rename: 'Rename', viewEntries: 'View entries', renameTitle: (t) => `Rename “${t}”`, savedAs: 'Saved as', mergeQ: (a, b) => `Merge “${a}” into “${b}”?`,
      mergeBody: (n, b) => `${n === 1 ? '1 entry' : n + ' entries'} will use “${b}”. Renaming and merging can't be undone.`, merge: 'Merge', removeQ: (t) => `Remove “${t}”?`, removeBody: (n) => `It will be removed from ${n === 1 ? '1 entry' : n + ' entries'}. The entries stay; only the tag is removed.`, removeTag: 'Remove tag',
      noTags: 'No tags yet', noTagsBody: 'Tags are added while recording an entry: type a word and press Enter.', manageTags: 'Manage tags', tagsN: (n) => `${n} tags`,
      settingsTitle: 'Settings', language: 'Language', theme: 'Theme', system: 'System', light: 'Light', dark: 'Dark', deviceOnly: 'Language and theme apply to this device only.',
      account: 'Google account', signOut: 'Sign out', syncTitle: 'Sync', storedIn: 'Stored in', drivePath: 'My Drive › .treasury › treasury-data.json', syncNow: 'Sync now', lastSynced: 'Last synced 5 minutes ago',
      backup: 'Backup', exportJson: 'Export JSON', exportJsonHint: 'Everything, for a full restore', exportCsv: 'Export CSV', exportCsvHint: 'Entries only, for spreadsheets', importBackup: 'Import a backup…', importHint: 'JSON or Treasury CSV',
      appSec: 'App', install: 'Install Treasury', installHint: 'Opens like an app and keeps working offline.', storageKept: 'Storage: kept by the browser', about: 'About', version: 'Version 1.0 (prototype)',
      importTitle: 'Import backup', importFile: 'treasury-backup-2026-12-01.json', importSummary: '4 wallets, 212 entries, exported 1 December 2026', importHow: 'How should this file be imported?',
      mergeOpt: 'Merge', mergeOptHint: 'Add what is new. Where an entry exists in both, the newer edit wins.', replaceOpt: 'Replace everything', replaceOptHint: 'Your ledger becomes exactly this file. Anything not in it is removed, here and in Drive.',
      replaceQ: 'Replace your whole ledger?', replaceBody: 'Everything not in treasury-backup-2026-12-01.json is removed from this device and, at the next sync, from Drive.', replaceGo: 'Replace everything',
      signOutQ: 'Sign out of Treasury?', removeLocal: "Remove this account's data from this device", removeLocalHint: 'Your Drive copy stays. Sign in again to get everything back.', pendingQ: (n) => `${n} changes aren't in Drive yet. Sign out anyway?`, pendingBody: 'They are saved only on this device. If you remove local data now, they are lost.', signOutAnyway: 'Sign out anyway',
      syncFull: { synced: 'Everything is in Drive.', syncing: 'Sending changes to Drive…', waiting: 'These changes are saved on this device and go to Drive at the next sync.', offline: "Changes are saved on this device and will sync when you're online.",
        reconnect: 'Google asks Treasury to reconnect to Drive about once an hour. Your changes stay safe on this device until you do.', busy: 'Drive asked Treasury to slow down. It will retry by itself.', file: 'The Drive file could not be read. Your device copy is untouched. See the setup guide, "How your data is stored in Drive".' },
      ind: { needed: 'Reconnect needed', synced: 'Synced · 5 min ago', syncing: 'Syncing…', waiting: (n) => `${n} changes waiting`, offline: (n) => `Offline · ${n} waiting`, reconnect: 'Reconnect Drive', busy: 'Drive is busy, retrying', file: 'Drive file problem' },
      retry: 'Retry', toastDeleted: 'Entry deleted', undo: 'Undo', toastUpdate: 'Update available', reload: 'Reload', toastSaved: 'Entry saved',
      catTitle: 'Sync indicator and toasts', catLede: 'Every state of the compact sync indicator, as it sits in the header, and the two toasts.', indStates: 'Indicator states', toasts: 'Toasts',
      privacyTitle: 'Privacy', privacyUpdated: 'Last updated 12 December 2026',
    },
    id: {
      tagline: 'Buku kas untuk dompet-dompet Anda: apa yang masuk, apa yang keluar.',
      promise: ['Disimpan di perangkat ini dulu, jadi tetap jalan tanpa internet.', 'Disinkronkan ke berkas di Google Drive Anda sendiri.', 'Server kami tidak pernah melihat buku kas atau login Google Anda.'],
      continueGoogle: 'Lanjutkan dengan Google', privacy: 'Privasi',
      signinErr: { cancelled: 'Masuk dibatalkan.', blocked: 'Izinkan pop-up untuk situs ini, lalu coba lagi.', scope: 'Treasury perlu akses ke berkas Drive miliknya sendiri untuk menyimpan buku kas Anda.', offline: 'Sambungkan ke internet untuk masuk pertama kali.' },
      emptyTitle: 'Belum ada dompet', emptyBody: 'Dompet adalah kantong uang yang dicatat sendiri-sendiri, misalnya Pribadi atau Katering. Setiap dompet punya satu mata uang dan mulai dari nol.', createFirst: 'Buat dompet pertama', noTotals: 'Total muncul setelah Anda punya dompet.',
      archivedN: (n) => `Diarsipkan (${n})`, name: 'Nama', namePh: 'mis. Pribadi', currency: 'Mata uang', searchCur: 'Cari mata uang', common: 'Umum', allCur: 'Semua mata uang',
      locked: 'Mata uang tidak bisa diubah setelah entri pertama', lockedWhy: 'Dompet ini sudah punya entri dalam mata uang ini.', createWallet: 'Buat dompet', editWallet: 'Ubah dompet', newWallet: 'Dompet baru',
      edit: 'Ubah', archive: 'Arsipkan', unarchive: 'Keluarkan dari arsip', deleteHint: 'Dompet yang punya entri bisa diarsipkan saja.', deleteQ: (n) => `Hapus “${n}”?`, deleteBody: 'Dompet ini tidak punya entri. Penghapusan tidak bisa dibatalkan.',
      walletsTitle: 'Dompet', entries: 'Entri', back: 'Kembali', noEntries: 'Belum ada entri di dompet ini.', archivedTag: 'Diarsipkan', selectWallet: 'Pilih dompet untuk melihat saldo dan entrinya.',
      amountErr: 'Masukkan jumlah lebih dari 0', descErr: 'Isi keterangan', date: 'Tanggal', time: 'Jam', useNow: 'Pakai sekarang', chars: (n) => `${n}/200`, newTag: (t) => `Tambah “${t}”`, usedN: (n) => `${n}×`,
      noMatch: 'Tidak ada entri yang cocok dengan filter ini.', sameCur: (c) => `Transfer hanya antar dompet dengan mata uang yang sama (${c}).`, showing: (n, t) => `Menampilkan ${n} dari ${t}`,
      summaryTitle: 'Ringkasan', allWallets: 'Semua dompet', transfersNote: 'Transfer antardompet tidak dihitung di sini.', walletIncl: 'Transfer masuk dan keluar dompet ini ikut dihitung.',
      net: 'Bersih', byTag: 'Pengeluaran per tag', untagged: 'Tanpa tag', overlap: 'Entri dengan beberapa tag dihitung di setiap tagnya, jadi jumlah baris bisa melebihi total pengeluaran.', sixMonths: '6 bulan terakhir',
      emptyMonth: (m) => `Tidak ada pemasukan atau pengeluaran di ${m}`, prevMonth: 'Bulan sebelumnya', nextMonth: 'Bulan berikutnya', chartLabel: (c) => `Pemasukan dan pengeluaran per bulan dalam ${c}`,
      tagsTitle: 'Tag', filterTags: 'Saring tag', rename: 'Ganti nama', viewEntries: 'Lihat entri', renameTitle: (t) => `Ganti nama “${t}”`, savedAs: 'Disimpan sebagai', mergeQ: (a, b) => `Gabungkan “${a}” ke “${b}”?`,
      mergeBody: (n, b) => `${n} entri akan memakai “${b}”. Ganti nama dan penggabungan tidak bisa dibatalkan.`, merge: 'Gabungkan', removeQ: (t) => `Hapus “${t}”?`, removeBody: (n) => `Tag ini akan dihapus dari ${n} entri. Entrinya tetap ada; hanya tagnya yang dihapus.`, removeTag: 'Hapus tag',
      noTags: 'Belum ada tag', noTagsBody: 'Tag ditambahkan saat mencatat entri: ketik satu kata lalu tekan Enter.', manageTags: 'Kelola tag', tagsN: (n) => `${n} tag`,
      settingsTitle: 'Pengaturan', language: 'Bahasa', theme: 'Tema', system: 'Sistem', light: 'Terang', dark: 'Gelap', deviceOnly: 'Bahasa dan tema hanya berlaku di perangkat ini.',
      account: 'Akun Google', signOut: 'Keluar', syncTitle: 'Sinkronisasi', storedIn: 'Disimpan di', drivePath: 'Drive Saya › .treasury › treasury-data.json', syncNow: 'Sinkronkan sekarang', lastSynced: 'Terakhir disinkronkan 5 menit lalu',
      backup: 'Cadangan', exportJson: 'Ekspor JSON', exportJsonHint: 'Semua data, untuk pemulihan penuh', exportCsv: 'Ekspor CSV', exportCsvHint: 'Hanya entri, untuk spreadsheet', importBackup: 'Impor cadangan…', importHint: 'JSON atau CSV Treasury',
      appSec: 'Aplikasi', install: 'Pasang Treasury', installHint: 'Terbuka seperti aplikasi dan tetap jalan tanpa internet.', storageKept: 'Penyimpanan: dijaga oleh browser', about: 'Tentang', version: 'Versi 1.0 (prototipe)',
      importTitle: 'Impor cadangan', importFile: 'treasury-backup-2026-12-01.json', importSummary: '4 dompet, 212 entri, diekspor 1 Desember 2026', importHow: 'Bagaimana berkas ini diimpor?',
      mergeOpt: 'Gabungkan', mergeOptHint: 'Tambahkan yang baru. Jika entri ada di keduanya, editan terbaru yang dipakai.', replaceOpt: 'Ganti semuanya', replaceOptHint: 'Buku kas Anda menjadi persis isi berkas ini. Yang tidak ada di berkas dihapus, di sini dan di Drive.',
      replaceQ: 'Ganti seluruh buku kas?', replaceBody: 'Semua yang tidak ada di treasury-backup-2026-12-01.json dihapus dari perangkat ini dan, pada sinkronisasi berikutnya, dari Drive.', replaceGo: 'Ganti semuanya',
      signOutQ: 'Keluar dari Treasury?', removeLocal: 'Hapus data akun ini dari perangkat ini', removeLocalHint: 'Salinan di Drive tetap ada. Masuk lagi untuk mengembalikan semuanya.', pendingQ: (n) => `${n} perubahan belum masuk ke Drive. Tetap keluar?`, pendingBody: 'Perubahan itu hanya tersimpan di perangkat ini. Jika data lokal dihapus sekarang, perubahan itu hilang.', signOutAnyway: 'Tetap keluar',
      syncFull: { synced: 'Semua sudah ada di Drive.', syncing: 'Mengirim perubahan ke Drive…', waiting: 'Perubahan ini tersimpan di perangkat ini dan masuk ke Drive pada sinkronisasi berikutnya.', offline: 'Perubahan tersimpan di perangkat ini dan akan disinkronkan saat Anda online.',
        reconnect: 'Google meminta Treasury menghubungkan ulang ke Drive kira-kira sekali sejam. Perubahan Anda tetap aman di perangkat ini sampai saat itu.', busy: 'Drive meminta Treasury memperlambat. Treasury akan mencoba lagi sendiri.', file: 'Berkas di Drive tidak bisa dibaca. Salinan di perangkat ini tidak berubah. Lihat panduan penyiapan, "Cara data Anda disimpan di Drive".' },
      ind: { needed: 'Perlu dihubungkan ulang', synced: 'Tersinkron · 5 mnt lalu', syncing: 'Menyinkronkan…', waiting: (n) => `${n} perubahan menunggu`, offline: (n) => `Luring · ${n} menunggu`, reconnect: 'Hubungkan ulang Drive', busy: 'Drive sibuk, mencoba lagi', file: 'Masalah berkas Drive' },
      retry: 'Coba lagi', toastDeleted: 'Entri dihapus', undo: 'Urungkan', toastUpdate: 'Pembaruan tersedia', reload: 'Muat ulang', toastSaved: 'Entri disimpan',
      catTitle: 'Indikator sinkronisasi dan toast', catLede: 'Setiap keadaan indikator sinkronisasi ringkas, seperti di header, dan dua toast.', indStates: 'Keadaan indikator', toasts: 'Toast',
      privacyTitle: 'Privasi', privacyUpdated: 'Terakhir diperbarui 12 Desember 2026',
    },
  };
  const x = () => X[TS.lang];
  const m = () => TS.m();

  /* ================= Small building blocks ================= */
  const NAV = ['home', 'wallets', 'history', 'summary', 'settings'];
  const PAGE = { home: 'home.html', wallets: 'wallets.html', history: 'history.html', summary: 'summary.html', settings: 'settings.html' };
  function href(page, params = {}) {
    const p = new URLSearchParams();
    if (q.get('theme')) p.set('theme', q.get('theme'));
    if (q.get('lang')) p.set('lang', q.get('lang'));
    if (P.frame) p.set('frame', P.frame);
    Object.entries(params).forEach(([k, v]) => v != null && p.set(k, v));
    const s = p.toString();
    return page + (s ? '?' + s : '');
  }
  // The app mark: a pocket calculator reduced to its readout and its one commit key.
  TS.mark = (size = 28) => `<svg class="mark-svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="oklch(0.255 0.006 70)"/>
    <rect x="10" y="11" width="44" height="20" rx="6" fill="oklch(0.165 0.008 70)"/>
    <rect x="27" y="18" width="21" height="6" rx="3" fill="oklch(0.91 0.04 86)"/>
    <circle cx="20" cy="45" r="7" fill="oklch(0.42 0.006 70)"/>
    <circle cx="42" cy="44.5" r="10" fill="oklch(0.80 0.14 86)"/></svg>`;
  const syncInd = (st = P.sync) => {
    const i = x().ind;
    if (st === 'syncing') return `<span class="sync" role="status">${I('history', 16, 2).replace('class="ic', 'class="spin ic')}${i.syncing}</span>`;
    if (st === 'waiting') return `<span class="sync" role="status"><i class="dot hollow" aria-hidden="true"></i>${i.waiting(3)}</span>`;
    if (st === 'offline') return `<span class="sync" role="status">${I('cloud', 16)}${i.offline(3)}</span>`;
    if (st === 'reconnect') return `<a class="sync-btn key" href="${href('settings.html', { sync: 'reconnect' })}">${I('cloud', 16)}${i.reconnect}</a>`;
    if (st === 'needed') return `<span class="sync" role="status">${I('cloud', 16)}${i.needed}</span>`;
    if (st === 'busy') return `<span class="sync err" role="status">${I('alert', 16, 2)}${i.busy}</span>`;
    if (st === 'file') return `<span class="sync err" role="status">${I('alert', 16, 2)}${i.file}</span>`;
    return `<span class="sync" role="status"><i class="dot" aria-hidden="true"></i>${i.synced}</span>`;
  };
  const metaOf = (e) => `<small class="meta"><span>${TS.time(e.at)} ${E(TS.wallet(e.wallet).name)}</span>${
    e.transferId ? `<span class="xf" aria-label="${m().transfer}">${I('transfer', 14, 2)}${E(TS.transferNote(e))}</span>` : e.tags.map((t) => `<span class="tg">${E(t)}</span>`).join('')}</small>`;
  const rowInner = (e) => `<span class="d"><b>${E(e.desc)}</b>${metaOf(e)}</span><span class="amt ${e.kind === 'income' ? 'inc' : 'exp'}">${TS.entryAmount(e)}</span>`;
  const row = (e) => `<li><a class="row" href="${href('entry.html', { state: 'edit', id: e.id })}" data-sel="${e.id}"${S.sel === e.id ? ' aria-current="true"' : ''}>${rowInner(e)}</a></li>`;
  const dayGroups = (list) => TS.groupByDay(list).map((g) => `<h3 class="day">${g.label}</h3><ul class="rows">${g.items.map(row).join('')}</ul>`).join('');
  const slide = (label, opts, cur, cls = '') => {
    const i = Math.max(0, opts.findIndex((o) => o.v === cur));
    return `<div class="slide ${cls}" role="radiogroup" aria-label="${label}" style="--n:${opts.length};--i:${i}"><span class="thumb" aria-hidden="true"></span>${
      opts.map((o) => `<button role="radio" aria-checked="${o.v === cur}" ${o.attr || `data-set="${o.k}:${o.v}"`}>${o.label}</button>`).join('')}</div>`;
  };
  const kindSwitch = (key, cur) => slide(m().type, ['expense', 'income', 'transfer'].map((v) => ({ k: key, v, label: m()[v] })), cur);
  const langSlide = (full) => slide(x().language, [{ v: 'en', label: 'English', attr: 'data-pref="lang:en"' }, { v: 'id', label: full ? 'Bahasa Indonesia' : 'Indonesia', attr: 'data-pref="lang:id"' }], TS.lang);
  const totalsReadout = (hint) => {
    const t = totals();
    return `<section class="readout ro-totals" aria-label="${m().totals}"><div class="ro-label"><span>${m().totals}</span>${hint ? `<span>${m().totalsHint}</span>` : ''}</div>${
      t.length ? t.map((r, i) => `<div class="ro-row ${i ? 'sm' : ''}"><span class="ro-cur">${TS.curLabel(r.currency)}</span><span class="ro-num${r.amount < 0 ? ' neg' : ''}">${r.amount < 0 ? '−' : ''}${TS.num(r.amount)}</span></div>`).join('')
        : `<p class="ro-empty">${x().noTotals}</p>`}</section>`;
  };
  const tile = (w) => `<a class="tile ${w.balance < 0 ? 'neg' : ''}" href="${href('wallet.html', { id: w.id })}"><span class="n">${E(w.name)}</span><span><span class="b">${TS.fmt(w.balance, w.currency)}</span>${
    w.balance < 0 ? `<span class="warn">${I('alert', 14, 2)}${m().belowZero}</span>` : ''}</span></a>`;
  const toast = (kind) => {
    if (kind === 'undo') return `<div class="toast ${PHONE_FAB() ? 'over-fab' : ''}" role="status" aria-live="polite"><span class="msg">${x().toastDeleted}</span><button class="act" data-set="toast:">${x().undo}</button></div>`;
    if (kind === 'update') return `<div class="toast ${PHONE_FAB() ? 'over-fab' : ''}" role="status" aria-live="polite"><span class="msg">${x().toastUpdate}</span><button class="act">${x().reload}</button></div>`;
    if (kind === 'saved') return `<div class="toast ${PHONE_FAB() ? 'over-fab' : ''}" role="status" aria-live="polite"><span class="msg">${x().toastSaved}</span></div>`;
    return '';
  };
  let PHONE_FAB = () => true;
  const amountSize = (s, base) => (s.length <= 13 ? base : s.length <= 16 ? base - 6 : s.length <= 19 ? base - 11 : base - 15);
  const nextActive = (id) => { const l = active(); const i = l.findIndex((w) => w.id === id); return l[(i + 1) % l.length].id; };

  /* ================= Shell ================= */
  function shell(o) {
    // o: { nav, title, header, main, detail, overlay, fab, toastKind }
    const navKey = o.nav;
    PHONE_FAB = () => o.fab !== false;
    const side = `<aside class="side" aria-label="${m().app}">
      <div class="brand">${TS.mark(30)}<span>${m().app}</span></div>
      <nav class="snav">${NAV.map((k) => `<a href="${href(PAGE[k])}"${k === navKey ? ' aria-current="page"' : ''}>${I(k, 22)}<span>${m().nav[k]}</span></a>`).join('')}</nav>
      <a class="addbtn commit" href="${href('entry.html')}">${I('plus', 22, 2.25)}<span>${m().add}</span></a>
      <div class="sfoot">${syncInd()}</div></aside>`;
    const bottom = o.nav === false ? '' : `<nav class="nav" aria-label="${m().app}">${NAV.map((k) => `<a href="${href(PAGE[k])}"${k === navKey ? ' aria-current="page"' : ''}>${I(k, 22)}<span>${m().nav[k]}</span></a>`).join('')}</nav>`;
    const fab = o.fab === false || o.nav === false ? '' : `<a class="fab commit" href="${href('entry.html')}" aria-label="${m().add}">${I('plus', 28, 2.25)}</a>`;
    return `<div class="shell${o.detail ? ' has-detail' : ''}">${side}
      <main class="main">${o.header || ''}<div class="main-inner">${o.main}</div></main>
      ${o.detail ? `<section class="detail" aria-label="${m().editEntry}">${o.detail}</section>` : ''}</div>
      ${bottom}${fab}${o.overlay || ''}${toast(o.toastKind || P.toast)}`;
  }
  const header = (title, opts = {}) => `<header class="hd">${opts.back ? `<a class="back" href="${opts.back}">${I('chevLeft', 20, 2)}${x().back}</a>` : (opts.brand
    ? `<span class="brand">${TS.mark(28)}<span>${m().app}</span></span><span class="title tablet-only">${title}</span>` : `<h1 class="title">${title}</h1>`)}<div class="hd-tools">${opts.tools || ''}<span class="phone-only">${syncInd()}</span></div></header>`;

  /* ================= Entry editor (tablet detail pane) ================= */
  function detailEditor(id) {
    const e = TS.entries.find((y) => y.id === id);
    if (!e) return `<div class="empty"><div class="readout"><p class="ro-empty">${m().recent}</p></div></div>`;
    const kind = e.transferId ? 'transfer' : e.kind, w = TS.wallet(e.wallet);
    const pair = e.transferId ? TS.entries.find((y) => y.transferId === e.transferId && y.id !== e.id) : null;
    const sg = kind === 'transfer' ? `<span class="sg xf" aria-hidden="true">${I('transfer', 26, 2)}</span>` : `<span class="sg ${kind === 'income' ? 'inc' : 'exp'}">${kind === 'income' ? '+' : '−'}</span>`;
    const amt = TS.fmt(e.amount, w.currency);
    const walletField = pair
      ? `<div class="field" style="margin-top:14px"><span class="fl">${m().from}, ${m().to}</span><div class="slotbox"><b>${E(TS.wallet(e.kind === 'expense' ? e.wallet : pair.wallet).name)}</b>${I('transfer', 16, 2)}<b>${E(TS.wallet(e.kind === 'expense' ? pair.wallet : e.wallet).name)}</b></div></div>`
      : `<label class="field" style="margin-top:14px"><span class="fl">${m().wallet}</span><span class="slotbox"><b style="flex:1">${E(w.name)}</b><span class="cur" style="font-size:13px;color:var(--color-fg-muted)">${w.currency}</span>${I('chevDown', 18)}</span></label>`;
    return `<div class="sh-hd"><h2>${m().editEntry}</h2><a class="kx key" href="${href(location.pathname.split('/').pop(), { state: P.state === 'default' ? null : P.state })}" aria-label="${m().close}">${I('x', 18, 2)}</a></div>
      <section class="readout ro-entry" style="margin:10px 0 0;min-height:112px" aria-label="${m().amount}"><div class="ro-label"><span>${m().amount}</span><span>${w.currency}</span></div>
        <div class="ro-amt" style="font-size:${amountSize(amt, 44)}px">${sg}<span>${amt}</span></div></section>
      ${pair ? '' : `<div style="margin-top:12px">${kindSwitch('dkind', kind).replace(/data-set="dkind:transfer"/, 'disabled')}</div>`}
      <label class="field" style="margin-top:14px"><span class="fl">${m().description}</span><span class="slotbox"><input value="${E(e.desc)}" aria-label="${m().description}"></span></label>
      ${walletField}
      ${pair ? '' : `<div class="field" style="margin-top:14px"><span class="fl">${m().tags}</span><div class="opts">${e.tags.map((t) => `<span class="opt on">${E(t)}</span>`).join('')}<button class="opt">${I('plus', 16, 2)}${m().addTag}</button></div></div>`}
      <div class="field" style="margin-top:14px"><span class="fl">${m().occurredAt}</span><div class="timefields" style="padding:0"><span class="slotbox" style="flex:1.3"><input type="date" value="${e.at.slice(0, 10)}" aria-label="${x().date}"></span><span class="slotbox" style="flex:1"><input type="time" value="${e.at.slice(11, 16)}" aria-label="${x().time}"></span></div></div>
      <div style="display:flex;gap:10px;margin-top:auto;padding-top:18px"><button class="btn key danger">${I('trash', 19)}${m().delete}</button><button class="btn lg commit" style="flex:1">${I('check', 20, 2.25)}${m().save}</button></div>`;
  }

  /* ================= Screens ================= */
  const SCREENS = {};

  SCREENS.home = () => {
    const empty = P.state === 'empty';
    if (empty) TS.wallets.length = 0;
    const main = empty
      ? `${totalsReadout(false)}<div class="empty"><h2>${x().emptyTitle}</h2><p>${x().emptyBody}</p><a class="btn lg ink" href="${href('wallets.html', { state: 'new' })}">${I('plus', 20, 2.25)}${x().createFirst}</a></div>`
      : `${totalsReadout(isTablet())}
        <div class="sec"><h2>${m().wallets}</h2></div><div class="tiles">${active().map(tile).join('')}</div>
        <div class="sec"><h2>${m().recent}</h2><a class="link" href="${href('history.html')}">${m().seeAll}</a></div>
        <ul class="rows">${TS.entries.slice(0, 10).map(row).join('')}</ul>`;
    return shell({ nav: 'home', header: header(m().nav.home, { brand: true }), main, fab: !empty, detail: !empty && isTablet() ? detailEditor(S.sel || 'e1') : '' });
  };

  SCREENS.history = () => {
    const f = { type: S.ftype || null, tags: S.ftags || [], wallet: S.fw || null, range: S.frange || null, q: S.q || '' };
    const list = TS.filterEntries(f);
    const PAGE_SIZE = 20; // the app uses 100; 20 here so "Show more" is visible with the sample data
    const shown = list.slice(0, S.more ? PAGE_SIZE * 2 : PAGE_SIZE);
    const chips = [];
    if (S.fw) chips.push(`<button class="achip" data-set="fw:null" aria-label="${E(TS.wallet(S.fw).name)}, ${m().close}">${E(TS.wallet(S.fw).name)}${I('x', 15, 2.25)}</button>`);
    if (S.ftype) chips.push(`<button class="achip" data-set="ftype:null">${m()[S.ftype]}${I('x', 15, 2.25)}</button>`);
    (S.ftags || []).forEach((t) => chips.push(`<button class="achip" data-pick="ftags:${t}">${E(t)}${I('x', 15, 2.25)}</button>`));
    if (S.frange) chips.push(`<button class="achip" data-set="frange:null">${m()[S.frange]}${I('x', 15, 2.25)}</button>`);
    const main = `<div class="hbar"><label class="search">${I('search', 19)}<input placeholder="${m().searchPh}" aria-label="${m().searchPh}" value="${E(S.q || '')}"></label>
        <button class="fbtn key" data-toggle="sheet" aria-haspopup="dialog">${I('filter', 18)}<span>${m().filters}</span>${chips.length ? `<b class="badge">${chips.length}</b>` : ''}</button></div>
      ${chips.length ? `<div class="achips">${chips.join('')}<button class="link" data-clear="1">${m().clearAll}</button></div>` : ''}
      ${list.length ? dayGroups(shown) + (list.length > shown.length ? `<div class="more"><button class="btn key" data-toggle="more">${m().showMore}</button></div><p class="count-note">${x().showing(shown.length, list.length)}</p>` : '')
        : `<div class="empty"><div class="readout"><p class="ro-empty">${x().noMatch}</p></div><button class="btn key" data-clear="1">${m().clearAll}</button></div>`}`;
    return shell({ nav: 'history', header: header(m().history), main, fab: !S.sheet, overlay: S.sheet ? filterSheet(TS.filterEntries(f).length) : '', detail: isTablet() ? detailEditor(S.sel || 'e1') : '' });
  };
  function filterSheet(n) {
    const tags = S.moreTags ? TAGS().map((t) => t.tag) : ['dapur', 'pasar', 'pesanan', 'kopi', 'listrik', 'transport', 'belanja'];
    return `<div class="scrim" data-toggle="sheet"></div>
      <section class="sheet" role="dialog" aria-modal="true" aria-label="${m().filters}">
        <div class="grab" aria-hidden="true"></div>
        <div class="sh-hd"><h2>${m().filters}</h2><button class="link" data-clear="1">${m().clearAll}</button><button class="kx key" data-toggle="sheet" aria-label="${m().close}">${I('x', 18, 2)}</button></div>
        <div class="grp"><h3>${m().wallet}</h3><div class="opts">${[{ id: null, name: m().allWallets }, ...TS.wallets].map((w) => { const on = (S.fw || null) === w.id;
          return `<button class="opt lg" aria-pressed="${on}" data-set="fw:${w.id || 'null'}">${E(w.name)}</button>`; }).join('')}</div></div>
        <div class="grp"><h3>${m().type}</h3>${slide(m().type, [{ k: 'ftype', v: 'null', label: m().all }, ...['expense', 'income', 'transfer'].map((v) => ({ k: 'ftype', v, label: m()[v] }))], S.ftype || 'null', 'n4')}</div>
        <div class="grp"><h3>${m().tags}</h3><div class="opts">${tags.map((t) => `<button class="opt lg" aria-pressed="${(S.ftags || []).includes(t)}" data-pick="ftags:${t}">${E(t)}</button>`).join('')}${
          S.moreTags ? '' : `<button class="opt lg" data-toggle="moreTags">${I('plus', 16, 2)}${m().showMore}</button>`}</div></div>
        <div class="grp"><h3>${m().dateRange}</h3><div class="opts">${['thisMonth', 'lastMonth', 'last30', 'custom'].map((r) => `<button class="opt lg" aria-pressed="${S.frange === r}" data-set="frange:${r}">${r === 'custom' ? I('calendar', 16) : ''}${m()[r]}</button>`).join('')}</div></div>
        <button class="btn lg block ink" data-toggle="sheet">${m().showN(n)}</button>
      </section>`;
  }

  SCREENS.entry = () => {
    const st = P.state;
    const edit = st === 'edit';
    const base = edit ? TS.entries.find((e) => e.id === (q.get('id') || 'e1')) : null;
    const kind = S.kind;
    const isT = kind === 'transfer';
    const src = TS.wallet(isT ? S.from : S.wallet);
    const cur = src.currency;
    let to = TS.wallet(S.to);
    if (isT && (!to || to.id === src.id || to.currency !== cur)) to = active().find((w) => w.id !== src.id && w.currency === cur) || null;
    const amtText = TS.typedAmount(S.amount, cur);
    const zero = !S.amount;
    const sg = isT ? `<span class="sg xf" aria-hidden="true">${I('transfer', 26, 2)}</span>` : `<span class="sg ${kind === 'income' ? 'inc' : 'exp'}">${kind === 'income' ? '+' : '−'}</span>`;
    const dec = TS.lang === 'id' ? ',' : '.';
    const walletRows = isT
      ? `<div class="frow"><span class="lab">${m().from}</span><button class="fval" data-set="from:${nextActive(src.id)}"><b>${E(src.name)}</b><span class="cur">${src.currency}</span>${I('chevDown', 18)}</button></div>
         <div class="frow"><span class="lab">${m().to}</span><div class="opts one">${active().filter((w) => w.id !== src.id).map((w) => w.currency !== cur
          ? `<span class="opt na" aria-disabled="true" title="${w.currency}">${E(w.name)}</span>`
          : `<button class="opt" aria-pressed="${!!(to && to.id === w.id)}" data-set="to:${w.id}">${E(w.name)}</button>`).join('')}</div></div>
         ${active().some((w) => w.currency !== cur) ? `<p class="xf-hint">${x().sameCur(cur)}</p>` : ''}`
      : `<div class="frow"><span class="lab">${m().wallet}</span><button class="fval" data-set="wallet:${nextActive(src.id)}"><b>${E(src.name)}</b><span class="cur">${src.currency}</span>${I('chevDown', 18)}</button></div>`;
    const tagsRow = S.tagOpen
      ? `<div class="frow"><span class="lab">${m().tags}</span><div class="tagin" role="combobox" aria-expanded="true" aria-controls="sugg">${(S.tags || []).map((t) => `<button class="opt on" data-pick="tags:${t}" aria-label="${E(t)}, ${m().delete}">${E(t)}</button>`).join('')}<input value="pa" aria-label="${m().addTag}" aria-autocomplete="list"></div>
          <div class="suggest" role="listbox" id="sugg">${['pasar', 'parkir', 'pesanan', 'perbaikan'].filter((t) => !(S.tags || []).includes(t)).slice(0, 4).map((t, i) => `<button role="option" aria-selected="${i === 0}" data-pick="tags:${t}"><span>${t.startsWith('pa') ? `<mark>pa</mark>${t.slice(2)}` : t.replace('pa', '<mark>pa</mark>')}</span><small>${x().usedN(TAGS().find((y) => y.tag === t)?.n || 0)}</small></button>`).join('')}
            <button role="option" aria-selected="false"><span>${x().newTag('pa')}</span></button></div></div>`
      : `<div class="frow"><span class="lab">${m().tags}</span><div class="opts one">${[...new Set([...(S.tags || []), 'dapur', 'pasar', 'belanja', 'transport'])].slice(0, 4).map((t) => `<button class="opt" aria-pressed="${(S.tags || []).includes(t)}" data-pick="tags:${t}">${E(t)}</button>`).join('')}<button class="opt" data-toggle="tagOpen" aria-label="${m().addTag}">${I('plus', 16, 2)}</button></div></div>`;
    const whenRow = S.timeOpen || edit
      ? `<div class="frow"><span class="lab">${m().when}</span><div class="timefields"><span class="slotbox" style="flex:1.25"><input type="date" value="${(base ? base.at : '2026-12-12T09:41').slice(0, 10)}" aria-label="${x().date}"></span><span class="slotbox" style="flex:1"><input type="time" value="${(base ? base.at : '2026-12-12T09:41').slice(11, 16)}" aria-label="${x().time}"></span></div></div>`
      : `<div class="frow"><span class="lab">${m().when}</span><span class="now">${m().now}</span><button class="chg" data-toggle="timeOpen">${I('clock', 18)}${m().changeTime}</button></div>`;
    const K = (k, label, cls = '', aria) => `<button class="k ${cls}" data-key="${k}" aria-label="${aria || label}">${label}</button>`;
    const err = st === 'error';
    const main = `<div class="entry">
      <div class="add-top"><a class="kx key" href="${href('home.html')}" aria-label="${m().close}">${I('x', 20, 2)}</a><h1>${edit ? m().editEntry : m().add}</h1>${edit ? `<button class="del-link">${I('trash', 18)}<span class="vh">${m().delete}</span></button>` : '<span class="spacer"></span>'}</div>
      <section class="readout ro-entry" aria-label="${m().amount}"${err ? ' style="box-shadow:var(--readout-shadow),inset 0 0 0 1.5px var(--readout-exp)"' : ''}>
        <div class="ro-label"><span>${err ? `<span style="color:var(--readout-exp);font-weight:600">${x().amountErr}</span>` : m().amount}</span><span>${E(isT && to ? src.name + ' → ' + to.name : src.name)}</span></div>
        <div class="ro-amt${zero ? ' zero' : ''}" style="font-size:${amountSize(amtText, 40)}px">${sg}<span>${amtText}</span><i class="caret" aria-hidden="true"></i></div>
      </section>
      ${edit && base && base.transferId ? '' : kindSwitch('kind', kind)}
      <div class="fields">${walletRows}${tagsRow}${whenRow}</div>
      <label class="desc${err ? ' err' : ''}"><span class="dl"><span>${m().description}</span>${err ? `<span style="color:var(--color-expense);font-weight:600">${x().descErr}</span>` : ''}</span><input value="${E(S.desc || '')}" placeholder="${m().descPh}" aria-required="true" maxlength="200"></label>
      <div class="keypad" role="group" aria-label="${m().amount}">
        ${K('1', '1')}${K('2', '2')}${K('3', '3')}${K('del', I('backspace', 28, 1.75), 'fn', 'Backspace')}
        ${K('4', '4')}${K('5', '5')}${K('6', '6')}
        ${K('7', '7')}${K('8', '8')}${K('9', '9')}
        ${K('000', '000', 'k3')}${K('0', '0')}${K(',', dec, 'dec', 'Decimal separator')}
        <a class="k save commit" href="${href('home.html', { toast: 'saved' })}">${I('check', 26, 2.25)}<b>${m().save}</b></a>
      </div></div>`;
    return shell({ nav: false, main, fab: false });
  };

  SCREENS.wallets = () => {
    const st = P.state;
    const list = active().slice().sort(byName);
    const arch = TS.wallets.filter((w) => w.archived);
    const item = (w) => `<a class="item" href="${href('wallet.html', { id: w.id })}"${isTablet() && (q.get('id') || 'w3') === w.id ? ' aria-current="true"' : ''}><span class="d"><b>${E(w.name)}</b><small>${w.currency}${w.archived ? ', ' + x().archivedTag : ''}</small></span>
      <span class="end"><span class="val amt${w.balance < 0 ? ' neg' : ''}">${TS.fmt(w.balance, w.currency)}</span>${I('chevRight', 18)}</span></a>`;
    const main = `<div class="group">${list.map(item).join('')}</div>
      ${list.some((w) => w.balance < 0) ? `<p class="note">${I('alert', 15, 2)}<span>${E(list.find((w) => w.balance < 0).name)}: ${m().belowZero}</span></p>` : ''}
      <button class="collapse" data-toggle="archOpen" aria-expanded="${!!S.archOpen}">${x().archivedN(arch.length)}${I(S.archOpen ? 'chevDown' : 'chevRight', 18)}</button>
      ${S.archOpen ? `<div class="group">${arch.map(item).join('')}</div>` : ''}
      <div style="margin:16px 16px 0"><button class="btn key" data-set="form:new">${I('plus', 18, 2.25)}${x().newWallet}</button></div>`;
    let overlay = '';
    if (S.form) overlay = walletForm(S.form);
    return shell({ nav: 'wallets', header: header(x().walletsTitle), main, overlay, detail: isTablet() ? walletDetail(TS.wallet(q.get('id') || 'w3'), true) : '' });
  };
  function currencyList(query) {
    const loc = TS.locale();
    const dn = new Intl.DisplayNames([loc], { type: 'currency' });
    const all = (Intl.supportedValuesOf ? Intl.supportedValuesOf('currency') : ['IDR', 'USD', 'SGD', 'EUR', 'MYR', 'JPY', 'AUD']);
    const pinned = ['IDR', 'USD', 'SGD', 'EUR', 'MYR', 'JPY'];
    const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const match = (c) => !query || norm(c).includes(norm(query)) || norm(dn.of(c) || '').includes(norm(query));
    const p = pinned.filter(match), rest = all.filter((c) => !pinned.includes(c) && match(c));
    return { p: p.map((c) => [c, dn.of(c)]), rest: rest.map((c) => [c, dn.of(c)]) };
  }
  function walletForm(mode) {
    const editW = mode === 'locked' ? TS.wallet('w3') : null;
    const picker = mode === 'picker';
    if (picker) {
      const { p, rest } = currencyList('dol');
      const opt = ([c, n]) => `<button class="item" role="option" aria-selected="${c === 'USD'}"><span class="cur-code">${c}</span><span class="d"><b>${E(n)}</b></span>${c === 'USD' ? I('check', 18, 2.25) : ''}</button>`;
      return `<div class="scrim" data-set="form:null"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${x().currency}">
        <div class="grab" aria-hidden="true"></div>
        <div class="sh-hd"><button class="kx key" data-set="form:new" aria-label="${x().back}">${I('chevLeft', 18, 2)}</button><h2>${x().currency}</h2></div>
        <label class="search" style="margin-top:6px">${I('search', 19)}<input value="dol" aria-label="${x().searchCur}" placeholder="${x().searchCur}"></label>
        ${p.length ? `<div class="grp"><h3>${x().common}</h3><div class="group" style="margin:0" role="listbox">${p.map(opt).join('')}</div></div>` : ''}
        <div class="grp"><h3>${x().allCur}</h3><div class="group" style="margin:0" role="listbox">${rest.slice(0, 8).map(opt).join('')}</div></div>
      </section>`;
    }
    const dn = new Intl.DisplayNames([TS.locale()], { type: 'currency' });
    const curCode = editW ? editW.currency : 'IDR';
    return `<div class="scrim" data-set="form:null"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${editW ? x().editWallet : x().newWallet}">
      <div class="grab" aria-hidden="true"></div>
      <div class="sh-hd"><h2>${editW ? x().editWallet : x().newWallet}</h2><button class="kx key" data-set="form:null" aria-label="${m().close}">${I('x', 18, 2)}</button></div>
      <label class="field" style="margin-top:8px"><span class="fl">${x().name}</span><span class="slotbox"><input value="${editW ? E(editW.name) : ''}" placeholder="${x().namePh}" maxlength="60"></span></label>
      <div class="field" style="margin-top:14px"><span class="fl">${x().currency}</span>
        ${editW ? `<div class="lockbox">${I('alert', 18, 2)}<span><b>${curCode} ${E(dn.of(curCode))}</b>${x().locked}. ${x().lockedWhy}</span></div>`
          : `<button class="slotbox" style="width:100%" data-set="form:picker"><span class="cur-code">${curCode}</span><span style="flex:1;font-weight:600;text-align:left">${E(dn.of(curCode))}</span>${I('chevDown', 18)}</button>`}</div>
      <button class="btn lg block commit">${I('check', 20, 2.25)}${editW ? m().save : x().createWallet}</button>
    </section>`;
  }
  function walletDetail(w, inPane) {
    if (!w) return `<div class="empty"><div class="readout"><p class="ro-empty">${x().selectWallet}</p></div></div>`;
    const list = entriesOf(w.id).sort((a, b) => b.at.localeCompare(a.at));
    const neg = w.balance < 0;
    const canDelete = !list.length;
    const head = `<section class="readout wd-head"${inPane ? ' style="margin:10px 0 0"' : ''}><div class="ro-label"><span>${m().balance}</span><span>${w.currency}${w.archived ? ', ' + x().archivedTag : ''}</span></div>
      <div class="ro-row"><span class="ro-cur">${TS.curLabel(w.currency)}</span><span class="ro-num${neg ? ' neg' : ''}">${neg ? '−' : ''}${TS.num(w.balance)}</span></div>
      ${neg ? `<div class="ro-label" style="justify-content:flex-end;color:var(--readout-exp);font-weight:600">${I('alert', 14, 2)}&nbsp;${m().belowZero}</div>` : ''}</section>`;
    const acts = `<div class="wd-acts"${inPane ? ' style="margin:12px 0 0"' : ''}><button class="btn key" data-set="form:locked">${I('settings', 18)}${x().edit}</button><button class="btn key">${I('wallets', 18)}${w.archived ? x().unarchive : x().archive}</button>
      <button class="btn key danger" ${canDelete ? 'data-set="dlg:delete"' : 'aria-disabled="true"'}>${I('trash', 18)}${m().delete}</button></div>
      ${canDelete ? '' : `<p class="help"${inPane ? '' : ' style="margin:8px 20px 0"'}>${x().deleteHint}</p>`}`;
    const ents = list.length ? (inPane ? `<ul class="rows" style="padding:0;margin-top:6px">${list.slice(0, 6).map(row).join('')}</ul>` : dayGroups(list)) : `<p class="help" style="margin:16px 20px 0">${x().noEntries}</p>`;
    if (inPane) return `<div class="sh-hd"><h2>${E(w.name)}</h2></div>${head}${acts}<div class="sec" style="margin:14px 0 0"><h3>${x().entries}</h3></div>${ents}`;
    return { head, acts, ents };
  }
  SCREENS.wallet = () => {
    const w = TS.wallet(q.get('id') || (P.state === 'empty' || P.state === 'delete' ? 'w5' : P.state === 'katering' ? 'w2' : 'w3'));
    const d = walletDetail(w, false);
    const main = `${d.head}${d.acts}<div class="sec"><h2>${x().entries}</h2></div>${d.ents}`;
    let overlay = S.form ? walletForm(S.form) : '';
    if (S.dlg === 'delete') overlay += `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dq"><h2 id="dq">${x().deleteQ(E(w.name))}</h2><p>${x().deleteBody}</p>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink danger" style="color:var(--color-bg);background:var(--color-expense)">${I('trash', 18)}${m().delete}</button></div></div>`;
    return shell({ nav: 'wallets', header: `<header class="hd"><a class="back" href="${href('wallets.html')}">${I('chevLeft', 20, 2)}${x().walletsTitle}</a><div class="hd-tools"><span class="phone-only">${syncInd()}</span></div></header><h1 class="title" style="font-size:26px;font-weight:700;margin:0 20px 8px">${E(w.name)}</h1>`, main, overlay });
  };

  SCREENS.summary = () => {
    const month = P.state === 'empty' ? '2026-06' : '2026-12';
    const wid = P.state === 'wallet' ? 'w3' : null;
    const cards = monthly(month, wid);
    const tags = tagBreakdown(month, wid);
    const chartCur = S.ccur || 'IDR';
    const ser = series(chartCur, wid);
    const max = Math.max(1, ...ser.flatMap((s) => [s.inc, s.exp]));
    const W = 330, H = 150, gw = W / 6, bw = 15;
    const bars = ser.map((s, i) => {
      const x0 = i * gw + gw / 2 - bw - 1.5, hi = (s.inc / max) * H, he = (s.exp / max) * H, on = s.m === month;
      return `<g class="bar-btn" data-month="${s.m}">${on ? `<rect x="${i * gw + 3}" y="0" width="${gw - 6}" height="${H + 4}" rx="8" fill="var(--slot)"/>` : ''}
        <rect x="${x0}" y="${H - hi}" width="${bw}" height="${Math.max(hi, s.inc ? 2 : 0)}" rx="3" fill="var(--color-income)"/><rect x="${x0 + bw + 3}" y="${H - he}" width="${bw}" height="${Math.max(he, s.exp ? 2 : 0)}" rx="3" fill="var(--color-expense)"/>
        <text x="${i * gw + gw / 2}" y="${H + 22}" text-anchor="middle" class="${on ? 'on' : ''}">${monthName(s.m, 'short')}</text></g>`;
    }).join('');
    const table = `<table class="vh"><caption>${x().chartLabel(chartCur)}</caption><tr><th></th><th>${m().income}</th><th>${m().expense}</th></tr>${ser.map((s) => `<tr><th>${monthName(s.m)}</th><td>${TS.fmt(s.inc, chartCur)}</td><td>${TS.fmt(s.exp, chartCur)}</td></tr>`).join('')}</table>`;
    const wpick = `<button class="wpick key">${I('wallets', 18)}<span>${wid ? E(TS.wallet(wid).name) : x().allWallets}</span>${I('chevDown', 16)}</button>`;
    const top = `<div class="mbar"><div class="mswitch"><button class="kx" aria-label="${x().prevMonth}">${I('chevLeft', 20, 2)}</button><b>${monthName(month)}</b><button class="kx" aria-label="${x().nextMonth}">${I('chevRight', 20, 2)}</button></div>${wpick}</div>
      <p class="note">${I(wid ? 'transfer' : 'alert', 15, 2)}<span>${wid ? x().walletIncl : x().transfersNote}</span></p>`;
    if (!cards.length) {
      return shell({ nav: 'summary', header: header(x().summaryTitle), main: `${top}<div class="empty"><div class="readout"><p class="ro-empty">${x().emptyMonth(monthName(month))}</p></div></div>` });
    }
    const cardsHtml = `<div class="cards">${cards.map((c) => `<section class="readout ccard" aria-label="${c.currency}"><div class="ro-label"><b>${c.currency}</b><span>${monthName(month)}</span></div>
      <dl><dt>${m().income}</dt><dd class="inc">${TS.fmt(c.income, c.currency)}</dd><dt>${m().expense}</dt><dd class="exp">${TS.fmt(c.expense, c.currency)}</dd>
      <dt class="net">${x().net}</dt><dd class="net ${c.net < 0 ? 'exp' : 'inc'}">${c.net < 0 ? '−' : '+'}${TS.fmt(Math.abs(c.net), c.currency)}</dd></dl></section>`).join('')}</div>`;
    const curs = cards.map((c) => c.currency);
    const chart = `<section class="chart"><div class="chart-hd"><h3>${x().sixMonths}</h3>${curs.length > 1 ? `<div style="width:140px">${slide(x().currency, curs.map((c) => ({ k: 'ccur', v: c, label: c })), chartCur)}</div>` : ''}</div>
      <div class="legend"><span><i style="background:var(--color-income)"></i>${m().income}</span><span><i style="background:var(--color-expense)"></i>${m().expense}</span></div>
      <svg viewBox="-4 -8 ${W + 8} ${H + 36}" role="img" aria-label="${x().chartLabel(chartCur)}">${bars}</svg>${table}</section>`;
    const tagHtml = Object.entries(tags).map(([cur, rows]) => {
      const total = (cards.find((c) => c.currency === cur) || {}).expense || 1;
      return `<div class="sec"><h2>${x().byTag}, ${cur}</h2></div><div class="tagrows">${rows.slice(0, 8).map((r) => `<a class="tagrow" href="${href('history.html', { state: 'chips' })}"><b>${r.tag ? E(r.tag) : `<span style="color:var(--color-fg-muted)">${x().untagged}</span>`}</b><span class="amt">${TS.fmt(r.total, cur)}</span><span class="share" aria-hidden="true"><i style="width:${Math.min(100, (r.total / total) * 100).toFixed(1)}%"></i></span></a>`).join('')}</div>`;
    }).join('') + `<p class="foot">${x().overlap}</p>`;
    return shell({ nav: 'summary', header: header(x().summaryTitle), main: `${top}<div class="cols"><div>${cardsHtml}${chart}</div><div>${tagHtml}</div></div>` });
  };

  SCREENS.tags = () => {
    const st = P.state;
    const list = st === 'empty' ? [] : TAGS();
    const item = (t) => `<div class="item"><span class="d"><span class="opt" style="height:30px">${E(t.tag)}</span></span><span class="end"><span>${m().entriesN(t.n)}</span>
      <button class="kx" aria-haspopup="menu" aria-label="${E(t.tag)}" data-set="menu:${t.tag}">${I('more', 22)}</button></span>
      ${S.menu === t.tag ? `<div class="suggest" role="menu" style="left:auto;right:8px;top:48px;width:220px">${[['rename', 'settings', x().rename, `data-set="dlg:rename"`], ['view', 'history', x().viewEntries, ''], ['delete', 'trash', m().delete, `data-set="dlg:delete"`]].map(([k, ic, label, a]) => `<button role="menuitem" class="${k === 'delete' ? 'danger' : ''}" style="display:flex;gap:10px;align-items:center;min-height:44px;padding:0 12px;width:100%;font-size:15px;font-weight:500${k === 'delete' ? ';color:var(--color-expense)' : ''}" ${a}>${I(ic, 18)}${label}</button>`).join('')}</div>` : ''}</div>`;
    const main = list.length
      ? `<div class="hbar"><label class="search">${I('search', 19)}<input placeholder="${x().filterTags}" aria-label="${x().filterTags}"></label></div>
         <div class="sec"><h2>${x().tagsN(list.length)}</h2></div><div class="group">${list.map(item).join('')}</div>`
      : `<div class="empty"><div class="readout"><p class="ro-empty">${x().noTags}</p></div><p>${x().noTagsBody}</p></div>`;
    let overlay = '';
    const dlg = S.dlg;
    const kopiN = TAGS().find((t) => t.tag === 'ngopi')?.n || 0;
    if (dlg === 'rename') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="rq"><h2 id="rq">${x().renameTitle('ngopi')}</h2>
      <label class="field"><span class="fl">${x().name}</span><span class="slotbox"><input value="Kopi "></span></label><p class="help">${x().savedAs}: <code style="font-weight:700;color:var(--color-fg)">kopi</code></p>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink" data-set="dlg:merge">${m().save}</button></div></div>`;
    if (dlg === 'merge') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="mq"><h2 id="mq">${x().mergeQ('ngopi', 'kopi')}</h2><p>${x().mergeBody(kopiN, 'kopi')}</p>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink" data-set="dlg:null">${x().merge}</button></div></div>`;
    if (dlg === 'delete') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="xq"><h2 id="xq">${x().removeQ('pulsa')}</h2><p>${x().removeBody(TAGS().find((t) => t.tag === 'pulsa')?.n || 0)}</p>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink" style="background:var(--color-expense);color:var(--color-bg)" data-set="dlg:null">${x().removeTag}</button></div></div>`;
    return shell({ nav: 'settings', header: `<header class="hd"><a class="back" href="${href('settings.html')}">${I('chevLeft', 20, 2)}${x().settingsTitle}</a><div class="hd-tools"><span class="phone-only">${syncInd()}</span></div></header><h1 class="title" style="font-size:26px;font-weight:700;margin:0 20px 8px">${x().tagsTitle}</h1>`, main, overlay });
  };

  SCREENS.settings = () => {
    const XX = x();
    const theme = P.theme;
    const sync = P.sync;
    const syncText = XX.syncFull[sync] || XX.syncFull.synced;
    const syncAction = sync === 'reconnect' ? `<button class="btn lg block commit" style="margin-top:2px">${I('cloud', 20)}${XX.ind.reconnect}</button>`
      : sync === 'busy' || sync === 'file' ? `<button class="btn key">${I('history', 18)}${XX.retry}</button>` : sync === 'offline' || sync === 'syncing' ? '' : `<button class="btn key">${I('history', 18)}${XX.syncNow}</button>`;
    const main = `
      <section class="set-sec"><h2>${XX.language}</h2>${langSlide(true)}</section>
      <section class="set-sec"><h2>${XX.theme}</h2>${slide(XX.theme, ['system', 'light', 'dark'].map((v) => ({ v, label: XX[v], attr: `data-pref="theme:${v}"` })), theme)}<p class="set-note">${XX.deviceOnly}</p></section>
      <section class="set-sec"><h2>${XX.account}</h2><div class="group"><div class="item"><span class="avatar">S</span><span class="d"><b>Sari Wulandari</b><small>sari.w@example.com</small></span><button class="btn key" data-set="dlg:signout">${XX.signOut}</button></div></div></section>
      <section class="set-sec"><h2>${XX.syncTitle}</h2><div class="group"><div class="item stack"><div>${syncInd(sync === 'reconnect' ? 'needed' : sync)}</div>
        <p style="font-size:15px;line-height:1.45">${syncText}</p>${sync === 'synced' ? `<small class="path">${XX.lastSynced}</small>` : ''}${syncAction}</div>
        <div class="item"><span class="d"><b>${XX.storedIn}</b><small class="path">${XX.drivePath}</small></span></div></div></section>
      <section class="set-sec"><h2>${XX.backup}</h2><div class="group">
        <button class="item">${I('arrowDown', 20)}<span class="d"><b>${XX.exportJson}</b><small>${XX.exportJsonHint}</small></span></button>
        <button class="item">${I('arrowDown', 20)}<span class="d"><b>${XX.exportCsv}</b><small>${XX.exportCsvHint}</small></span></button>
        <button class="item" data-set="dlg:import">${I('arrowUp', 20)}<span class="d"><b>${XX.importBackup}</b><small>${XX.importHint}</small></span>${I('chevRight', 18)}</button></div></section>
      <section class="set-sec"><h2>${m().tags}</h2><div class="group"><a class="item" href="${href('tags.html')}">${I('tag', 20)}<span class="d"><b>${XX.manageTags}</b><small>${XX.tagsN(TAGS().length)}</small></span>${I('chevRight', 18)}</a></div></section>
      <section class="set-sec"><h2>${XX.appSec}</h2><div class="group"><div class="item"><span class="d"><b>${XX.install}</b><small>${XX.installHint}</small></span><button class="btn key">${I('arrowDown', 18)}${XX.install.split(' ')[0]}</button></div>
        <div class="item"><span class="d"><small>${XX.storageKept}</small></span></div></div></section>
      <section class="set-sec"><h2>${XX.about}</h2><div class="group"><a class="item" href="${href('privacy.html')}"><span class="d"><b>${XX.privacy}</b></span>${I('chevRight', 18)}</a><div class="item"><span class="d"><small>${XX.version}</small></span></div></div></section>`;
    let overlay = '';
    const dlg = S.dlg;
    if (dlg === 'import') overlay = `<div class="scrim" data-set="dlg:null"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${XX.importTitle}"><div class="grab" aria-hidden="true"></div>
      <div class="sh-hd"><h2>${XX.importTitle}</h2><button class="kx key" data-set="dlg:null" aria-label="${m().close}">${I('x', 18, 2)}</button></div>
      <div class="filecard">${I('arrowUp', 22)}<span><b>${XX.importFile}</b><small>${XX.importSummary}</small></span></div>
      <div class="grp"><h3>${XX.importHow}</h3>
        <button class="choice" data-set="dlg:null">${I('transfer', 22)}<span><b>${XX.mergeOpt}</b><small>${XX.mergeOptHint}</small></span></button>
        <button class="choice danger" data-set="dlg:replace">${I('alert', 22, 2)}<span><b>${XX.replaceOpt}</b><small>${XX.replaceOptHint}</small></span></button></div>
      <button class="btn lg block key" style="margin-top:14px" data-set="dlg:null">${m().cancel}</button></section>`;
    if (dlg === 'replace') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="rpq"><h2 id="rpq">${XX.replaceQ}</h2><p>${XX.replaceBody}</p>
      <div class="acts"><button class="btn key" data-set="dlg:import">${m().cancel}</button><button class="btn ink" style="background:var(--color-expense);color:var(--color-bg)" data-set="dlg:null">${XX.replaceGo}</button></div></div>`;
    if (dlg === 'signout') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="soq"><h2 id="soq">${XX.signOutQ}</h2>
      <button class="check" role="checkbox" aria-checked="${!S.keep}" data-toggle="keep"><span class="box${S.keep ? ' off' : ''}">${I('check', 16, 2.5)}</span><span><b>${XX.removeLocal}</b><small>${XX.removeLocalHint}</small></span></button>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink" data-set="dlg:pending">${XX.signOut}</button></div></div>`;
    if (dlg === 'pending') overlay = `<div class="scrim" data-set="dlg:null"></div><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="pq"><h2 id="pq">${XX.pendingQ(2)}</h2><p>${XX.pendingBody}</p>
      <div class="acts"><button class="btn key" data-set="dlg:null">${m().cancel}</button><button class="btn ink" style="background:var(--color-expense);color:var(--color-bg)" data-set="dlg:null">${XX.signOutAnyway}</button></div></div>`;
    return shell({ nav: 'settings', header: header(XX.settingsTitle), main, overlay });
  };

  SCREENS.signin = () => {
    const st = P.state, XX = x();
    const err = XX.signinErr[st];
    const offline = st === 'offline';
    return `<div class="signin"><div class="top">${langSlide()}</div><div class="card">
      <div class="hero">${TS.mark(88).replace('class="mark-svg"', 'class="mark-svg mark"')}<h1>${m().app}</h1><p class="lede">${XX.tagline}</p>
        <ul class="readout promise">${XX.promise.map((p, i) => `<li>${I(['wallets', 'cloud', 'check'][i], 18)}<span>${p}</span></li>`).join('')}</ul></div>
      <div class="act">${err ? `<div class="alert ${offline ? 'info' : ''}" role="${offline ? 'status' : 'alert'}">${I(offline ? 'cloud' : 'alert', 20, 2)}<span>${err}</span></div>` : ''}
        <button class="gbtn key"${offline ? ' disabled' : ''}><span class="g" aria-hidden="true">G</span>${XX.continueGoogle}</button>
        <p class="fine"><a href="${href('privacy.html')}">${XX.privacy}</a></p></div></div></div>`;
  };

  SCREENS.privacy = () => {
    const id = TS.lang === 'id';
    const T = id ? {
      h: 'Privasi', sum: ['Buku kas Anda hanya disimpan di perangkat Anda dan di Google Drive Anda sendiri.', 'Server Treasury tidak pernah menerima data buku kas atau kredensial Google Anda.', 'Tidak ada analitik dan tidak ada cookie selain milik login Google.'],
      s: [['Di mana data Anda disimpan', `<p>Treasury menyimpan buku kas (dompet dan entri) di perangkat ini terlebih dahulu, di penyimpanan browser. Saat Anda terhubung, Treasury menyinkronkan salinan ke satu berkas di Google Drive Anda: <code>.treasury/treasury-data.json</code>. Berkas itu milik Anda; Anda bisa membuka, memindahkan, atau menghapusnya kapan saja.</p>`],
        ['Akses yang diminta dari Google', `<p>Treasury hanya meminta izin <code>drive.file</code>. Dengan izin ini Treasury hanya bisa melihat berkas yang dibuatnya sendiri; berkas lain di Drive Anda tidak terlihat. Treasury juga membaca nama, alamat email, dan foto akun Google Anda untuk ditampilkan di Pengaturan.</p>`],
        ['Apa yang tidak kami lakukan', `<ul class="bul"><li>Server yang menjalankan Treasury hanya mengirim berkas aplikasi. Server itu tidak menerima buku kas, token, atau kata sandi Anda.</li><li>Tidak ada analitik, pelacak, atau iklan.</li><li>Tidak ada cookie selain yang dipakai Google untuk proses masuk.</li></ul>`],
        ['Cara menghapus semuanya', `<ol class="steps"><li>Di Pengaturan, pilih Keluar dan biarkan "Hapus data akun ini dari perangkat ini" tercentang.</li><li>Di Google Drive, pindahkan folder <code>.treasury</code> ke sampah lalu kosongkan sampah.</li><li>Di myaccount.google.com, buka Keamanan, lalu Koneksi pihak ketiga, dan hapus akses Treasury.</li></ol>`],
        ['Kontak', `<p>Pertanyaan tentang privasi: <span class="ph">alamat email dukungan</span>.</p>`]],
      upd: 'Terakhir diperbarui 12 Desember 2026', back: 'Kembali ke Treasury',
    } : {
      h: 'Privacy', sum: ['Your ledger is stored only on your device and in your own Google Drive.', "Treasury's server never receives your ledger data or your Google credentials.", "No analytics, and no cookies beyond Google's own sign-in."],
      s: [['Where your data lives', `<p>Treasury keeps your ledger (wallets and entries) on this device first, in the browser's storage. When you are online it syncs a copy to one file in your Google Drive: <code>.treasury/treasury-data.json</code>. The file is yours; you can open, move or delete it at any time.</p>`],
        ['What Treasury asks Google for', `<p>Treasury asks only for the <code>drive.file</code> permission. With it, Treasury can see only the files it created itself; nothing else in your Drive is visible to it. It also reads your Google account's name, email address and photo to show them in Settings.</p>`],
        ['What we do not do', `<ul class="bul"><li>The server that runs Treasury only sends the app's files. It never receives your ledger, your tokens or your password.</li><li>No analytics, trackers or ads.</li><li>No cookies other than the ones Google uses for signing in.</li></ul>`],
        ['How to delete everything', `<ol class="steps"><li>In Settings, choose Sign out and leave "Remove this account's data from this device" ticked.</li><li>In Google Drive, move the <code>.treasury</code> folder to the trash and empty the trash.</li><li>At myaccount.google.com, open Security, then Third-party connections, and remove Treasury's access.</li></ol>`],
        ['Contact', `<p>Questions about privacy: <span class="ph">support email address</span>.</p>`]],
      upd: 'Last updated 12 December 2026', back: 'Back to Treasury',
    };
    return `<div class="doc"><div class="bar"><a class="brand" href="${href('signin.html')}">${TS.mark(28)}<span>${m().app}</span></a><div class="langbox">${langSlide()}</div></div>
      <article><h1>${T.h}</h1><p class="updated">${T.upd}</p>
        <ul class="readout summary">${T.sum.map((s) => `<li>${I('check', 18, 2)}<span>${s}</span></li>`).join('')}</ul>
        ${T.s.map(([h, b]) => `<h2>${h}</h2>${b}`).join('')}
        <a class="btn key back" href="${href('signin.html')}">${I('chevLeft', 18, 2)}${T.back}</a></article></div>`;
  };

  SCREENS.system = () => {
    const XX = x();
    const states = ['synced', 'syncing', 'waiting', 'offline', 'reconnect', 'busy', 'file'];
    return `<div class="cat"><h1>${XX.catTitle}</h1><p class="lede">${XX.catLede}</p>
      <div class="sec"><h2>${XX.indStates}</h2></div>${states.map((s) => `<div class="demo"><span class="brand">${m().app}</span>${syncInd(s)}</div>`).join('')}
      <div class="sec"><h2>${XX.toasts}</h2></div><div class="tdemo">${toast('undo')}</div><div class="tdemo">${toast('update')}</div></div>`;
  };

  /* ================= State per screen, from ?state= ================= */
  const S = { sel: q.get('sel') || null };
  (function initState() {
    const st = P.state;
    if (P.screen === 'entry') {
      Object.assign(S, { kind: 'expense', amount: '186000', desc: 'Belanja pasar', wallet: 'w1', from: 'w1', to: 'w3', tags: ['dapur', 'pasar'] });
      if (st === 'income') Object.assign(S, { kind: 'income', amount: '2400000', desc: 'DP nasi kotak 80 porsi', wallet: 'w2', tags: ['pesanan'] });
      if (st === 'transfer') Object.assign(S, { kind: 'transfer', amount: '1500000', desc: 'Dana perbaikan atap', from: 'w1', to: 'w3', tags: [] });
      if (st === 'tags') Object.assign(S, { tagOpen: true, tags: ['dapur'] });
      if (st === 'time') S.timeOpen = true;
      if (st === 'error') Object.assign(S, { amount: '', desc: '', tags: [] });
      if (st === 'edit') { const e = TS.entries.find((y) => y.id === (q.get('id') || 'e1')); if (e) Object.assign(S, { kind: e.transferId ? 'transfer' : e.kind, amount: String(e.amount / 100).replace('.', ','), desc: e.desc, wallet: e.wallet, from: e.kind === 'expense' ? e.wallet : e.other, to: e.kind === 'expense' ? e.other : e.wallet, tags: e.tags.slice() }); }
    }
    if (P.screen === 'history') {
      if (st === 'filters' || st === 'chips') Object.assign(S, { ftype: TS.demoFilter.type, ftags: TS.demoFilter.tags.slice(), frange: TS.demoFilter.range });
      if (st === 'filters') S.sheet = true;
      if (st === 'empty') Object.assign(S, { ftype: 'income', ftags: ['dapur'], frange: 'thisMonth' });
    }
    if (P.screen === 'wallets') { if (st === 'archived') S.archOpen = true; if (st === 'new') S.form = 'new'; if (st === 'picker') S.form = 'picker'; if (st === 'locked') S.form = 'locked'; }
    if (P.screen === 'wallet') { if (st === 'delete') S.dlg = 'delete'; if (st === 'edit') S.form = 'locked'; }
    if (P.screen === 'tags') { if (st === 'menu') S.menu = 'ngopi'; if (['rename', 'merge', 'delete'].includes(st)) S.dlg = st; }
    if (P.screen === 'settings') { if (['import', 'replace', 'signout', 'pending'].includes(st)) S.dlg = st; }
  })();

  /* ================= Render and interaction ================= */
  function render() {
    applyTheme();
    const fn = SCREENS[P.screen];
    document.body.innerHTML = fn ? fn() : '';
  }
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-set],[data-toggle],[data-pick],[data-key],[data-pref],[data-clear],[data-sel]');
    if (!t) return;
    if (t.dataset.sel && !isTablet()) return; // phones follow the link to the full-screen editor
    if (t.tagName === 'A' && !t.dataset.sel) return;
    ev.preventDefault();
    if (t.dataset.sel) S.sel = t.dataset.sel;
    if (t.dataset.set) { const i = t.dataset.set.indexOf(':'); const k = t.dataset.set.slice(0, i), v = t.dataset.set.slice(i + 1); if (k === 'toast') P.toast = v; else S[k] = v === 'null' || v === '' ? null : v; if (k === 'dlg' || k === 'form') S.menu = null; }
    if (t.dataset.toggle) S[t.dataset.toggle] = !S[t.dataset.toggle];
    if (t.dataset.pick) { const [k, v] = t.dataset.pick.split(':'); const arr = (S[k] = (S[k] || []).slice()); const i = arr.indexOf(v); i >= 0 ? arr.splice(i, 1) : arr.push(v); }
    if (t.dataset.clear) Object.assign(S, { ftype: null, ftags: [], frange: null, fw: null });
    if (t.dataset.pref) { const [k, v] = t.dataset.pref.split(':'); P[k] = v; store.set(k, v); if (k === 'lang') TS.lang = v; }
    if (t.dataset.key) {
      const k = t.dataset.key; let a = S.amount || '';
      if (k === 'del') a = a.slice(0, -1);
      else if (k === '000') a = a ? a + '000' : '';
      else if (k === ',') { if (!a.includes(',')) a = (a || '0') + ','; }
      else if (!(a === '' && k === '0')) { if (!(a.includes(',') && a.split(',')[1].length >= 2)) a += k; }
      S.amount = a.slice(0, 13);
    }
    render();
  });
  // Typing digits on a hardware keyboard drives the keypad too (tablets, desktops).
  document.addEventListener('keydown', (ev) => {
    if (P.screen !== 'entry' || ev.target.closest('input')) return;
    const map = { Backspace: 'del', ',': ',', '.': ',' };
    const k = /^[0-9]$/.test(ev.key) ? ev.key : map[ev.key];
    if (!k) return;
    const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click();
  });
  let lastTablet = isTablet();
  window.addEventListener('resize', () => { if (isTablet() !== lastTablet) { lastTablet = isTablet(); render(); } });
  window.Rechner = { render, P, S };
  render();
})();
