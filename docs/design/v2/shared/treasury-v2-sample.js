/* Treasury v2 design prototypes: shared accounting ledger sample data, running-balance engine,
 * i18n (EN + ID), formatting, Lucide-compatible SVG icons, and BrowserWindow / Tablet / IosFrame shells.
 * Classic script (no modules) so every HTML prototype opens directly from file:// by double-click. */
(function () {
  const TV = {};

  TV.today = '2026-12-12';

  /* Active + archived wallets. Every wallet starts at 0 and its entries sum to its exact closing balance. */
  TV.wallets = [
    { id: 'w1', name: 'Pribadi', currency: 'IDR', archived: false },
    { id: 'w2', name: 'Katering', currency: 'IDR', archived: false },
    { id: 'w3', name: 'Sewa rumah', currency: 'IDR', archived: false },
    { id: 'w4', name: 'Dollar savings', currency: 'USD', archived: false },
    { id: 'w5', name: 'Dana darurat lama', currency: 'IDR', archived: true },
  ];

  /* Entries stored in hundredths (ADR-0003). Transfers are linked pairs sharing transferId (ADR-0004).
   * In accounting cashbook terms (CONTEXT.md): income = Debit (money in), expense = Credit (money out). */
  TV.entries = [
    // w1 · Pribadi (IDR) -> sums to +481,250,000 (Rp 4.812.500)
    { id: 'e01', seq: 1, at: '2026-12-02T09:00', kind: 'income', amount: 850000000, wallet: 'w1', desc: 'Gaji Desember', tags: ['gaji'], transferId: null, other: null },
    { id: 'e02', seq: 2, at: '2026-12-05T18:20', kind: 'expense', amount: 38500000, wallet: 'w1', desc: 'Bayar internet rumah', tags: ['tagihan', 'rumah'], transferId: null, other: null },
    { id: 'e03', seq: 3, at: '2026-12-08T12:40', kind: 'expense', amount: 24650000, wallet: 'w1', desc: 'Makan siang tim', tags: ['makan'], transferId: null, other: null },
    { id: 'e04a', seq: 4, at: '2026-12-09T16:15', kind: 'expense', amount: 150000000, wallet: 'w1', desc: 'Modal belanja katering', tags: ['modal'], transferId: 't0', other: 'w2' },
    { id: 'e05', seq: 5, at: '2026-12-10T13:45', kind: 'expense', amount: 1800000, wallet: 'w1', desc: 'Ojek ke Pasar Baru', tags: ['transport'], transferId: null, other: null },
    { id: 'e06', seq: 6, at: '2026-12-11T08:30', kind: 'income', amount: 19300000, wallet: 'w1', desc: 'Reimburse parkir & tol', tags: ['transport'], transferId: null, other: null },
    { id: 'e07', seq: 7, at: '2026-12-12T07:42', kind: 'expense', amount: 18600000, wallet: 'w1', desc: 'Belanja pasar', tags: ['dapur', 'pasar'], transferId: null, other: null },
    { id: 'e08a', seq: 8, at: '2026-12-12T11:30', kind: 'expense', amount: 150000000, wallet: 'w1', desc: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', other: 'w3' },
    { id: 'e09', seq: 9, at: '2026-12-12T12:10', kind: 'expense', amount: 4500000, wallet: 'w1', desc: 'Coffee with Dimas', tags: ['ngopi'], transferId: null, other: null },

    // w2 · Katering (IDR) -> sums to +1,234,000,000 (Rp 12.340.000)
    { id: 'e10', seq: 10, at: '2026-12-03T10:00', kind: 'income', amount: 918700000, wallet: 'w2', desc: 'Pelunasan katering pemda', tags: ['pesanan'], transferId: null, other: null },
    { id: 'e04b', seq: 11, at: '2026-12-09T16:15', kind: 'income', amount: 150000000, wallet: 'w2', desc: 'Modal belanja katering', tags: ['modal'], transferId: 't0', other: 'w1' },
    { id: 'e11', seq: 12, at: '2026-12-10T15:30', kind: 'expense', amount: 32000000, wallet: 'w2', desc: 'Beras 25 kg, minyak 5 L', tags: ['dapur', 'belanja'], transferId: null, other: null },
    { id: 'e12', seq: 13, at: '2026-12-11T14:10', kind: 'expense', amount: 21200000, wallet: 'w2', desc: 'Kemasan kotak & sendok', tags: ['kemasan'], transferId: null, other: null },
    { id: 'e13', seq: 14, at: '2026-12-12T09:15', kind: 'income', amount: 240000000, wallet: 'w2', desc: 'DP nasi kotak 80 porsi', tags: ['pesanan'], transferId: null, other: null },
    { id: 'e14', seq: 15, at: '2026-12-12T10:03', kind: 'expense', amount: 21500000, wallet: 'w2', desc: 'Gas LPG 12 kg', tags: ['dapur'], transferId: null, other: null },

    // w3 · Sewa rumah (IDR) -> sums to -125,000,000 (-Rp 1.250.000)
    { id: 'e15', seq: 16, at: '2026-12-04T11:00', kind: 'income', amount: 20000000, wallet: 'w3', desc: 'Titipan iuran kebersihan', tags: ['rumah'], transferId: null, other: null },
    { id: 'e16', seq: 17, at: '2026-12-11T16:05', kind: 'expense', amount: 275000000, wallet: 'w3', desc: 'Perbaikan atap bocor', tags: ['rumah', 'perbaikan'], transferId: null, other: null },
    { id: 'e17', seq: 18, at: '2026-12-11T19:20', kind: 'expense', amount: 20000000, wallet: 'w3', desc: 'Token listrik PLN', tags: ['listrik'], transferId: null, other: null },
    { id: 'e08b', seq: 19, at: '2026-12-12T11:30', kind: 'income', amount: 150000000, wallet: 'w3', desc: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', other: 'w1' },

    // w4 · Dollar savings (USD) -> sums to +124,050 ($1,240.50)
    { id: 'e18', seq: 20, at: '2026-12-01T09:00', kind: 'income', amount: 80749, wallet: 'w4', desc: 'Client retainer Nov', tags: ['freelance'], transferId: null, other: null },
    { id: 'e19', seq: 21, at: '2026-12-09T20:00', kind: 'income', amount: 45000, wallet: 'w4', desc: 'Freelance invoice #14', tags: ['freelance'], transferId: null, other: null },
    { id: 'e20', seq: 22, at: '2026-12-11T08:00', kind: 'expense', amount: 1699, wallet: 'w4', desc: 'Spotify Family', tags: ['subscription'], transferId: null, other: null },
  ];

  TV.tags = ['dapur', 'pasar', 'pesanan', 'ngopi', 'rumah', 'transport', 'gaji', 'tagihan', 'makan', 'modal', 'belanja', 'listrik', 'perbaikan', 'freelance', 'subscription'];

  TV.wallet = (id) => TV.wallets.find((w) => w.id === id) || TV.wallets[0];
  TV.activeWallets = () => TV.wallets.filter((w) => !w.archived);

  TV.walletBalance = (walletId) => {
    let bal = 0;
    for (const e of TV.entries) {
      if (e.wallet !== walletId) continue;
      bal += e.kind === 'income' ? e.amount : -e.amount;
    }
    return bal;
  };

  TV.totalsByCurrency = () => {
    const map = {};
    for (const w of TV.activeWallets()) {
      map[w.currency] = (map[w.currency] || 0) + TV.walletBalance(w.id);
    }
    return Object.entries(map).map(([currency, amount]) => ({ currency, amount }));
  };

  /* Date range bounds (inclusive YYYY-MM-DD). 'dec11_12' demonstrates Brought-forward balance! */
  TV.rangeBounds = (rangeKey) => {
    if (rangeKey === 'dec11_12') return { from: '2026-12-11', to: '2026-12-12' };
    if (rangeKey === 'last7') return { from: '2026-12-06', to: '2026-12-12' };
    if (rangeKey === 'thisMonth') return { from: '2026-12-01', to: '2026-12-31' };
    return { from: null, to: null };
  };

  /* Accounting-book engine for one wallet:
   * 1. Computes true chronological running balance from 0 (tie-broken by at ASC, seq ASC).
   * 2. Applies date range (from..to) and computes Brought-forward balance from entries before `from`.
   * 3. Applies subset filters (type, tag, q). When any subset filter is active, `hideRunningBalance` is true
   *    so per-row Balance renders "—" and Brought-forward row is hidden (agreed accounting rule).
   * 4. Computes period totals (totalDebit, totalCredit, net, closingBalance) over matched rows. */
  TV.computeLedger = (walletId, opts = {}) => {
    const { range = 'thisMonth', type = 'all', tag = null, q = '', sort = 'desc' } = opts;
    const { from, to } = TV.rangeBounds(range);
    const needle = (q || '').trim().toLowerCase();
    const hasSubsetFilter = (type && type !== 'all') || Boolean(tag) || needle !== '';

    const chronological = TV.entries
      .filter((e) => e.wallet === walletId)
      .slice()
      .sort((a, b) => (a.at === b.at ? a.seq - b.seq : a.at < b.at ? -1 : 1));

    let running = 0;
    let broughtForward = 0;
    let hasPriorEntries = false;
    const withBalance = [];

    for (const e of chronological) {
      const day = e.at.slice(0, 10);
      const delta = e.kind === 'income' ? e.amount : -e.amount;
      if (from && day < from) {
        broughtForward += delta;
        running += delta;
        hasPriorEntries = true;
        continue;
      }
      running += delta;
      if (to && day > to) continue;
      withBalance.push(Object.assign({}, e, {
        debit: e.kind === 'income' ? e.amount : 0,
        credit: e.kind === 'expense' ? e.amount : 0,
        balance: running,
      }));
    }

    const matched = withBalance.filter((e) => {
      if (type === 'transfer' && !e.transferId) return false;
      if (type === 'income' && (e.kind !== 'income' || e.transferId)) return false;
      if (type === 'expense' && (e.kind !== 'expense' || e.transferId)) return false;
      if (tag && !e.tags.includes(tag)) return false;
      if (needle && !(e.desc + ' ' + e.tags.join(' ')).toLowerCase().includes(needle)) return false;
      return true;
    });

    let totalDebit = 0;
    let totalCredit = 0;
    for (const e of matched) {
      totalDebit += e.debit;
      totalCredit += e.credit;
    }

    const closingBalance = hasSubsetFilter
      ? totalDebit - totalCredit
      : (matched.length > 0 ? matched[matched.length - 1].balance : broughtForward);

    const rows = sort === 'asc' ? matched : matched.slice().reverse();

    return {
      rows,
      totalDebit,
      totalCredit,
      net: totalDebit - totalCredit,
      closingBalance,
      walletBalance: TV.walletBalance(walletId),
      broughtForward,
      fromDate: from,
      showBroughtForward: Boolean(from) && hasPriorEntries && !hasSubsetFilter,
      hideRunningBalance: hasSubsetFilter,
    };
  };

  TV.recentAllWallets = (limit = 7) => {
    const activeSet = new Set(TV.activeWallets().map((w) => w.id));
    return TV.entries
      .filter((e) => activeSet.has(e.wallet))
      .slice()
      .sort((a, b) => (a.at === b.at ? b.seq - a.seq : a.at < b.at ? 1 : -1))
      .slice(0, limit);
  };

  /* ---------- i18n (English & Bahasa Indonesia) ---------- */
  TV.msg = {
    en: {
      app: 'Treasury',
      nav: { home: 'Home', wallets: 'Wallets', history: 'History', summary: 'Summary', settings: 'Settings' },
      walletsGroup: 'Active wallets',
      newWallet: 'New wallet',
      addEntry: 'Add entry',
      editWallet: 'Edit',
      archive: 'Archive',
      synced: 'Synced to Drive',
      syncedShort: 'Synced',
      totalsTitle: 'Totals by currency',
      recentEntries: 'Recent entries',
      viewHistory: 'View all history',
      belowZero: 'Below zero',
      currentBalance: 'Current balance',
      totalDebit: 'Total debit',
      totalCredit: 'Total credit',
      closingBalance: 'Closing balance',
      netChange: 'Filtered net',
      broughtForward: 'Brought-forward balance',
      beforeDate: (d) => `Prior to ${d}`,
      subsetBalanceNote: 'Balance dashed while tag/type filter hides intermediate rows',
      colDate: 'Date',
      colWallet: 'Wallet',
      colDesc: 'Description',
      colTags: 'Tags',
      colTransfer: 'Transfer',
      colDebit: 'Debit',
      colCredit: 'Credit',
      colBalance: 'Balance',
      rangeThisMonth: 'Dec 2026 (This month)',
      rangeDec11_12: '11–12 Dec (2 days)',
      rangeLast7: '6–12 Dec (7 days)',
      rangeAll: 'All dates',
      searchPh: 'Filter description or tag…',
      typeAll: 'All types',
      typeExpense: 'Expense',
      typeIncome: 'Income',
      typeTransfer: 'Transfer',
      tagAll: 'All tags',
      clearFilters: 'Reset',
      sortNewest: 'Newest first',
      sortOldest: 'Oldest first',
      toWallet: (n) => `To ${n}`,
      fromWallet: (n) => `From ${n}`,
      dialogAddTitle: (w) => `Add entry to ${w}`,
      dialogWalletLocked: 'Scoped to selected wallet',
      kindExpense: 'Expense (Credit)',
      kindIncome: 'Income (Debit)',
      kindTransfer: 'Transfer',
      fieldAmount: 'Amount',
      fieldDesc: 'Description',
      fieldDescPh: 'What moved and why?',
      fieldFrom: 'From wallet',
      fieldTo: 'To wallet',
      fieldTags: 'Tags',
      fieldWhen: 'Occurred at',
      whenNow: 'Today, 12:15',
      saveEntry: 'Save entry',
      cancel: 'Cancel',
      filtersTitle: 'Filter wallet entries',
      applyFilters: (n) => `Show ${n} entries`,
      entriesCount: (n) => `${n} entries`,
      quickAddTip: 'Add to wallet',
    },
    id: {
      app: 'Treasury',
      nav: { home: 'Beranda', wallets: 'Dompet', history: 'Riwayat', summary: 'Ringkasan', settings: 'Pengaturan' },
      walletsGroup: 'Dompet aktif',
      newWallet: 'Dompet baru',
      addEntry: 'Tambah entri',
      editWallet: 'Ubah',
      archive: 'Arsipkan',
      synced: 'Tersinkron ke Drive',
      syncedShort: 'Tersinkron',
      totalsTitle: 'Total per mata uang',
      recentEntries: 'Entri terbaru',
      viewHistory: 'Lihat semua riwayat',
      belowZero: 'Di bawah nol',
      currentBalance: 'Saldo saat ini',
      totalDebit: 'Total debit',
      totalCredit: 'Total kredit',
      closingBalance: 'Saldo akhir',
      netChange: 'Selisih filter',
      broughtForward: 'Saldo pindahan',
      beforeDate: (d) => `Sebelum ${d}`,
      subsetBalanceNote: 'Saldo dikosongkan saat filter menyembunyikan baris perantara',
      colDate: 'Tanggal',
      colWallet: 'Dompet',
      colDesc: 'Keterangan',
      colTags: 'Tag',
      colTransfer: 'Transfer',
      colDebit: 'Debit',
      colCredit: 'Kredit',
      colBalance: 'Saldo',
      rangeThisMonth: 'Des 2026 (Bulan ini)',
      rangeDec11_12: '11–12 Des (2 hari)',
      rangeLast7: '6–12 Des (7 hari)',
      rangeAll: 'Semua tanggal',
      searchPh: 'Cari keterangan atau tag…',
      typeAll: 'Semua jenis',
      typeExpense: 'Pengeluaran',
      typeIncome: 'Pemasukan',
      typeTransfer: 'Transfer',
      tagAll: 'Semua tag',
      clearFilters: 'Atur ulang',
      sortNewest: 'Terbaru dulu',
      sortOldest: 'Terlama dulu',
      toWallet: (n) => `Ke ${n}`,
      fromWallet: (n) => `Dari ${n}`,
      dialogAddTitle: (w) => `Tambah entri ke ${w}`,
      dialogWalletLocked: 'Terkunci pada dompet terpilih',
      kindExpense: 'Pengeluaran (Kredit)',
      kindIncome: 'Pemasukan (Debit)',
      kindTransfer: 'Transfer',
      fieldAmount: 'Jumlah',
      fieldDesc: 'Keterangan',
      fieldDescPh: 'Untuk keperluan apa?',
      fieldFrom: 'Dari dompet',
      fieldTo: 'Ke dompet',
      fieldTags: 'Tag',
      fieldWhen: 'Waktu terjadi',
      whenNow: 'Hari ini, 12.15',
      saveEntry: 'Simpan entri',
      cancel: 'Batal',
      filtersTitle: 'Filter entri dompet',
      applyFilters: (n) => `Tampilkan ${n} entri`,
      entriesCount: (n) => `${n} entri`,
      quickAddTip: 'Tambah ke dompet',
    },
  };

  TV.lang = new URLSearchParams(window.location.search).get('lang') === 'id' ? 'id' : 'en';
  document.documentElement.lang = TV.lang;
  TV.m = () => TV.msg[TV.lang];
  TV.locale = () => (TV.lang === 'id' ? 'id-ID' : 'en-US');

  /* ---------- Formatting ---------- */
  TV.fmt = (hundredths, currency, opts = {}) => {
    const abs = Math.abs(hundredths) / 100;
    const whole = Number.isInteger(abs);
    const formatted = new Intl.NumberFormat(TV.locale(), {
      style: 'currency',
      currency,
      currencyDisplay: 'symbol',
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(abs).replace(/\u00a0/g, ' ');
    let sign = '';
    if (opts.sign === 'kind') sign = opts.kind === 'income' ? '+' : '−';
    else if (opts.sign === 'always' && hundredths !== 0) sign = hundredths > 0 ? '+' : '−';
    else if (hundredths < 0) sign = '−';
    return sign + formatted;
  };

  TV.num = (hundredths) => {
    const abs = Math.abs(hundredths) / 100;
    return new Intl.NumberFormat(TV.locale(), {
      minimumFractionDigits: Number.isInteger(abs) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(abs);
  };

  TV.curSymbol = (currency) => (currency === 'IDR' ? 'Rp' : '$');

  TV.shortDate = (iso) => {
    const dt = new Date(iso + ':00');
    const d = new Intl.DateTimeFormat(TV.locale(), { day: '2-digit', month: 'short' }).format(dt);
    const t = new Intl.DateTimeFormat(TV.locale(), { hour: '2-digit', minute: '2-digit', hour12: false }).format(dt);
    return `${d}, ${t}`;
  };

  TV.dayOnly = (ymd) => {
    const dt = new Date(ymd + 'T12:00:00');
    return new Intl.DateTimeFormat(TV.locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(dt);
  };

  TV.transferLabel = (e) => {
    if (!e.transferId || !e.other) return '';
    const otherName = TV.wallet(e.other).name;
    return e.kind === 'expense' ? TV.m().toWallet(otherName) : TV.m().fromWallet(otherName);
  };

  TV.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Lucide-style 24px 1.75px-stroke SVG icons (no emoji) ---------- */
  const ICONS = {
    logo: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 9.5h17"/><path d="M8 14.5h4"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    wallets: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    summary: '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    transfer: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    cloudCheck: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9 13 2 2 4-4"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    chevUpDown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    arrowUpDown: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    panelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  };

  TV.icon = (name, size = 16, sw = 1.85) =>
    `<svg class="tv-ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* ---------- Device shells (BrowserWindow + Tablet + IosFrame from huashu-design) ---------- */
  TV.frameCSS = `
  /* Desktop BrowserWindow (huashu-design/assets/browser_window.jsx geometry, neutral chrome) */
  .tv-browser{display:inline-block;border-radius:10px;overflow:hidden;border:1px solid rgba(0,0,0,.16);box-shadow:0 20px 50px rgba(0,0,0,.18);background:#fff;flex:none}
  .tv-browser.is-dark{border-color:rgba(255,255,255,.14);box-shadow:0 22px 56px rgba(0,0,0,.45);background:#18181a}
  .tv-b-chrome{background:#e2e4e8;padding:8px 12px 0;display:flex;align-items:flex-end;gap:8px;user-select:none}
  .tv-browser.is-dark .tv-b-chrome{background:#1f2023}
  .tv-b-lights{display:flex;gap:7px;align-items:center;padding-bottom:9px;margin-right:6px}
  .tv-b-lights i{width:11px;height:11px;border-radius:50%;display:block;border:.5px solid rgba(0,0,0,.15)}
  .tv-b-tab{background:#fff;color:#222;padding:6px 16px 7px 12px;border-radius:8px 8px 0 0;font:500 12px/1.2 -apple-system,system-ui,sans-serif;display:flex;align-items:center;gap:7px}
  .tv-browser.is-dark .tv-b-tab{background:#2a2b2f;color:#e5e5e7}
  .tv-b-nav{background:#fff;padding:6px 12px;display:flex;align-items:center;gap:10px;border-bottom:1px solid #e5e7eb}
  .tv-browser.is-dark .tv-b-nav{background:#2a2b2f;border-bottom-color:#38393e}
  .tv-b-url{flex:1;background:#f1f3f5;border-radius:6px;padding:4px 12px;font:400 12px/1.3 -apple-system,system-ui,sans-serif;color:#495057;display:flex;align-items:center;gap:6px}
  .tv-browser.is-dark .tv-b-url{background:#1b1c1f;color:#b8bac0}
  .tv-b-body{position:relative;overflow:hidden}

  /* Tablet frame (900x600 compact landscape tablet) */
  .tv-tablet{display:inline-block;padding:14px;background:#141416;border-radius:28px;box-shadow:0 0 0 1.5px #2e3035,0 20px 52px rgba(0,0,0,.25);flex:none}
  .tv-tablet-screen{position:relative;border-radius:16px;overflow:hidden}

  /* Phone IosFrame — exact iPhone 15 Pro constants from huashu-design/assets/ios_frame.jsx:
     12px bezel, 60/48 radii, 54px statusBar, 124x36 Dynamic Island at top:12, homeIndicator 140x5 at bottom:10 */
  .tv-phone{display:inline-block;padding:12px;background:#000;border-radius:60px;box-shadow:0 0 0 2px #1f2937,0 20px 56px rgba(0,0,0,.28);position:relative;flex:none}
  .tv-phone-screen{position:relative;width:390px;height:844px;border-radius:48px;overflow:hidden;background:var(--bg)}
  .tv-p-status{position:absolute;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 32px;font:600 16px -apple-system,"SF Pro Text",system-ui,sans-serif;z-index:20;pointer-events:none;color:var(--fg)}
  .tv-p-icons{display:flex;align-items:center;gap:6px}
  .tv-p-sig{display:flex;align-items:flex-end;gap:2px;height:12px}.tv-p-sig i{width:3px;background:currentColor;border-radius:1px;display:block}
  .tv-p-batt{width:26px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1px;position:relative;opacity:.85;box-sizing:border-box}
  .tv-p-batt b{display:block;height:100%;background:currentColor;border-radius:1px}
  .tv-p-batt:after{content:"";position:absolute;top:3px;right:-3.5px;width:2px;height:4px;background:currentColor;border-radius:0 1px 1px 0}
  .tv-p-island{position:absolute;top:12px;left:50%;transform:translateX(-50%);width:124px;height:36px;background:#000;border-radius:999px;z-index:30}
  .tv-p-content{position:absolute;top:54px;left:0;right:0;bottom:34px;overflow:hidden;display:flex;flex-direction:column}
  .tv-p-home{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);width:140px;height:5px;border-radius:999px;z-index:40;background:var(--home-ind,rgba(0,0,0,.32))}
  `;

  TV.browserFrame = ({ inner, themeClass, isDark, width = 1280, height = 760, url = 'https://treasury.bangmarcel.art/wallets/pribadi', title = 'Treasury — Pribadi' }) => `
    <div class="tv-browser ${isDark ? 'is-dark' : ''}">
      <div class="tv-b-chrome">
        <div class="tv-b-lights"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>
        <div class="tv-b-tab">${TV.icon('logo', 13, 2)}<span>${TV.esc(title)}</span></div>
      </div>
      <div class="tv-b-nav">
        <div class="tv-b-url">${TV.icon('lock', 12, 2)}<span>${TV.esc(url)}</span></div>
      </div>
      <div class="tv-b-body ${themeClass}" style="width:${width}px;height:${height}px">${inner}</div>
    </div>`;

  TV.tabletFrame = ({ inner, themeClass, width = 900, height = 600 }) => `
    <div class="tv-tablet">
      <div class="tv-tablet-screen ${themeClass}" style="width:${width}px;height:${height}px">${inner}</div>
    </div>`;

  TV.phoneFrame = ({ inner, themeClass }) => `
    <div class="tv-phone">
      <div class="tv-phone-screen ${themeClass}">
        <div class="tv-p-status">
          <span>9:41</span>
          <div class="tv-p-icons">
            <div class="tv-p-sig"><i style="height:4px"></i><i style="height:6px"></i><i style="height:9px"></i><i style="height:11px"></i></div>
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none"><path d="M8 11.5a1 1 0 100-2 1 1 0 000 2z" fill="currentColor"/><path d="M3 7.5a7 7 0 0110 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M1 4.5a11 11 0 0114 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/></svg>
            <div class="tv-p-batt"><b style="width:85%"></b></div>
          </div>
        </div>
        <div class="tv-p-island"></div>
        <div class="tv-p-content">${inner}</div>
        <div class="tv-p-home"></div>
      </div>
    </div>`;

  /* ---------- Mini reactive state machine per mounted frame ---------- */
  TV.mounts = [];
  TV.mount = (el, cfg) => {
    const inst = { el, cfg, state: Object.assign({}, cfg.state) };
    inst.draw = () => {
      const html = cfg.render(inst.state);
      if (cfg.shell === 'browser') {
        const w = TV.wallet(inst.state.walletId || 'w1');
        const url = inst.state.view === 'home'
          ? 'https://treasury.bangmarcel.art/'
          : `https://treasury.bangmarcel.art/wallets/${w.name.toLowerCase().replace(/\s+/g, '-')}`;
        el.innerHTML = TV.browserFrame({
          inner: html,
          themeClass: cfg.themeClass,
          isDark: cfg.isDark,
          width: cfg.width || 1280,
          height: cfg.height || 760,
          url,
          title: inst.state.view === 'home' ? 'Treasury — Home' : `Treasury — ${w.name}`,
        });
      } else if (cfg.shell === 'tablet') {
        el.innerHTML = TV.tabletFrame({
          inner: html,
          themeClass: cfg.themeClass,
          width: cfg.width || 900,
          height: cfg.height || 600,
        });
      } else {
        el.innerHTML = TV.phoneFrame({ inner: html, themeClass: cfg.themeClass });
      }
    };

    el.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-set],[data-toggle],[data-quick-add],[data-reset-filters]');
      if (!t || !el.contains(t)) return;
      ev.preventDefault();
      const s = inst.state;
      if (t.dataset.quickAdd) {
        s.view = 'wallet';
        s.walletId = t.dataset.quickAdd;
        s.modal = 'add';
      }
      if (t.dataset.resetFilters) {
        s.range = 'thisMonth';
        s.type = 'all';
        s.tag = null;
        s.q = '';
      }
      if (t.dataset.set) {
        const idx = t.dataset.set.indexOf(':');
        const k = t.dataset.set.slice(0, idx);
        const v = t.dataset.set.slice(idx + 1);
        s[k] = v === 'null' ? null : v;
      }
      if (t.dataset.toggle) {
        s[t.dataset.toggle] = !s[t.dataset.toggle];
      }
      inst.draw();
    });

    el.addEventListener('input', (ev) => {
      const inp = ev.target.closest('[data-bind]');
      if (!inp || !el.contains(inp)) return;
      const key = inp.dataset.bind;
      inst.state[key] = inp.value;
      const pos = inp.selectionStart;
      inst.draw();
      const next = el.querySelector(`[data-bind="${key}"]`);
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
    });

    inst.draw();
    TV.mounts.push(inst);
    if (TV.fitStages) requestAnimationFrame(TV.fitStages);
    return inst;
  };

  /* Auto-fit wide 1280px desktop frames and Tablet+Phone pairs when viewed inside narrower panes (<1380px) */
  TV.fitStages = () => {
    const docW = document.documentElement.clientWidth || window.innerWidth || 1440;
    const avail = Math.max(320, docW - 52);
    document.querySelectorAll('.tv-browser').forEach((b) => {
      const body = b.querySelector('.tv-b-body');
      const nat = (body ? parseFloat(body.style.width) || 1280 : 1280) + 4;
      b.style.zoom = avail < nat ? String(Math.max(0.5, avail / nat)) : '1';
    });
    document.querySelectorAll('.stage-pair').forEach((pair) => {
      pair.style.minWidth = '0';
      const nat = 1370;
      pair.style.zoom = avail < nat ? String(Math.max(0.5, avail / nat)) : '1';
    });
  };
  window.addEventListener('resize', () => requestAnimationFrame(TV.fitStages));
  window.addEventListener('DOMContentLoaded', () => requestAnimationFrame(TV.fitStages));

  TV.setLang = (lang) => {
    TV.lang = lang;
    document.documentElement.lang = lang;
    TV.mounts.forEach((m) => m.draw());
    if (TV.fitStages) requestAnimationFrame(TV.fitStages);
    document.dispatchEvent(new CustomEvent('tv:lang'));
  };

  window.TV = TV;
})();
