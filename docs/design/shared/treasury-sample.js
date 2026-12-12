/* Treasury design prototypes: shared sample data, i18n, formatting, icons and device frames.
 * Classic script (no modules) so pages open from file:// by double-click.
 * Every direction uses exactly this content; only the design changes. */
(function () {
  const TS = {};

  /* ---------- Sample data (amounts are hundredths, ADR-0003) ---------- */
  TS.today = '2026-12-12';
  TS.wallets = [
    { id: 'w1', name: 'Pribadi', currency: 'IDR', balance: 481250000 },
    { id: 'w2', name: 'Katering', currency: 'IDR', balance: 1234000000 },
    { id: 'w3', name: 'Sewa rumah', currency: 'IDR', balance: -125000000 },
    { id: 'w4', name: 'Dollar savings', currency: 'USD', balance: 124050 },
  ];
  // kind: income | expense. Transfers are linked pairs sharing transferId (ADR-0004).
  TS.entries = [
    { id: 'e5', at: '2026-12-12T12:10', kind: 'expense', amount: 4500000, wallet: 'w1', desc: 'Coffee with Dimas', tags: ['ngopi'] },
    { id: 'e4a', at: '2026-12-12T11:30', kind: 'expense', amount: 150000000, wallet: 'w1', desc: 'Dana perbaikan atap', tags: [], transferId: 't1', other: 'w3' },
    { id: 'e4b', at: '2026-12-12T11:30', kind: 'income', amount: 150000000, wallet: 'w3', desc: 'Dana perbaikan atap', tags: [], transferId: 't1', other: 'w1' },
    { id: 'e3', at: '2026-12-12T10:03', kind: 'expense', amount: 21500000, wallet: 'w2', desc: 'Gas LPG 12 kg', tags: ['dapur'] },
    { id: 'e2', at: '2026-12-12T09:15', kind: 'income', amount: 240000000, wallet: 'w2', desc: 'DP nasi kotak 80 porsi', tags: ['pesanan'] },
    { id: 'e1', at: '2026-12-12T07:42', kind: 'expense', amount: 18600000, wallet: 'w1', desc: 'Belanja pasar', tags: ['dapur', 'pasar'] },
    { id: 'e6', at: '2026-12-11T19:20', kind: 'expense', amount: 20000000, wallet: 'w3', desc: 'Token listrik PLN', tags: ['listrik'] },
    { id: 'e7', at: '2026-12-11T16:05', kind: 'expense', amount: 275000000, wallet: 'w3', desc: 'Perbaikan atap bocor', tags: ['rumah', 'perbaikan'] },
    { id: 'e8', at: '2026-12-11T08:00', kind: 'expense', amount: 1699, wallet: 'w4', desc: 'Spotify Family', tags: ['subscription'] },
    { id: 'e11', at: '2026-12-10T15:30', kind: 'expense', amount: 32000000, wallet: 'w2', desc: 'Beras 25 kg, minyak 5 L', tags: ['dapur', 'belanja'] },
    { id: 'e10', at: '2026-12-10T13:45', kind: 'expense', amount: 1800000, wallet: 'w1', desc: 'Ojek ke Pasar Baru', tags: ['transport'] },
    { id: 'e9', at: '2026-12-10T09:00', kind: 'income', amount: 850000000, wallet: 'w1', desc: 'Gaji Desember', tags: ['gaji'] },
    { id: 'e12', at: '2026-12-09T20:00', kind: 'income', amount: 45000, wallet: 'w4', desc: 'Freelance invoice #14', tags: ['freelance'] },
  ];
  TS.tags = ['dapur', 'pasar', 'pesanan', 'ngopi', 'listrik', 'rumah', 'perbaikan', 'subscription', 'gaji', 'transport', 'belanja', 'freelance', 'parkir', 'pulsa'];

  TS.wallet = (id) => TS.wallets.find((w) => w.id === id);
  TS.totals = () => {
    const t = {};
    TS.wallets.forEach((w) => { t[w.currency] = (t[w.currency] || 0) + w.balance; });
    return Object.entries(t).map(([currency, amount]) => ({ currency, amount }));
  };
  // History demo filter (shown as active chips behind the open sheet)
  TS.demoFilter = { type: 'expense', tags: ['dapur'], range: 'thisMonth', wallet: null, q: '' };
  // Date ranges relative to TS.today (12 Dec 2026). 'custom' is shown but not modelled in the prototypes.
  TS.inRange = (e, range) => {
    const d = e.at.slice(0, 10);
    if (!range || range === 'custom') return true;
    if (range === 'thisMonth') return d.slice(0, 7) === TS.today.slice(0, 7);
    if (range === 'lastMonth') return d.slice(0, 7) === '2026-11';
    if (range === 'last30') return d >= '2026-11-13' && d <= TS.today;
    return true;
  };
  TS.filterEntries = (f) => TS.entries.filter((e) =>
    TS.inRange(e, f.range) &&
    (!f.type || (f.type === 'transfer' ? !!e.transferId : (e.kind === f.type && !e.transferId))) &&
    (!f.wallet || e.wallet === f.wallet) &&
    (!f.tags || !f.tags.length || f.tags.every((t) => e.tags.includes(t))) &&
    (!f.q || (e.desc + ' ' + e.tags.join(' ')).toLowerCase().includes(f.q.toLowerCase())));

  /* ---------- i18n ---------- */
  TS.msg = {
    en: {
      app: 'Treasury',
      nav: { home: 'Home', wallets: 'Wallets', history: 'History', summary: 'Summary', settings: 'Settings' },
      add: 'Add entry', totals: 'Totals', totalsHint: 'One total per currency, never converted',
      wallets: 'Wallets', recent: 'Recent entries', seeAll: 'See all', newWallet: 'New wallet',
      today: 'Today', yesterday: 'Yesterday', belowZero: 'Below zero',
      sync: { synced: 'Synced', syncing: 'Syncing…', waiting: (n) => `${n} waiting`, offline: 'Offline', reconnect: 'Reconnect Drive', error: 'Sync failed' },
      expense: 'Expense', income: 'Income', transfer: 'Transfer',
      amount: 'Amount', description: 'Description', descPh: 'What was it for?',
      wallet: 'Wallet', from: 'From', to: 'To', tags: 'Tags', addTag: 'Add tag',
      when: 'When', now: 'Now', changeTime: 'Change time', save: 'Save', cancel: 'Cancel', close: 'Close',
      history: 'History', searchPh: 'Search descriptions and tags', filters: 'Filters',
      type: 'Type', all: 'All', allWallets: 'All wallets', dateRange: 'Date range',
      thisMonth: 'This month', lastMonth: 'Last month', last30: 'Last 30 days', custom: 'Custom…',
      clearAll: 'Clear all', showN: (n) => (n === 1 ? 'Show 1 entry' : `Show ${n} entries`), showMore: 'Show more',
      entriesN: (n) => (n === 1 ? '1 entry' : `${n} entries`), editEntry: 'Edit entry', delete: 'Delete', occurredAt: 'Occurred at',
      transferBetween: (a, b) => `${a} → ${b}`, toWallet: (n) => `To ${n}`, fromWallet: (n) => `From ${n}`, balance: 'Balance', thisMonthNet: 'This month',
      walletsN: (n) => `${n} wallets`, keypadDone: 'Done', notDesigned: 'Designed after the direction is picked',
      incomeMonth: 'Income', expenseMonth: 'Expense', net: 'Net',
    },
    id: {
      app: 'Treasury',
      nav: { home: 'Beranda', wallets: 'Dompet', history: 'Riwayat', summary: 'Ringkasan', settings: 'Pengaturan' },
      add: 'Tambah entri', totals: 'Total', totalsHint: 'Satu total per mata uang, tanpa konversi',
      wallets: 'Dompet', recent: 'Entri terbaru', seeAll: 'Lihat semua', newWallet: 'Dompet baru',
      today: 'Hari ini', yesterday: 'Kemarin', belowZero: 'Di bawah nol',
      sync: { synced: 'Tersinkron', syncing: 'Menyinkronkan…', waiting: (n) => `${n} menunggu`, offline: 'Luring', reconnect: 'Hubungkan ulang Drive', error: 'Sinkronisasi gagal' },
      expense: 'Pengeluaran', income: 'Pemasukan', transfer: 'Transfer',
      amount: 'Jumlah', description: 'Keterangan', descPh: 'Untuk apa?',
      wallet: 'Dompet', from: 'Dari', to: 'Ke', tags: 'Tag', addTag: 'Tambah tag',
      when: 'Waktu', now: 'Sekarang', changeTime: 'Ubah waktu', save: 'Simpan', cancel: 'Batal', close: 'Tutup',
      history: 'Riwayat', searchPh: 'Cari keterangan dan tag', filters: 'Filter',
      type: 'Jenis', all: 'Semua', allWallets: 'Semua dompet', dateRange: 'Rentang tanggal',
      thisMonth: 'Bulan ini', lastMonth: 'Bulan lalu', last30: '30 hari terakhir', custom: 'Pilih tanggal…',
      clearAll: 'Hapus semua', showN: (n) => `Tampilkan ${n} entri`, showMore: 'Tampilkan lagi',
      entriesN: (n) => `${n} entri`, editEntry: 'Ubah entri', delete: 'Hapus', occurredAt: 'Waktu terjadi',
      transferBetween: (a, b) => `${a} → ${b}`, toWallet: (n) => `Ke ${n}`, fromWallet: (n) => `Dari ${n}`, balance: 'Saldo', thisMonthNet: 'Bulan ini',
      walletsN: (n) => `${n} dompet`, keypadDone: 'Selesai', notDesigned: 'Dirancang setelah arah desain dipilih',
      incomeMonth: 'Pemasukan', expenseMonth: 'Pengeluaran', net: 'Bersih',
    },
  };
  TS.lang = 'en';
  TS.m = () => TS.msg[TS.lang];
  TS.locale = () => (TS.lang === 'id' ? 'id-ID' : 'en-US');

  /* ---------- Formatting (follows the UI language; zero decimals hidden) ---------- */
  TS.fmt = (hundredths, currency, opts = {}) => {
    const abs = Math.abs(hundredths) / 100;
    const whole = Number.isInteger(abs);
    const s = new Intl.NumberFormat(TS.locale(), {
      style: 'currency', currency, currencyDisplay: 'symbol',
      minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
    }).format(abs);
    let sign = '';
    if (opts.sign === 'kind') sign = opts.kind === 'income' ? '+' : '−';
    else if (hundredths < 0) sign = '−';
    return sign + s;
  };
  // Just the number part, for big readouts where the currency is set apart.
  TS.num = (hundredths) => {
    const abs = Math.abs(hundredths) / 100;
    return new Intl.NumberFormat(TS.locale(), { minimumFractionDigits: Number.isInteger(abs) ? 0 : 2, maximumFractionDigits: 2 }).format(abs);
  };
  TS.curLabel = (currency) => {
    const parts = new Intl.NumberFormat(TS.locale(), { style: 'currency', currency, currencyDisplay: 'symbol' }).formatToParts(1);
    return (parts.find((p) => p.type === 'currency') || { value: currency }).value;
  };
  TS.time = (iso) => new Intl.DateTimeFormat(TS.locale(), { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso + ':00'));
  TS.dayLabel = (iso) => {
    const d = iso.slice(0, 10);
    if (d === TS.today) return TS.m().today;
    if (d === '2026-12-11') return TS.m().yesterday;
    return new Intl.DateTimeFormat(TS.locale(), { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00:00'));
  };
  TS.longDate = (iso) => new Intl.DateTimeFormat(TS.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso.slice(0, 10) + 'T12:00:00'));
  TS.monthLabel = () => new Intl.DateTimeFormat(TS.locale(), { month: 'long', year: 'numeric' }).format(new Date('2026-12-12T12:00:00'));
  TS.groupByDay = (list) => {
    const out = [];
    list.forEach((e) => {
      const key = e.at.slice(0, 10);
      let g = out.find((x) => x.key === key);
      if (!g) { g = { key, label: TS.dayLabel(e.at), items: [] }; out.push(g); }
      g.items.push(e);
    });
    return out;
  };
  // Row meta: the entry's own wallet. Transfer halves add "To <other>" (expense half) or "From <other>" (income half),
  // shown after a ⇄ marker (plan step 09). Both halves appear in all-wallet lists, each with its own sign.
  TS.entryMeta = (e) => TS.wallet(e.wallet).name;
  TS.transferNote = (e) => (e.transferId ? (e.kind === 'expense' ? TS.m().toWallet(TS.wallet(e.other).name) : TS.m().fromWallet(TS.wallet(e.other).name)) : '');
  TS.entryAmount = (e) => TS.fmt(e.amount, TS.wallet(e.wallet).currency, { sign: 'kind', kind: e.kind });
  TS.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Icons (24px grid, stroke = currentColor; no emoji) ---------- */
  const P = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z"/>',
    wallets: '<path d="M4 7.5h15.5a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5h12.5v3"/><circle cx="16.5" cy="13.5" r="1.2" fill="currentColor" stroke="none"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/><path d="M12 8v4.3l3 1.8"/>',
    summary: '<path d="M5.5 20v-8M12 20V5M18.5 20v-5.5M3 20.5h18"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    filter: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
    transfer: '<path d="M5 8.5h13.5M15.5 5.5l3 3-3 3M19 15.5H5.5M8.5 12.5l-3 3 3 3"/>',
    tag: '<path d="M3.5 11.6V4.5a1 1 0 0 1 1-1h7.1l8.9 8.9-8.1 8.1z"/><circle cx="8" cy="8" r="1.4"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z"/>',
    cloudCheck: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevDown: '<path d="m6 9.5 6 6 6-6"/>',
    chevRight: '<path d="m9.5 6 6 6-6 6"/>',
    chevLeft: '<path d="m14.5 6-6 6 6 6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    backspace: '<path d="M9 5.5h10.5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-6-6.5z"/><path d="m12 9.5 5 5M17 9.5l-5 5"/>',
    alert: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  };
  TS.icon = (name, size = 22, sw = 1.75) =>
    `<svg class="ic ic-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  /* ---------- Device frames ----------
   * Phone: constants ported 1:1 from huashu-design assets/ios_frame.jsx (iPhone 15 Pro geometry:
   * 12px bezel, 60/48 radii, 54px status bar, 124x36 Dynamic Island at top 12, home indicator 140x5 at bottom 10),
   * sized to the brief's 390x844 viewport. The app draws edge to edge (viewport-fit=cover), so the screen
   * background is the theme background and the app pads 54px top / 34px bottom itself. */
  TS.frameCSS = `
  .ts-phone{display:inline-block;padding:12px;background:#000;border-radius:60px;box-shadow:0 0 0 2px #1f2937,0 20px 60px rgba(0,0,0,.3);position:relative;flex:none}
  .ts-phone-screen{position:relative;width:390px;height:844px;border-radius:48px;overflow:hidden;background:var(--color-bg)}
  .ts-status{position:absolute;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;padding:0 32px;font:600 16px -apple-system,"SF Pro Text",system-ui,sans-serif;z-index:20;pointer-events:none;color:var(--status-fg,currentColor)}
  .ts-status-icons{display:flex;align-items:center;gap:6px}
  .ts-signal{display:flex;align-items:flex-end;gap:2px;height:12px}.ts-signal i{width:3px;background:currentColor;border-radius:1px;display:block}
  .ts-batt{width:26px;height:12px;border:1.5px solid currentColor;border-radius:3px;padding:1px;position:relative;opacity:.8;box-sizing:border-box}
  .ts-batt b{display:block;height:100%;background:currentColor;border-radius:1px;opacity:.9}
  .ts-batt:after{content:"";position:absolute;top:3px;right:-3.5px;width:2px;height:4px;background:currentColor;border-radius:0 1px 1px 0}
  .ts-island{position:absolute;top:12px;left:50%;transform:translateX(-50%);width:124px;height:36px;background:#000;border-radius:999px;z-index:30}
  .ts-content{position:absolute;inset:0;overflow:hidden}
  .ts-home-ind{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);width:140px;height:5px;border-radius:999px;z-index:60;background:var(--home-ind,rgba(0,0,0,.3))}
  .ts-tablet{display:inline-block;padding:18px;background:#0c0c0d;border-radius:38px;box-shadow:0 0 0 2px #2a2c31,0 24px 70px rgba(0,0,0,.28);flex:none}
  .ts-tablet-screen{position:relative;width:1024px;height:768px;border-radius:20px;overflow:hidden;background:var(--color-bg)}
  .ts-tablet .ts-status{height:28px;padding:0 22px;font-size:13px}
  `;
  const statusBar = () => `<div class="ts-status"><span>9:41</span><div class="ts-status-icons">
    <div class="ts-signal"><i style="height:4px"></i><i style="height:6px"></i><i style="height:9px"></i><i style="height:11px"></i></div>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="none"><path d="M8 11.5a1 1 0 100-2 1 1 0 000 2z" fill="currentColor"/><path d="M3 7.5a7 7 0 0110 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M1 4.5a11 11 0 0114 0" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/></svg>
    <div class="ts-batt"><b style="width:85%"></b></div></div></div>`;
  TS.phoneFrame = (inner, themeClass) => `<div class="ts-phone"><div class="ts-phone-screen ${themeClass}">${statusBar()}<div class="ts-island"></div><div class="ts-content">${inner}</div><div class="ts-home-ind"></div></div></div>`;
  TS.tabletFrame = (inner, themeClass) => `<div class="ts-tablet"><div class="ts-tablet-screen ${themeClass}">${statusBar()}<div class="ts-content">${inner}</div></div></div>`;

  /* ---------- Tiny interactive device runtime ----------
   * TS.device(el, {kind:'phone'|'tablet', theme:'t-light'|'t-dark', state, render})
   * Clicks on [data-go], [data-set="key:value"], [data-toggle="key"], [data-key] and [data-pick="key:value"]
   * update that device's own state and re-render it. Each device is its own little state machine. */
  TS.devices = [];
  TS.device = (el, cfg) => {
    const dev = { el, cfg, state: Object.assign({}, cfg.state) };
    dev.draw = () => {
      const inner = cfg.render(dev.state, cfg.theme);
      el.innerHTML = cfg.kind === 'tablet' ? TS.tabletFrame(inner, cfg.theme) : TS.phoneFrame(inner, cfg.theme);
    };
    el.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-go],[data-set],[data-toggle],[data-key],[data-pick]');
      if (!t || !el.contains(t)) return;
      const s = dev.state;
      if (t.dataset.go) { s.screen = t.dataset.go; s.sheet = false; }
      if (t.dataset.set) { const [k, v] = t.dataset.set.split(':'); s[k] = v === 'null' ? null : v; }
      if (t.dataset.toggle) { s[t.dataset.toggle] = !s[t.dataset.toggle]; }
      if (t.dataset.pick) { const [k, v] = t.dataset.pick.split(':'); const arr = (s[k] = (s[k] || []).slice()); const i = arr.indexOf(v); i >= 0 ? arr.splice(i, 1) : arr.push(v); }
      if (t.dataset.key) {
        const k = t.dataset.key; let a = s.amount || '';
        if (k === 'del') a = a.slice(0, -1);
        else if (k === '000') a = a ? a + '000' : '';
        else if (k === ',') { if (!a.includes(',')) a = (a || '0') + ','; }
        else if (!(a === '' && k === '0')) { if (!(a.includes(',') && a.split(',')[1].length >= 2)) a += k; }
        s.amount = a.slice(0, 13);
      }
      dev.draw();
    });
    dev.draw();
    TS.devices.push(dev);
    return dev;
  };
  // Amount typed on the keypad ("186000", "12,5") shown in the language's grouping
  TS.typedAmount = (raw, currency) => {
    if (!raw) return TS.fmt(0, currency);
    const [i, d] = raw.split(',');
    const n = Number(i || '0');
    const grouped = new Intl.NumberFormat(TS.locale()).format(n);
    const dec = TS.lang === 'id' ? ',' : '.';
    const numText = d !== undefined ? grouped + dec + d : grouped;
    return TS.fmt(100, currency).replace(TS.num(100), numText);
  };
  // Mount the same view twice, light and dark, into `container` (each device keeps its own state).
  TS.mountPair = (container, cfg) => {
    ['t-light', 't-dark'].forEach((theme) => {
      const fig = document.createElement('figure'); fig.className = 'ts-pair ' + theme + '-pair';
      const slot = document.createElement('div'); fig.appendChild(slot);
      if (cfg.caption) { const cap = document.createElement('figcaption'); cap.textContent = cfg.caption(theme); fig.appendChild(cap); }
      container.appendChild(fig);
      TS.device(slot, Object.assign({}, cfg, { theme: (cfg.scope ? cfg.scope + ' ' : '') + theme }));
    });
  };
  TS.redrawAll = () => TS.devices.forEach((d) => d.draw());
  TS.setLang = (lang) => { TS.lang = lang; document.documentElement.lang = lang; TS.redrawAll(); document.dispatchEvent(new CustomEvent('ts:lang')); };

  window.TS = TS;
})();
