/* Shared data, bilingual EN/ID copy, formatting, AppMark/GoogleMark/Lucide SVG helpers,
 * and accounting-book computation for all Treasury landing page directions.
 * Classic script (no ES modules) so every prototype opens directly via file:// as well as HTTP. */
(function () {
  const TL = {};

  /* Exact sample wallets & entries from docs/design/v2/shared/treasury-v2-sample.js
   * Every wallet starts at zero and sums to its exact closing balance. */
  TL.wallets = [
    { id: 'w1', name: 'Pribadi', currency: 'IDR', archived: false },
    { id: 'w2', name: 'Katering', currency: 'IDR', archived: false },
    { id: 'w3', name: 'Sewa rumah', currency: 'IDR', archived: false },
    { id: 'w4', name: 'Dollar savings', currency: 'USD', archived: false },
  ];

  TL.entries = [
    // w1 · Pribadi (IDR) -> Rp 4.812.500
    { id: 'e01', seq: 1, at: '2026-12-02T09:00', kind: 'income', amount: 850000000, wallet: 'w1', desc: 'Gaji Desember', tags: ['gaji'], transferId: null, other: null },
    { id: 'e02', seq: 2, at: '2026-12-05T18:20', kind: 'expense', amount: 38500000, wallet: 'w1', desc: 'Bayar internet rumah', tags: ['tagihan', 'rumah'], transferId: null, other: null },
    { id: 'e03', seq: 3, at: '2026-12-08T12:40', kind: 'expense', amount: 24650000, wallet: 'w1', desc: 'Makan siang tim', tags: ['makan'], transferId: null, other: null },
    { id: 'e04a', seq: 4, at: '2026-12-09T16:15', kind: 'expense', amount: 150000000, wallet: 'w1', desc: 'Modal belanja katering', tags: ['modal'], transferId: 't0', other: 'w2' },
    { id: 'e05', seq: 5, at: '2026-12-10T13:45', kind: 'expense', amount: 1800000, wallet: 'w1', desc: 'Ojek ke Pasar Baru', tags: ['transport'], transferId: null, other: null },
    { id: 'e06', seq: 6, at: '2026-12-11T08:30', kind: 'income', amount: 19300000, wallet: 'w1', desc: 'Reimburse parkir & tol', tags: ['transport'], transferId: null, other: null },
    { id: 'e07', seq: 7, at: '2026-12-12T07:42', kind: 'expense', amount: 18600000, wallet: 'w1', desc: 'Belanja pasar', tags: ['dapur', 'pasar'], transferId: null, other: null },
    { id: 'e08a', seq: 8, at: '2026-12-12T11:30', kind: 'expense', amount: 150000000, wallet: 'w1', desc: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', other: 'w3' },
    { id: 'e09', seq: 9, at: '2026-12-12T12:10', kind: 'expense', amount: 4500000, wallet: 'w1', desc: 'Coffee with Dimas', tags: ['ngopi'], transferId: null, other: null },

    // w2 · Katering (IDR) -> Rp 12.340.000
    { id: 'e10', seq: 10, at: '2026-12-03T10:00', kind: 'income', amount: 918700000, wallet: 'w2', desc: 'Pelunasan katering pemda', tags: ['pesanan'], transferId: null, other: null },
    { id: 'e04b', seq: 11, at: '2026-12-09T16:15', kind: 'income', amount: 150000000, wallet: 'w2', desc: 'Modal belanja katering', tags: ['modal'], transferId: 't0', other: 'w1' },
    { id: 'e11', seq: 12, at: '2026-12-10T15:30', kind: 'expense', amount: 32000000, wallet: 'w2', desc: 'Beras 25 kg, minyak 5 L', tags: ['dapur', 'belanja'], transferId: null, other: null },
    { id: 'e12', seq: 13, at: '2026-12-11T14:10', kind: 'expense', amount: 21200000, wallet: 'w2', desc: 'Kemasan kotak & sendok', tags: ['kemasan'], transferId: null, other: null },
    { id: 'e13', seq: 14, at: '2026-12-12T09:15', kind: 'income', amount: 240000000, wallet: 'w2', desc: 'DP nasi kotak 80 porsi', tags: ['pesanan'], transferId: null, other: null },
    { id: 'e14', seq: 15, at: '2026-12-12T10:03', kind: 'expense', amount: 21500000, wallet: 'w2', desc: 'Gas LPG 12 kg', tags: ['dapur'], transferId: null, other: null },

    // w3 · Sewa rumah (IDR) -> -Rp 1.250.000
    { id: 'e15', seq: 16, at: '2026-12-04T11:00', kind: 'income', amount: 20000000, wallet: 'w3', desc: 'Titipan iuran kebersihan', tags: ['rumah'], transferId: null, other: null },
    { id: 'e16', seq: 17, at: '2026-12-11T16:05', kind: 'expense', amount: 275000000, wallet: 'w3', desc: 'Perbaikan atap bocor', tags: ['rumah', 'perbaikan'], transferId: null, other: null },
    { id: 'e17', seq: 18, at: '2026-12-11T19:20', kind: 'expense', amount: 20000000, wallet: 'w3', desc: 'Token listrik PLN', tags: ['listrik'], transferId: null, other: null },
    { id: 'e08b', seq: 19, at: '2026-12-12T11:30', kind: 'income', amount: 150000000, wallet: 'w3', desc: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', other: 'w1' },

    // w4 · Dollar savings (USD) -> $1,240.50
    { id: 'e18', seq: 20, at: '2026-12-01T09:00', kind: 'income', amount: 80749, wallet: 'w4', desc: 'Client retainer Nov', tags: ['freelance'], transferId: null, other: null },
    { id: 'e19', seq: 21, at: '2026-12-09T20:00', kind: 'income', amount: 45000, wallet: 'w4', desc: 'Freelance invoice #14', tags: ['freelance'], transferId: null, other: null },
    { id: 'e20', seq: 22, at: '2026-12-11T08:00', kind: 'expense', amount: 1699, wallet: 'w4', desc: 'Spotify Family', tags: ['subscription'], transferId: null, other: null },
  ];

  TL.wallet = (id) => TL.wallets.find((w) => w.id === id) || TL.wallets[0];

  TL.walletBalance = (walletId) => {
    let bal = 0;
    for (const e of TL.entries) {
      if (e.wallet !== walletId) continue;
      bal += e.kind === 'income' ? e.amount : -e.amount;
    }
    return bal;
  };

  TL.totalsByCurrency = () => {
    const map = {};
    for (const w of TL.wallets) {
      map[w.currency] = (map[w.currency] || 0) + TL.walletBalance(w.id);
    }
    return Object.entries(map).map(([currency, amount]) => ({ currency, amount }));
  };

  TL.computeLedger = (walletId, opts = {}) => {
    const { range = 'all', tag = null } = opts;
    const from = range === 'recent' ? '2026-12-11' : null;
    const hasSubset = Boolean(tag);

    const chronological = TL.entries
      .filter((e) => e.wallet === walletId)
      .slice()
      .sort((a, b) => (a.at === b.at ? a.seq - b.seq : a.at < b.at ? -1 : 1));

    let running = 0;
    let broughtForward = 0;
    let hasPrior = false;
    const rows = [];

    for (const e of chronological) {
      const day = e.at.slice(0, 10);
      const delta = e.kind === 'income' ? e.amount : -e.amount;
      if (from && day < from) {
        broughtForward += delta;
        running += delta;
        hasPrior = true;
        continue;
      }
      running += delta;
      rows.push(Object.assign({}, e, {
        debit: e.kind === 'income' ? e.amount : 0,
        credit: e.kind === 'expense' ? e.amount : 0,
        balance: running,
      }));
    }

    const matched = tag ? rows.filter((r) => r.tags.includes(tag)) : rows;
    let totalDebit = 0;
    let totalCredit = 0;
    for (const r of matched) {
      totalDebit += r.debit;
      totalCredit += r.credit;
    }

    return {
      rows: matched.slice().reverse(),
      totalDebit,
      totalCredit,
      closingBalance: hasSubset
        ? totalDebit - totalCredit
        : (matched.length ? matched[matched.length - 1].balance : broughtForward),
      walletBalance: TL.walletBalance(walletId),
      broughtForward,
      showBroughtForward: Boolean(from) && hasPrior && !hasSubset,
      hideRunningBalance: hasSubset,
    };
  };

  /* Real Drive JSON snapshot matching src/lib/ledger/document.ts */
  TL.sampleJson = `{
  "app": "treasury",
  "version": 1,
  "updatedAt": "2026-12-12T12:10:04Z",
  "wallets": [
    { "id": "w_pribadi", "name": "Pribadi", "currency": "IDR", "archived": false },
    { "id": "w_katering", "name": "Katering", "currency": "IDR", "archived": false },
    { "id": "w_sewa", "name": "Sewa rumah", "currency": "IDR", "archived": false },
    { "id": "w_usd", "name": "Dollar savings", "currency": "USD", "archived": false }
  ],
  "entries": [
    {
      "id": "e_09",
      "walletId": "w_pribadi",
      "kind": "expense",
      "amount": 4500000,
      "description": "Coffee with Dimas",
      "tags": ["ngopi"],
      "occurredAt": "2026-12-12T12:10:00+07:00"
    },
    {
      "id": "e_08a",
      "walletId": "w_pribadi",
      "kind": "expense",
      "amount": 150000000,
      "transferId": "t_01",
      "description": "Dana perbaikan atap",
      "tags": ["rumah"],
      "occurredAt": "2026-12-12T11:30:00+07:00"
    }
  ]
}`;

  /* Bilingual copy — grounded in CONTEXT.md, SignInScreen.tsx, PrivacyPage.tsx, DESIGN.md */
  TL.copy = {
    en: {
      appName: 'Treasury',
      navLedger: 'Ledger',
      navStorage: 'Ownership',
      navCapabilities: 'Features',
      navPrivacy: 'Privacy',
      signInShort: 'Sign in',
      continueGoogle: 'Continue with Google',
      themeLight: 'Light',
      themeDark: 'Dark',
      heroTitle: 'A personal cash-flow ledger that lives in your own Google Drive.',
      heroTitleShort: 'Your wallets. Your cashbook. Your Drive.',
      heroLead: 'Track what came in and what went out across separate wallets and currencies. Saved on your device first for offline use, synced directly to one readable file in your Google Drive.',
      heroSubNote: 'Uses Google’s drive.file scope only. Our server never sees your ledger or your sign-in.',
      promises: [
        { key: 'local', title: 'Kept on this device first', body: 'Writes to local browser storage immediately, so recording entries works offline.' },
        { key: 'drive', title: 'Synced to your Google Drive', body: 'Merges entry by entry into My Drive › .treasury › treasury-data.json.' },
        { key: 'server', title: 'Zero server visibility', body: 'The host only serves app files. No backend database, no analytics, no trackers.' },
      ],
      interactiveHint: 'Interactive sample ledger — click any wallet or filter range',
      sampleBadge: 'Sample ledger',
      walletsGroup: 'Active wallets',
      rangeAll: 'Dec 2026',
      rangeRecent: '11–12 Dec',
      tagFilter: 'Filter: rumah',
      resetFilter: 'Reset',
      colDate: 'Date',
      colDesc: 'Description',
      colTags: 'Tags',
      colTransfer: 'Transfer',
      colDebit: 'Debit',
      colCredit: 'Credit',
      colBalance: 'Balance',
      broughtForward: 'Brought-forward balance',
      priorTo: 'Prior to 11 Dec 2026',
      totalDebit: 'Total debit',
      totalCredit: 'Total credit',
      closingBalance: 'Closing balance',
      filteredNet: 'Filtered net',
      subsetNote: 'Running balance dashed while a tag filter hides intermediate rows.',
      belowZero: 'Below zero',
      totalsTitle: 'Totals by currency',
      totalsHint: 'One total per currency, never silently converted.',
      toWallet: (n) => `To ${n}`,
      fromWallet: (n) => `From ${n}`,
      syncedDrive: 'Synced to Drive',
      drivePath: 'My Drive › .treasury › treasury-data.json',
      tabDesktop: 'Desktop ledger',
      tabPhone: 'Phone view',
      tabDrive: 'Drive JSON file',
      archHeading: 'Where your ledger actually lives',
      archLead: 'Your browser talks directly to Google Drive. There is no Treasury account server sitting in the middle.',
      archSteps: [
        { label: 'Local copy', place: 'IndexedDB on this device', detail: 'Every new wallet or entry saves locally first. Works on flights, basements, or weak mobile signal.' },
        { label: 'Drive copy', place: '.treasury/treasury-data.json', detail: 'When online, Treasury merges local and Drive changes entry by entry so the newest edit wins.' },
        { label: 'Portable backup', place: 'JSON & CSV anytime', detail: 'Export a complete JSON snapshot to restore anywhere, or CSV for spreadsheets. Import with Merge or Replace.' },
      ],
      privacyHeading: 'What stays yours vs. what our server sees',
      yoursCol: 'Stays with you',
      serverCol: 'Our server',
      privacyRows: [
        { topic: 'Wallets, entries & balances', yours: 'Device storage + your Google Drive', server: 'Never received (0 bytes)' },
        { topic: 'Google OAuth tokens', yours: 'Held in your browser session only', server: 'Never proxied or stored' },
        { topic: 'Drive access scope', yours: 'drive.file — only files Treasury creates', server: 'Cannot see other Drive files' },
        { topic: 'Analytics & cookies', yours: 'None — only Google’s sign-in session', server: 'No trackers, no ads' },
        { topic: 'Delete everything', yours: 'Sign out locally + trash .treasury in Drive', server: 'Nothing to request deletion for' },
      ],
      featuresHeading: 'Built for everyday cashbooks',
      features: [
        { title: 'Separate wallets, native currencies', body: 'Keep Personal, Catering, House rental, and USD savings apart. Each wallet has one currency, starts at zero, and can be archived without losing history.' },
        { title: 'True Debit, Credit & Running Balance', body: 'Income posts to Debit, expense posts to Credit. Narrow by date range to see an exact Brought-forward balance row at the boundary.' },
        { title: 'Linked same-currency transfers', body: 'Moving money from Pribadi to Sewa rumah links both halves automatically, keeping per-wallet balances accurate without inflating monthly totals.' },
        { title: 'Installable offline PWA in EN & ID', body: 'Works across phone, tablet, and desktop with a bottom drawer on mobile and compact accounting tables on wide screens, in English and Bahasa Indonesia.' },
      ],
      closingTitle: 'Start your own ledger in one sign-in.',
      closingBody: 'No separate password to remember and no subscription wall. Sign in with your Google account to create your first wallet.',
      readPrivacy: 'Read the full privacy policy',
      footerNote: 'Treasury — personal cash-flow ledger. Local-first, synced to your Google Drive.',
      signedInToast: 'In the live app, this opens Google’s account picker with drive.file scope.',
      backupTitle: 'Backup & portability',
      backupRows: [
        { format: 'JSON export', includes: 'All wallets (including archived), entries, transfers, tags', use: 'Complete backup & full restore (Merge or Replace)' },
        { format: 'CSV export', includes: 'Active entries with wallet, currency, kind, amount, tags', use: 'Open in Sheets, Excel, or accounting tools' },
      ],
      driveScopeNote: 'Treasury requests only drive.file. Nothing else in your Google Drive is readable or visible to the app.',
    },
    id: {
      appName: 'Treasury',
      navLedger: 'Buku kas',
      navStorage: 'Kepemilikan',
      navCapabilities: 'Fitur',
      navPrivacy: 'Privasi',
      signInShort: 'Masuk',
      continueGoogle: 'Lanjutkan dengan Google',
      themeLight: 'Terang',
      themeDark: 'Gelap',
      heroTitle: 'Buku kas pribadi yang tersimpan di Google Drive Anda sendiri.',
      heroTitleShort: 'Dompet Anda. Buku kas Anda. Drive Anda.',
      heroLead: 'Catat apa yang masuk dan apa yang keluar di berbagai dompet dan mata uang. Disimpan di perangkat Anda dulu agar jalan tanpa internet, lalu disinkronkan ke satu berkas di Google Drive Anda.',
      heroSubNote: 'Hanya memakai izin drive.file dari Google. Server kami tidak pernah melihat buku kas atau login Anda.',
      promises: [
        { key: 'local', title: 'Disimpan di perangkat ini dulu', body: 'Langsung ditulis ke penyimpanan lokal browser, sehingga mencatat tetap jalan saat offline.' },
        { key: 'drive', title: 'Disinkronkan ke Google Drive Anda', body: 'Menggabungkan perubahan per entri ke Drive Saya › .treasury › treasury-data.json.' },
        { key: 'server', title: 'Tanpa database server kami', body: 'Host hanya mengirim berkas aplikasi. Tanpa database pusat, tanpa analitik, tanpa pelacak.' },
      ],
      interactiveHint: 'Contoh buku kas interaktif — klik dompet atau rentang tanggal',
      sampleBadge: 'Contoh buku kas',
      walletsGroup: 'Dompet aktif',
      rangeAll: 'Des 2026',
      rangeRecent: '11–12 Des',
      tagFilter: 'Filter: rumah',
      resetFilter: 'Atur ulang',
      colDate: 'Tanggal',
      colDesc: 'Keterangan',
      colTags: 'Tag',
      colTransfer: 'Transfer',
      colDebit: 'Debit',
      colCredit: 'Kredit',
      colBalance: 'Saldo',
      broughtForward: 'Saldo pindahan',
      priorTo: 'Sebelum 11 Des 2026',
      totalDebit: 'Total debit',
      totalCredit: 'Total kredit',
      closingBalance: 'Saldo akhir',
      filteredNet: 'Selisih filter',
      subsetNote: 'Saldo berjalan dikosongkan saat filter tag menyembunyikan baris perantara.',
      belowZero: 'Di bawah nol',
      totalsTitle: 'Total per mata uang',
      totalsHint: 'Satu total per mata uang, tanpa konversi diam-diam.',
      toWallet: (n) => `Ke ${n}`,
      fromWallet: (n) => `Dari ${n}`,
      syncedDrive: 'Tersinkron ke Drive',
      drivePath: 'Drive Saya › .treasury › treasury-data.json',
      tabDesktop: 'Buku kas desktop',
      tabPhone: 'Tampilan ponsel',
      tabDrive: 'Berkas JSON Drive',
      archHeading: 'Di mana buku kas Anda sebenarnya berada',
      archLead: 'Browser Anda berhubungan langsung dengan Google Drive. Tidak ada server akun Treasury di tengahnya.',
      archSteps: [
        { label: 'Salinan lokal', place: 'IndexedDB di perangkat ini', detail: 'Setiap dompet atau entri baru disimpan lokal dulu. Tetap lancar tanpa sinyal.' },
        { label: 'Salinan Drive', place: '.treasury/treasury-data.json', detail: 'Saat online, Treasury menyelaraskan salinan lokal dan Drive per entri; editan terbaru yang menang.' },
        { label: 'Cadangan portabel', place: 'JSON & CSV kapan saja', detail: 'Ekspor JSON lengkap untuk pemulihan penuh, atau CSV untuk spreadsheet. Impor dengan Gabungkan atau Ganti.' },
      ],
      privacyHeading: 'Yang tetap milik Anda vs. yang dilihat server kami',
      yoursCol: 'Tetap di tangan Anda',
      serverCol: 'Server kami',
      privacyRows: [
        { topic: 'Dompet, entri & saldo', yours: 'Penyimpanan perangkat + Google Drive Anda', server: 'Tidak pernah diterima (0 byte)' },
        { topic: 'Token login Google', yours: 'Hanya di sesi browser Anda', server: 'Tidak pernah dilewatkan atau disimpan' },
        { topic: 'Izin akses Drive', yours: 'drive.file — hanya berkas buatan Treasury', server: 'Tidak bisa melihat berkas Drive lain' },
        { topic: 'Analitik & cookie', yours: 'Nihil — hanya sesi login milik Google', server: 'Tanpa pelacak, tanpa iklan' },
        { topic: 'Hapus semuanya', yours: 'Keluar di perangkat + hapus folder .treasury', server: 'Tidak ada data yang perlu diminta hapus' },
      ],
      featuresHeading: 'Dirancang untuk pencatatan kas harian',
      features: [
        { title: 'Dompet terpisah, mata uang asli', body: 'Pisahkan Pribadi, Katering, Sewa rumah, dan tabungan USD. Tiap dompet punya satu mata uang, mulai dari nol, dan bisa diarsipkan tanpa menghapus riwayat.' },
        { title: 'Debit, Kredit & Saldo Berjalan', body: 'Pemasukan masuk Debit, pengeluaran masuk Kredit. Saring tanggal untuk melihat baris Saldo pindahan yang akurat di batas periode.' },
        { title: 'Transfer terhubung satu mata uang', body: 'Memindahkan dana dari Pribadi ke Sewa rumah menautkan kedua sisi otomatis, menjaga saldo tiap dompet akurat tanpa menggandakan total bulanan.' },
        { title: 'PWA offline dalam EN & ID', body: 'Nyaman di ponsel, tablet, dan desktop — laci bawah di ponsel, tabel akuntansi ringkas di layar lebar, tersedia dalam bahasa Inggris dan Indonesia.' },
      ],
      closingTitle: 'Mulai buku kas Anda dalam satu kali masuk.',
      closingBody: 'Tanpa kata sandi baru dan tanpa langganan. Masuk dengan akun Google Anda untuk membuat dompet pertama.',
      readPrivacy: 'Baca kebijakan privasi lengkap',
      footerNote: 'Treasury — buku kas pribadi. Lokal terlebih dahulu, tersinkron ke Google Drive Anda.',
      signedInToast: 'Di aplikasi langsung, tombol ini membuka pemilih akun Google dengan izin drive.file.',
      backupTitle: 'Cadangan & portabilitas',
      backupRows: [
        { format: 'Ekspor JSON', includes: 'Semua dompet (termasuk arsip), entri, transfer, tag', use: 'Cadangan lengkap & pemulihan penuh (Gabungkan / Ganti)' },
        { format: 'Ekspor CSV', includes: 'Entri aktif berisi dompet, mata uang, jenis, jumlah, tag', use: 'Buka di Sheets, Excel, atau alat pembukuan' },
      ],
      driveScopeNote: 'Treasury hanya meminta izin drive.file. Berkas lain di Google Drive Anda tidak terlihat oleh aplikasi.',
    },
  };

  const qs = new URLSearchParams(window.location.search);
  TL.lang = qs.get('lang') === 'id' ? 'id' : 'en';
  TL.theme = qs.get('theme') === 'dark' ? 'dark' : 'light';

  TL.t = () => TL.copy[TL.lang];
  TL.locale = () => (TL.lang === 'id' ? 'id-ID' : 'en-US');
  TL.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  TL.fmt = (hundredths, currency, opts = {}) => {
    const abs = Math.abs(hundredths) / 100;
    const whole = Number.isInteger(abs);
    const formatted = new Intl.NumberFormat(TL.locale(), {
      style: 'currency',
      currency,
      currencyDisplay: 'symbol',
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(abs).replace(/\u00a0/g, ' ');
    let sign = '';
    if (opts.sign === 'kind') sign = opts.kind === 'income' ? '+' : '−';
    else if (hundredths < 0) sign = '−';
    return sign + formatted;
  };

  TL.shortDate = (iso) => {
    const dt = new Date(iso + ':00');
    const d = new Intl.DateTimeFormat(TL.locale(), { day: '2-digit', month: 'short' }).format(dt);
    const t = new Intl.DateTimeFormat(TL.locale(), { hour: '2-digit', minute: '2-digit', hour12: false }).format(dt);
    return `${d}, ${t}`;
  };

  TL.transferLabel = (e) => {
    if (!e.transferId || !e.other) return '';
    const otherName = TL.wallet(e.other).name;
    return e.kind === 'expense' ? TL.t().toWallet(otherName) : TL.t().fromWallet(otherName);
  };

  /* Exact AppMark from src/components/AppMark.tsx */
  TL.appMark = (size = 28) => `
    <svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="display:block;flex:none;border-radius:${Math.round(size * 0.22)}px">
      <rect width="64" height="64" rx="14" fill="#252220"/>
      <rect x="10" y="11" width="44" height="20" rx="6" fill="#110e0b"/>
      <rect x="27" y="18" width="21" height="6" rx="3" fill="#ede0c4"/>
      <circle cx="20" cy="45" r="7" fill="#4f4d4a"/>
      <circle cx="42" cy="44.5" r="10" fill="#e6b642"/>
    </svg>`;

  /* Exact Google G mark (4-color) from src/features/auth/GoogleMark.tsx */
  TL.googleMark = (size = 18) => `
    <svg width="${size}" height="${size}" viewBox="0 0 18 18" aria-hidden="true" style="display:block;flex:none">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/>
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/>
    </svg>`;

  const ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    cloudCheck: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9 13 2 2 4-4"/>',
    hardDrive: '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
    transfer: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    fileCode: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  };

  TL.icon = (name, size = 16, sw = 1.85) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex:none">${ICONS[name] || ''}</svg>`;

  /* Base Geist font + exact Treasury OKLCH tokens CSS injected by directions */
  TL.tokensCSS = (fontPrefix = '../../../../public/fonts') => `
    @font-face {
      font-family: "Geist";
      font-style: normal;
      font-display: swap;
      font-weight: 100 900;
      src: url("${fontPrefix}/geist-latin-ext-wght-normal.woff2") format("woff2");
      unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
    }
    @font-face {
      font-family: "Geist";
      font-style: normal;
      font-display: swap;
      font-weight: 100 900;
      src: url("${fontPrefix}/geist-latin-wght-normal.woff2") format("woff2");
      unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
    }
    :root {
      color-scheme: light;
      --radius: 6px;
      --radius-lg: 8px;
      --bg: oklch(0.955 0.005 85);
      --fg: oklch(0.19 0.008 70);
      --card: oklch(0.988 0.003 85);
      --sidebar: oklch(0.940 0.006 85);
      --muted: oklch(0.928 0.006 85);
      --muted-fg: oklch(0.41 0.010 70);
      --accent: oklch(0.920 0.007 85);
      --border: oklch(0.855 0.008 85);
      --input: oklch(0.840 0.009 85);
      --primary: oklch(0.80 0.14 86);
      --primary-fg: oklch(0.19 0.02 70);
      --income: oklch(0.41 0.095 150);
      --expense: oklch(0.44 0.14 32);
      --transfer-muted: oklch(0.940 0.022 86);
      --expense-muted: oklch(0.940 0.025 32);
      --folio: oklch(0.185 0.006 70);
      --folio-card: oklch(0.225 0.007 70);
      --folio-fg: oklch(0.94 0.008 85);
      --folio-muted: oklch(0.74 0.012 80);
      --folio-border: oklch(0.315 0.007 70);
    }
    [data-theme="dark"] {
      color-scheme: dark;
      --bg: oklch(0.185 0.006 70);
      --fg: oklch(0.94 0.008 85);
      --card: oklch(0.220 0.007 70);
      --sidebar: oklch(0.165 0.006 70);
      --muted: oklch(0.265 0.007 70);
      --muted-fg: oklch(0.74 0.012 80);
      --accent: oklch(0.275 0.008 70);
      --border: oklch(0.315 0.007 70);
      --input: oklch(0.330 0.008 70);
      --primary: oklch(0.79 0.14 86);
      --primary-fg: oklch(0.19 0.02 70);
      --income: oklch(0.79 0.09 152);
      --expense: oklch(0.77 0.11 36);
      --transfer-muted: oklch(0.265 0.024 86);
      --expense-muted: oklch(0.255 0.032 32);
      --folio: oklch(0.145 0.006 70);
      --folio-card: oklch(0.190 0.007 70);
      --folio-fg: oklch(0.95 0.008 85);
      --folio-muted: oklch(0.74 0.012 80);
      --folio-border: oklch(0.285 0.007 70);
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; min-height: 100%; }
    body {
      font-family: "Geist", system-ui, -apple-system, "Segoe UI", sans-serif;
      font-size: 15px;
      line-height: 1.55;
      font-variant-numeric: tabular-nums;
      font-synthesis: none;
      -webkit-font-smoothing: antialiased;
      background: var(--bg);
      color: var(--fg);
    }
    h1, h2, h3 { text-wrap: balance; }
    p { text-wrap: pretty; }
    code, pre, .mono { font-family: ui-monospace, "SFMono-Regular", "JetBrains Mono", Menlo, monospace; }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
  `;

  window.TL = TL;
})();
