/* StallSathi data module.
 * One place for all reads and writes.
 * On the phone: SQLite database "thela_khata" (name kept from the old app name so data is kept) via @capacitor-community/sqlite.
 * In the browser preview: the same tables kept in browser storage (webAdapter) so the preview still works.
 * All money is stored as integer paise. All quantities are numbers (up to 3 decimals).
 */
(function () {
  'use strict';

  var DB_NAME = 'thela_khata';
  var SCHEMA_VERSION = 5;
  var WEB_KEY = 'thela_khata_web_v1';
  var cap = window.Capacitor;
  var isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  var TABLES = ['meta', 'items', 'sales', 'sale_items', 'stock_moves', 'receipts', 'expenses', 'settings', 'donations'];
  var DATA_TABLES = ['items', 'sales', 'sale_items', 'stock_moves', 'receipts', 'expenses', 'settings', 'donations'];
  var PK = { meta: 'key', items: 'id', sales: 'id', sale_items: 'id', stock_moves: 'id', receipts: 'id', expenses: 'id', settings: 'id', donations: 'id' };
  var COLUMNS = {
    meta: ['key', 'value'],
    items: ['id', 'name', 'price', 'cost', 'img', 'opening_qty', 'stock_qty', 'created_at', 'updated_at', 'pack', 'unit', 'base_unit', 'track_stock'],
    sales: ['id', 'date', 'items', 'total', 'cost', 'pay', 'who', 'paid', 'paid_on', 'cancelled', 'created_at'],
    sale_items: ['id', 'sale_id', 'item_id', 'name', 'qty', 'price', 'cost', 'amount', 'pack', 'unit'],
    stock_moves: ['id', 'item_id', 'date', 'type', 'qty', 'unit_cost', 'unit_price', 'amount', 'ref_id', 'note', 'cancelled', 'created_at'],
    receipts: ['id', 'sale_id', 'date', 'amount', 'mode', 'who', 'note', 'cancelled', 'created_at'],
    expenses: ['id', 'date', 'what', 'amount', 'created_at', 'kind', 'freq'],
    settings: ['id', 'shop', 'upi'],
    donations: ['id', 'name', 'amount', 'date', 'note', 'created_at']
  };
  var NUMERIC = { price: 1, cost: 1, opening_qty: 1, stock_qty: 1, created_at: 1, updated_at: 1, total: 1, amount: 1, qty: 1, unit_cost: 1, unit_price: 1, cancelled: 1, pack: 1, track_stock: 1 };
  var NULLABLE = { img: 1, paid_on: 1, ref_id: 1, item_id: 1, sale_id: 1 };
  var DEFAULTS = { pay: 'Cash', paid: 'Yes', mode: 'Cash', what: 'Other', type: 'in', name: 'Item', shop: '', upi: '', note: '', who: '', kind: 'daily', freq: '', unit: '', base_unit: 'pcs', track_stock: 1 };

  var SCHEMA_SQL = [
    'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)',
    'CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0, img TEXT, opening_qty REAL NOT NULL DEFAULT 0, stock_qty REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0, pack REAL NOT NULL DEFAULT 1, unit TEXT NOT NULL DEFAULT \'\', base_unit TEXT NOT NULL DEFAULT \'pcs\', track_stock INTEGER NOT NULL DEFAULT 1)',
    'CREATE TABLE IF NOT EXISTS sales (id TEXT PRIMARY KEY, date TEXT NOT NULL, items TEXT NOT NULL DEFAULT \'\', total INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0, pay TEXT NOT NULL DEFAULT \'Cash\', who TEXT NOT NULL DEFAULT \'\', paid TEXT NOT NULL DEFAULT \'Yes\', paid_on TEXT, cancelled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS sale_items (id TEXT PRIMARY KEY, sale_id TEXT NOT NULL, item_id TEXT, name TEXT NOT NULL, qty REAL NOT NULL DEFAULT 0, price INTEGER NOT NULL DEFAULT 0, cost INTEGER NOT NULL DEFAULT 0, amount INTEGER NOT NULL DEFAULT 0, pack REAL NOT NULL DEFAULT 1, unit TEXT NOT NULL DEFAULT \'\')',
    'CREATE TABLE IF NOT EXISTS stock_moves (id TEXT PRIMARY KEY, item_id TEXT NOT NULL, date TEXT NOT NULL, type TEXT NOT NULL, qty REAL NOT NULL DEFAULT 0, unit_cost INTEGER NOT NULL DEFAULT 0, unit_price INTEGER NOT NULL DEFAULT 0, amount INTEGER NOT NULL DEFAULT 0, ref_id TEXT, note TEXT, cancelled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, sale_id TEXT, date TEXT NOT NULL, amount INTEGER NOT NULL DEFAULT 0, mode TEXT NOT NULL DEFAULT \'Cash\', who TEXT NOT NULL DEFAULT \'\', note TEXT NOT NULL DEFAULT \'\', cancelled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, date TEXT NOT NULL, what TEXT NOT NULL DEFAULT \'Other\', amount INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT \'daily\', freq TEXT NOT NULL DEFAULT \'\')',
    'CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, shop TEXT NOT NULL DEFAULT \'\', upi TEXT NOT NULL DEFAULT \'\')',
    'CREATE TABLE IF NOT EXISTS donations (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT \'\', amount INTEGER NOT NULL DEFAULT 0, date TEXT NOT NULL DEFAULT \'\', note TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL DEFAULT 0)',
    'CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date)',
    'CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id)',
    'CREATE INDEX IF NOT EXISTS idx_sale_items_item ON sale_items(item_id)',
    'CREATE INDEX IF NOT EXISTS idx_moves_item ON stock_moves(item_id)',
    'CREATE INDEX IF NOT EXISTS idx_moves_ref ON stock_moves(ref_id)',
    'CREATE INDEX IF NOT EXISTS idx_receipts_sale ON receipts(sale_id)',
    'CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date)',
    'CREATE INDEX IF NOT EXISTS idx_donations_date ON donations(date)'
  ].join(';\n') + ';';

  /* ---------- small helpers ---------- */
  function now() { return Date.now(); }
  function today() { return new Date().toLocaleDateString('en-CA'); }
  var seq = 0;
  function uid(prefix) {
    seq = (seq + 1) % 100000;
    return prefix + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }
  function moneyStr(paise) {
    paise = Math.round(Number(paise) || 0);
    var neg = paise < 0, a = Math.abs(paise);
    var r = Math.floor(a / 100), p = a % 100;
    return (neg ? '-' : '') + r.toLocaleString('en-IN') + (p ? '.' + String(p).padStart(2, '0') : '');
  }
  function inr(paise) {
    var n = Math.round(Number(paise) || 0);
    return (n < 0 ? '-₹' : '₹') + moneyStr(Math.abs(n));
  }
  function parseMoney(v) {
    var s = String(v == null ? '' : v).replace(/[₹,\s]/g, '');
    if (s === '' || !/^-?\d*\.?\d*$/.test(s) || s === '.' || s === '-') return NaN;
    var n = Number(s);
    if (!isFinite(n)) return NaN;
    return Math.round(n * 100);
  }
  function qtyStr(q) { return String(Number((Number(q) || 0).toFixed(3))); }
  function parseQty(v) {
    var s = String(v == null ? '' : v).trim();
    if (s === '' || !/^\d*\.?\d*$/.test(s) || s === '.') return NaN;
    var n = Number(s);
    if (!isFinite(n) || n < 0) return NaN;
    return Math.round(n * 1000) / 1000;
  }

  /* ---------- SQLite adapter (Android phone) ---------- */
  function sqliteAdapter() {
    var plugin = cap.Plugins.CapacitorSQLite;
    var db = DB_NAME;
    return {
      init: async function () {
        try {
          await plugin.createConnection({ database: db, version: 1, encrypted: false, mode: 'no-encryption', readonly: false });
        } catch (e) {
          var createMsg = String((e && e.message) || e);
          if (!/already exists/i.test(createMsg)) throw e;
        }
        try {
          await plugin.open({ database: db, readonly: false });
        } catch (e) {
          var openMsg = String((e && e.message) || e);
          if (!/already open/i.test(openMsg)) throw e;
        }
        await plugin.execute({ database: db, statements: SCHEMA_SQL, transaction: true, readonly: false });
      },
      all: async function (table) {
        var r = await plugin.query({ database: db, statement: 'SELECT * FROM ' + table, values: [], readonly: false });
        var rows = (r && r.values) ? r.values : [];
        if (rows.length && Array.isArray(rows[0])) {
          var cols = rows[0];
          rows = rows.slice(1).map(function (a) {
            var o = {};
            cols.forEach(function (c, i) { o[c] = a[i]; });
            return o;
          });
        }
        return rows;
      },
      apply: async function (ops) {
        if (!ops.length) return;
        var stmts = [];
        for (var i = 0; i < ops.length; i++) {
          var op = ops[i], t = op.table;
          if (op.op === 'clear') {
            stmts.push({ statement: 'DELETE FROM ' + t, values: [] });
          } else if (op.op === 'delete') {
            stmts.push({ statement: 'DELETE FROM ' + t + ' WHERE ' + PK[t] + '=?', values: [op.id] });
          } else if (op.op === 'upsert') {
            var cols = COLUMNS[t];
            var vals = cols.map(function (c) {
              var v = op.row[c];
              return (v === undefined) ? null : v;
            });
            stmts.push({
              statement: 'INSERT OR REPLACE INTO ' + t + ' (' + cols.join(',') + ') VALUES (' + cols.map(function () { return '?'; }).join(',') + ')',
              values: vals
            });
          }
        }
        await plugin.executeSet({ database: db, set: stmts, transaction: true, readonly: false });
      },
      migrateTo2: async function () {
        /* Version 2: expenses get kind ('daily' | 'fixed') and freq ('day' | 'month' for fixed). */
        var alters = [
          'ALTER TABLE expenses ADD COLUMN kind TEXT NOT NULL DEFAULT \'daily\'',
          'ALTER TABLE expenses ADD COLUMN freq TEXT NOT NULL DEFAULT \'\''
        ];
        for (var i = 0; i < alters.length; i++) {
          try {
            await plugin.execute({ database: db, statements: alters[i], transaction: false, readonly: false });
          } catch (e) {
            /* Column may already exist; safe to ignore and continue. */
          }
        }
      },
      migrateTo3: async function () {
        /* Version 3: sell items in plates/packets while stock is kept in pcs/nos.
         * items.pack = stock units in 1 selling unit, items.unit = selling unit name (empty = same as stock),
         * items.base_unit = stock unit name. sale_items keep a copy of pack/unit at billing time. */
        var alters = [
          'ALTER TABLE items ADD COLUMN pack REAL NOT NULL DEFAULT 1',
          'ALTER TABLE items ADD COLUMN unit TEXT NOT NULL DEFAULT \'\'',
          'ALTER TABLE items ADD COLUMN base_unit TEXT NOT NULL DEFAULT \'pcs\'',
          'ALTER TABLE sale_items ADD COLUMN pack REAL NOT NULL DEFAULT 1',
          'ALTER TABLE sale_items ADD COLUMN unit TEXT NOT NULL DEFAULT \'\''
        ];
        for (var i = 0; i < alters.length; i++) {
          try {
            await plugin.execute({ database: db, statements: alters[i], transaction: false, readonly: false });
          } catch (e) {
            /* Column may already exist; safe to ignore and continue. */
          }
        }
      },
      migrateTo4: async function () {
        /* Version 4: track_stock flag - some items (like chai in cups, chicken roll made fresh)
         * may not be tracked in stock. Default is 1 (track). */
        var alters = [
          'ALTER TABLE items ADD COLUMN track_stock INTEGER NOT NULL DEFAULT 1'
        ];
        for (var i = 0; i < alters.length; i++) {
          try {
            await plugin.execute({ database: db, statements: alters[i], transaction: false, readonly: false });
          } catch (e) {
            /* Column may already exist; safe to ignore and continue. */
          }
        }
      },
      migrateTo5: async function () {
        /* Version 5: donations table - donor name and amount for the Donation page. */
        var stmts = [
          'CREATE TABLE IF NOT EXISTS donations (id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT \'\', amount INTEGER NOT NULL DEFAULT 0, date TEXT NOT NULL DEFAULT \'\', note TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL DEFAULT 0)',
          'CREATE INDEX IF NOT EXISTS idx_donations_date ON donations(date)'
        ];
        for (var i = 0; i < stmts.length; i++) {
          try {
            await plugin.execute({ database: db, statements: stmts[i], transaction: false, readonly: false });
          } catch (e) {
            /* Table may already exist; safe to ignore and continue. */
          }
        }
      }
    };
  }

  /* ---------- browser preview adapter ---------- */
  function webAdapter() {
    var data = null;
    function load() {
      try { data = JSON.parse(localStorage.getItem(WEB_KEY)); } catch (e) { data = null; }
      if (!data || typeof data !== 'object' || !data.tables) data = { tables: {} };
      TABLES.forEach(function (t) { if (!Array.isArray(data.tables[t])) data.tables[t] = []; });
    }
    function persist() { localStorage.setItem(WEB_KEY, JSON.stringify(data)); }
    return {
      init: async function () { load(); },
      all: async function (table) {
        load();
        return data.tables[table].map(function (r) { return Object.assign({}, r); });
      },
      apply: async function (ops) {
        load();
        for (var i = 0; i < ops.length; i++) {
          var op = ops[i], t = op.table, arr = data.tables[t], pk = PK[t];
          if (op.op === 'clear') { data.tables[t] = []; continue; }
          if (op.op === 'delete') {
            data.tables[t] = arr.filter(function (r) { return String(r[pk]) !== String(op.id); });
            continue;
          }
          if (op.op === 'upsert') {
            var idx = -1;
            for (var j = 0; j < arr.length; j++) if (String(arr[j][pk]) === String(op.row[pk])) { idx = j; break; }
            if (idx < 0) arr.push(Object.assign({}, op.row)); else arr[idx] = Object.assign({}, op.row);
          }
        }
        persist();
      },
      migrateTo2: async function () {
        load();
        data.tables.expenses.forEach(function (r) {
          if (r.kind !== 'fixed') r.kind = 'daily';
          if (r.freq === undefined || r.freq === null) r.freq = '';
        });
        persist();
      },
      migrateTo3: async function () {
        load();
        data.tables.items.forEach(function (r) {
          if (!(Number(r.pack) > 0)) r.pack = 1;
          if (r.unit === undefined || r.unit === null) r.unit = '';
          if (!r.base_unit) r.base_unit = 'pcs';
        });
        data.tables.sale_items.forEach(function (r) {
          if (!(Number(r.pack) > 0)) r.pack = 1;
          if (r.unit === undefined || r.unit === null) r.unit = '';
        });
        persist();
      },
      migrateTo4: async function () {
        load();
        data.tables.items.forEach(function (r) {
          if (r.track_stock === undefined || r.track_stock === null) r.track_stock = 1;
        });
        persist();
      },
      migrateTo5: async function () {
        load();
        if (!Array.isArray(data.tables.donations)) data.tables.donations = [];
        persist();
      }
    };
  }

  /* ---------- seeding + legacy migration ---------- */
  function sampleRows() {
    var t = now(), d = today();
    var sample = [
      ['1', 'Chai', 1000, 400, 100],
      ['2', 'Samosa', 1200, 600, 50],
      ['3', 'Momo plate', 5000, 2800, 20],
      ['4', 'Chowmein', 6000, 3200, 15],
      ['5', 'Egg roll', 4500, 2500, 20],
      ['6', 'Water bottle', 2000, 1400, 24]
    ];
    var rows = { items: [], sales: [], sale_items: [], stock_moves: [], receipts: [], expenses: [], settings: [], meta: [] };
    sample.forEach(function (a, i) {
      var id = a[0], name = a[1], price = a[2], cost = a[3], qty = a[4];
      rows.items.push({ id: id, name: name, price: price, cost: cost, img: null, opening_qty: qty, stock_qty: qty, created_at: t + i, updated_at: t, pack: 1, unit: '', base_unit: 'pcs', track_stock: 1 });
      rows.stock_moves.push({ id: 'SM_open_' + id, item_id: id, date: d, type: 'open', qty: qty, unit_cost: cost, unit_price: 0, amount: qty * cost, ref_id: id, note: 'Opening stock', cancelled: 0, created_at: t + i });
    });
    rows.settings.push({ id: 's', shop: 'My Stall', upi: '' });
    rows.meta.push({ key: 'schema_version', value: String(SCHEMA_VERSION) }, { key: 'seeded', value: 'sample' });
    return rows;
  }

  function legacyRows(L) {
    if (!L || !Array.isArray(L.Items)) return null;
    var rup = function (v) { return Math.round((Number(v) || 0) * 100); };
    var t = now(), d = today();
    var rows = { items: [], sales: [], sale_items: [], stock_moves: [], receipts: [], expenses: [], settings: [], meta: [] };
    var byName = {};
    L.Items.forEach(function (x, i) {
      var id = String(x.id || ('I' + i));
      var it = { id: id, name: String(x.name || 'Item'), price: rup(x.price), cost: rup(x.cost), img: x.img || null, opening_qty: 0, stock_qty: 0, created_at: i + 1, updated_at: t, pack: 1, unit: '', base_unit: 'pcs', track_stock: 1 };
      rows.items.push(it); byName[it.name] = it;
    });
    (L.Sales || []).forEach(function (x, idx) {
      var total = rup(x.total), cost = rup(x.cost), sid = String(x.id || ('B' + (t + idx)));
      var pay = ['Cash', 'UPI', 'Udhaar'].indexOf(x.pay) >= 0 ? x.pay : 'Cash';
      var paidYes = x.paid === 'Yes';
      var created = /^B\d+$/.test(sid) ? Number(sid.slice(1)) : t + idx;
      var date = String(x.date || d);
      rows.sales.push({ id: sid, date: date, items: String(x.items || ''), total: total, cost: cost, pay: pay, who: String(x.who || ''), paid: paidYes ? 'Yes' : 'No', paid_on: x.paidOn || null, cancelled: 0, created_at: created });
      String(x.items || '').split(', ').forEach(function (part, pi) {
        var m = part.match(/^(.*) x(\d+(?:\.\d+)?) = ₹?([\d.]+)$/);
        if (!m) return;
        var name = m[1], qty = Number(m[2]), amount = Math.round(Number(m[3]) * 100);
        var it = byName[name];
        var price = it ? it.price : Math.round(amount / qty);
        rows.sale_items.push({ id: sid + '_' + (pi + 1), sale_id: sid, item_id: it ? it.id : null, name: name, qty: qty, price: price, cost: it ? it.cost : 0, amount: amount, pack: 1, unit: '' });
      });
      if (paidYes) {
        rows.receipts.push({ id: 'R' + sid, sale_id: sid, date: String(x.paidOn || date), amount: total, mode: (pay === 'UPI' ? 'UPI' : 'Cash'), who: '', note: 'Bill ' + sid, cancelled: 0, created_at: created });
      }
    });
    (L.Expenses || []).forEach(function (x, i) {
      rows.expenses.push({ id: String(x.id || ('E' + i)), date: String(x.date || d), what: String(x.what || 'Other'), amount: rup(x.amount), created_at: i + 1, kind: 'daily', freq: '' });
    });
    var s0 = (L.Settings && L.Settings[0]) || {};
    rows.settings.push({ id: 's', shop: String(s0.shop || 'My Stall'), upi: String(s0.upi || '') });
    rows.meta.push({ key: 'schema_version', value: String(SCHEMA_VERSION) }, { key: 'seeded', value: 'migrated' });
    return rows;
  }

  function normalizeRow(t, r) {
    if (!r || typeof r !== 'object') return null;
    var row = {};
    COLUMNS[t].forEach(function (c) {
      var v = r[c];
      if (NUMERIC[c]) {
        row[c] = Number(v) || 0;
      } else if (NULLABLE[c]) {
        row[c] = (v === undefined || v === null || v === '') ? null : String(v);
      } else {
        if (v === undefined || v === null || v === '') v = (DEFAULTS[c] !== undefined ? DEFAULTS[c] : '');
        row[c] = String(v);
      }
    });
    if (t === 'settings' && !row.id) row.id = 's';
    if (t === 'donations' && !row.name) row.name = 'Donor';
    if (!row[PK[t]]) return null;
    if ('date' in row && !row.date) row.date = today();
    if (t === 'items' && !row.name) row.name = 'Item';
    if (t === 'items' || t === 'sale_items') {
      if (!(row.pack > 0)) row.pack = 1;
      row.unit = String(row.unit || '').trim();
    }
    if (t === 'items') row.base_unit = String(row.base_unit || '').trim() || 'pcs';
    if (t === 'items') row.track_stock = trackFlag(r.track_stock);
    return row;
  }
  function roundQty(v) { return Math.round((Number(v) || 0) * 1000) / 1000; }
  function trackFlag(v) { return (v === undefined || v === null || v === '') ? 1 : (Number(v) > 0 ? 1 : 0); }
  function packOf(r) { return Number(r && r.pack) > 0 ? Number(r.pack) : 1; }
  function unitPlural(unit, qty) {
    unit = String(unit || '');
    if (!unit) return '';
    if (Math.abs((Number(qty) || 0) - 1) < 1e-9) return unit;
    if (/^(pcs|nos|kg|g|mg|ml|ltr|cm|mm|m|ft)$/i.test(unit)) return unit;
    if (/(s|x|z|ch|sh)$/i.test(unit)) return unit + 'es';
    return unit + 's';
  }

  /* ---------- core state ---------- */
  var adapter = null;
  var state = { items: [], sales: [], sale_items: [], stock_moves: [], receipts: [], expenses: [], settings: [{ id: 's', shop: 'My Stall', upi: '' }], donations: [] };

  async function replaceRows(rows) {
    var ops = [];
    /* Keep local app-lock / account keys (auth_*) in meta when importing a backup. */
    var keepMeta = [];
    try {
      keepMeta = (await adapter.all('meta')).filter(function (r) { return String(r.key || '').indexOf('auth_') === 0; });
    } catch (e) { keepMeta = []; }
    DATA_TABLES.forEach(function (t) { ops.push({ op: 'clear', table: t }); });
    TABLES.forEach(function (t) {
      (rows[t] || []).forEach(function (r) {
        if (t === 'meta') {
          if (r.key === 'schema_version') return;
          ops.push({ op: 'upsert', table: t, row: r });
          return;
        }
        var nr = normalizeRow(t, r);
        if (nr) ops.push({ op: 'upsert', table: t, row: nr });
      });
    });
    keepMeta.forEach(function (r) { ops.push({ op: 'upsert', table: 'meta', row: { key: r.key, value: String(r.value || '') } }); });
    ops.push({ op: 'upsert', table: 'meta', row: { key: 'schema_version', value: String(SCHEMA_VERSION) } });
    await adapter.apply(ops);
  }

  async function init() {
    adapter = isNative ? sqliteAdapter() : webAdapter();
    await adapter.init();
    var meta = await adapter.all('meta');
    var mv = meta.filter(function (r) { return r.key === 'schema_version'; })[0];
    var version = mv ? (Number(mv.value) || 0) : 0;
    if (version < SCHEMA_VERSION) {
      if (version === 0) {
        var existing = await adapter.all('items');
        if (existing.length === 0) {
          var legacy = null;
          try { legacy = JSON.parse(localStorage.getItem('thela')); } catch (e) { legacy = null; }
          var migrated = legacyRows(legacy);
          if (migrated) {
            await replaceRows(migrated);
            try { localStorage.removeItem('thela'); } catch (e) {}
          } else {
            await replaceRows(sampleRows());
          }
        } else {
          await adapter.apply([{ op: 'upsert', table: 'meta', row: { key: 'schema_version', value: String(SCHEMA_VERSION) } }]);
        }
      } else {
        /* Existing database from an older app version: migrate step by step, never delete user data. */
        if (version < 2) {
          await adapter.migrateTo2();
        }
        if (version < 3) {
          await adapter.migrateTo3();
        }
        if (version < 4) {
          await adapter.migrateTo4();
        }
        if (version < 5) {
          await adapter.migrateTo5();
        }
        await adapter.apply([{ op: 'upsert', table: 'meta', row: { key: 'schema_version', value: String(SCHEMA_VERSION) } }]);
      }
    }
    await reload();
  }

  async function reload() {
    var all = await Promise.all(TABLES.map(function (t) { return adapter.all(t); }));
    var items = all[1], sales = all[2], sale_items = all[3], moves = all[4], receipts = all[5], expenses = all[6], settings = all[7], donations = all[8];
    items.forEach(function (i) {
      i.price = +i.price || 0; i.cost = +i.cost || 0; i.opening_qty = +i.opening_qty || 0; i.stock_qty = +i.stock_qty || 0;
      i.pack = packOf(i); i.unit = String(i.unit || '').trim(); i.base_unit = String(i.base_unit || '').trim() || 'pcs';
      i.track_stock = trackFlag(i.track_stock);
    });
    sales.forEach(function (s) { s.total = +s.total || 0; s.cost = +s.cost || 0; s.cancelled = +s.cancelled || 0; });
    sale_items.forEach(function (s) { s.qty = +s.qty || 0; s.price = +s.price || 0; s.cost = +s.cost || 0; s.amount = +s.amount || 0; s.pack = packOf(s); s.unit = String(s.unit || '').trim(); });
    moves.forEach(function (m) { m.qty = +m.qty || 0; m.unit_cost = +m.unit_cost || 0; m.unit_price = +m.unit_price || 0; m.amount = +m.amount || 0; m.cancelled = +m.cancelled || 0; });
    receipts.forEach(function (r) { r.amount = +r.amount || 0; r.cancelled = +r.cancelled || 0; });
    expenses.forEach(function (e) {
      e.amount = +e.amount || 0;
      e.kind = (e.kind === 'fixed') ? 'fixed' : 'daily';
      e.freq = (e.kind === 'fixed' && (e.freq === 'day' || e.freq === 'month')) ? e.freq : '';
    });
    donations.forEach(function (d) {
      d.name = String(d.name || '').trim() || 'Donor';
      d.amount = Math.round(+d.amount) || 0;
      d.date = String(d.date || '').trim() || today();
      d.note = String(d.note || '').trim();
      d.created_at = +d.created_at || 0;
    });
    items.sort(function (a, b) { return (a.created_at - b.created_at) || String(a.id).localeCompare(String(b.id)); });
    settings.sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
    if (!settings.length) settings.push({ id: 's', shop: 'My Stall', upi: '' });
    state = { items: items, sales: sales, sale_items: sale_items, stock_moves: moves, receipts: receipts, expenses: expenses, settings: settings, donations: donations };
  }

  /* ---------- writes ---------- */
  async function saveSettings(shop, upi) {
    await adapter.apply([{ op: 'upsert', table: 'settings', row: { id: 's', shop: String(shop || ''), upi: String(upi || '') } }]);
    await reload();
  }

  async function saveDonation(input) {
    var name = String(input && input.name || '').trim();
    if (!name) throw new Error('Enter the donor name.');
    var amount = Math.round(Number(input && input.amount) || 0);
    if (!(amount > 0)) throw new Error('Enter the amount.');
    var row = {
      id: (input && input.id) || uid('D'),
      name: name,
      amount: amount,
      date: String(input && input.date || '').trim() || today(),
      note: String(input && input.note || '').trim(),
      created_at: now()
    };
    await adapter.apply([{ op: 'upsert', table: 'donations', row: row }]);
    await reload();
    return row;
  }

  async function deleteDonation(id) {
    await adapter.apply([{ op: 'delete', table: 'donations', id: String(id) }]);
    await reload();
  }

  async function saveItem(input) {
    var t = now();
    var old = input.id ? state.items.filter(function (i) { return i.id === input.id; })[0] : null;
    var nid = input.id || uid('I');
    var price = input.price, cost = input.cost;
    var trackStock = trackFlag(input.track_stock);
    var openQty = trackStock === 1 ? roundQty(Math.max(0, Number(input.openingQty) || 0)) : 0;
    var baseUnit = String(input.baseUnit || input.base_unit || '').trim() || 'pcs';
    var sellUnit = String(input.unit || '').trim();
    var pack = sellUnit ? (Number(input.pack) || 0) : 1;
    if (!(pack > 0)) pack = 1;
    var ops = [];
    var stockQty;
    var openingMove = old ? state.stock_moves.filter(function (m) { return m.item_id === old.id && m.type === 'open' && !m.cancelled; })[0] : null;
    if (old) {
      var prevOpen = openingMove ? openingMove.qty : (Number(old.opening_qty) || 0);
      var delta = openQty - prevOpen;
      stockQty = trackStock === 1 ? roundQty((Number(old.stock_qty) || 0) + delta) : 0;
      if (openingMove) {
        if (trackStock === 1 && openQty > 0) ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, openingMove, { qty: openQty, unit_cost: cost, amount: Math.round(openQty * cost) }) });
        else ops.push({ op: 'delete', table: 'stock_moves', id: openingMove.id });
      } else if (trackStock === 1 && openQty > 0) {
        ops.push({ op: 'upsert', table: 'stock_moves', row: { id: 'SM_open_' + nid, item_id: nid, date: today(), type: 'open', qty: openQty, unit_cost: cost, unit_price: 0, amount: Math.round(openQty * cost), ref_id: nid, note: 'Opening stock', cancelled: 0, created_at: t } });
      }
    } else {
      stockQty = trackStock === 1 ? openQty : 0;
      if (trackStock === 1 && openQty > 0) ops.push({ op: 'upsert', table: 'stock_moves', row: { id: 'SM_open_' + nid, item_id: nid, date: today(), type: 'open', qty: openQty, unit_cost: cost, unit_price: 0, amount: Math.round(openQty * cost), ref_id: nid, note: 'Opening stock', cancelled: 0, created_at: t } });
    }
    var imgVal = (input.img !== undefined) ? input.img : (old ? old.img : null);
    var item = { id: nid, name: String(input.name), price: price, cost: cost, img: imgVal, opening_qty: openQty, stock_qty: stockQty, created_at: old ? old.created_at : t, updated_at: t, pack: pack, unit: sellUnit, base_unit: baseUnit, track_stock: trackStock };
    ops.push({ op: 'upsert', table: 'items', row: item });
    await adapter.apply(ops);
    await reload();
    return nid;
  }

  async function updateItemImage(id, dataUrl) {
    var old = state.items.filter(function (i) { return i.id === id; })[0];
    if (!old) return;
    await adapter.apply([{ op: 'upsert', table: 'items', row: Object.assign({}, old, { img: dataUrl, updated_at: now() }) }]);
    await reload();
  }

  async function addStock(itemId, qty, unitCost, date) {
    var it = state.items.filter(function (i) { return i.id === itemId; })[0];
    if (!it) throw new Error('Item not found.');
    if (it.track_stock !== 1) throw new Error(it.name + ' is set to "Don\'t record" in stock.');
    var t = now(), d = date || today();
    qty = roundQty(qty);
    var existing = state.stock_moves.filter(function (m) {
      return m.item_id === itemId && m.type === 'in' && !m.cancelled && m.date === d;
    });
    var ops = [];
    if (existing.length) {
      var keep = existing[0];
      var sumQty = qty, sumAmt = Math.round(qty * unitCost);
      existing.forEach(function (m, idx) {
        sumQty = roundQty(sumQty + (Number(m.qty) || 0));
        sumAmt += (Number(m.amount) || Math.round((Number(m.qty) || 0) * (Number(m.unit_cost) || 0)));
        if (idx > 0) ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, m, { cancelled: 1 }) });
      });
      ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, keep, { qty: sumQty, unit_cost: unitCost, amount: sumAmt, created_at: t }) });
    } else {
      ops.push({ op: 'upsert', table: 'stock_moves', row: { id: uid('M'), item_id: itemId, date: d, type: 'in', qty: qty, unit_cost: unitCost, unit_price: 0, amount: Math.round(qty * unitCost), ref_id: null, note: 'Stock added', cancelled: 0, created_at: t } });
    }
    var item = Object.assign({}, it, { cost: unitCost, stock_qty: roundQty((Number(it.stock_qty) || 0) + qty), updated_at: t });
    ops.push({ op: 'upsert', table: 'items', row: item });
    await adapter.apply(ops);
    await reload();
  }

  async function updateStockMove(moveId, qty, unitCost, date) {
    var mv = state.stock_moves.filter(function (m) { return m.id === moveId && m.type === 'in' && !m.cancelled; })[0];
    if (!mv) throw new Error('Stock entry not found.');
    var it = state.items.filter(function (i) { return i.id === mv.item_id; })[0];
    if (!it) throw new Error('Item not found.');
    var t = now(), d = date || mv.date || today();
    qty = roundQty(qty);
    var sameDay = state.stock_moves.filter(function (m) {
      return m.item_id === mv.item_id && m.type === 'in' && !m.cancelled && m.date === mv.date;
    });
    var oldTotalQty = sameDay.reduce(function (s, m) { return roundQty(s + (Number(m.qty) || 0)); }, 0);
    var delta = roundQty(qty - oldTotalQty);
    var ops = [];
    sameDay.forEach(function (m) {
      if (m.id !== mv.id) ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, m, { cancelled: 1 }) });
    });
    if (d !== mv.date) {
      var targetDay = state.stock_moves.filter(function (m) {
        return m.item_id === mv.item_id && m.type === 'in' && !m.cancelled && m.date === d;
      });
      var newQty = qty, newAmt = Math.round(qty * unitCost);
      targetDay.forEach(function (m) {
        newQty = roundQty(newQty + (Number(m.qty) || 0));
        newAmt += (Number(m.amount) || Math.round((Number(m.qty) || 0) * (Number(m.unit_cost) || 0)));
        ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, m, { cancelled: 1 }) });
      });
      ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, mv, { qty: newQty, unit_cost: unitCost, date: d, amount: newAmt, created_at: t }) });
    } else {
      ops.push({ op: 'upsert', table: 'stock_moves', row: Object.assign({}, mv, { qty: qty, unit_cost: unitCost, date: d, amount: Math.round(qty * unitCost), created_at: t }) });
    }
    var nextItem = Object.assign({}, it, { cost: unitCost, stock_qty: roundQty((Number(it.stock_qty) || 0) + delta), updated_at: t });
    ops.push({ op: 'upsert', table: 'items', row: nextItem });
    await adapter.apply(ops);
    await reload();
  }

  async function deleteStockMove(moveId) {
    var mv = state.stock_moves.filter(function (m) { return m.id === moveId && m.type === 'in' && !m.cancelled; })[0];
    if (!mv) throw new Error('Stock entry not found.');
    var it = state.items.filter(function (i) { return i.id === mv.item_id; })[0];
    var sameDay = state.stock_moves.filter(function (m) {
      return m.item_id === mv.item_id && m.type === 'in' && !m.cancelled && m.date === mv.date;
    });
    var totalQty = 0;
    var ops = sameDay.map(function (m) {
      totalQty = roundQty(totalQty + (Number(m.qty) || 0));
      return { op: 'upsert', table: 'stock_moves', row: Object.assign({}, m, { cancelled: 1 }) };
    });
    if (it) {
      ops.push({ op: 'upsert', table: 'items', row: Object.assign({}, it, { stock_qty: roundQty((Number(it.stock_qty) || 0) - totalQty), updated_at: now() }) });
    }
    await adapter.apply(ops);
    await reload();
  }

  async function deleteItem(id) {
    var ops = [{ op: 'delete', table: 'items', id: id }];
    state.stock_moves.forEach(function (m) { if (m.item_id === id) ops.push({ op: 'delete', table: 'stock_moves', id: m.id }); });
    await adapter.apply(ops);
    await reload();
  }

  async function checkout(cart, pay, who) {
    var lines = state.items.filter(function (i) { return Number(cart[i.id]) > 0; }).map(function (i) {
      var qty = Number(cart[i.id]), pack = packOf(i), unit = String(i.unit || '').trim();
      return { item: i, qty: qty, pack: pack, unit: unit, baseQty: roundQty(qty * pack), amount: Math.round(qty * i.price), cost: Math.round(qty * pack * i.cost) };
    });
    if (!lines.length) return { ok: false, msg: 'Tap an item first.' };
    if (pay === 'Udhaar' && !who) return { ok: false, msg: 'Enter the customer’s name.' };
    var id = uid('B'), d = today(), t = now();
    var total = lines.reduce(function (a, l) { return a + l.amount; }, 0);
    var cost = lines.reduce(function (a, l) { return a + l.cost; }, 0);
    var itemsText = lines.map(function (l) { return l.item.name + ' x' + qtyStr(l.qty) + (l.unit ? ' ' + unitPlural(l.unit, l.qty) : '') + ' = ₹' + moneyStr(l.amount); }).join(', ');
    var sale = { id: id, date: d, items: itemsText, total: total, cost: cost, pay: pay, who: pay === 'Udhaar' ? who : '', paid: pay === 'Udhaar' ? 'No' : 'Yes', paid_on: pay === 'Udhaar' ? null : d, cancelled: 0, created_at: t };
    var ops = [{ op: 'upsert', table: 'sales', row: sale }];
    lines.forEach(function (l, idx) {
      /* Stock moves are always in stock units (pcs/nos). A plate of 5 momos takes out 5 pcs.
       * Items not tracked in stock (track_stock=0) don't deduct stock. */
      ops.push({ op: 'upsert', table: 'sale_items', row: { id: id + '_' + (idx + 1), sale_id: id, item_id: l.item.id, name: l.item.name, qty: l.qty, price: l.item.price, cost: l.item.cost, amount: l.amount, pack: l.pack, unit: l.unit } });
      if (l.item.track_stock === 1) {
        ops.push({ op: 'upsert', table: 'stock_moves', row: { id: 'M' + id + '_' + (idx + 1), item_id: l.item.id, date: d, type: 'out', qty: l.baseQty, unit_cost: l.item.cost, unit_price: l.item.price, amount: l.amount, ref_id: id, note: 'Bill ' + id, cancelled: 0, created_at: t + idx } });
        ops.push({ op: 'upsert', table: 'items', row: Object.assign({}, l.item, { stock_qty: roundQty((Number(l.item.stock_qty) || 0) - l.baseQty), updated_at: t }) });
      }
    });
    if (pay !== 'Udhaar') {
      ops.push({ op: 'upsert', table: 'receipts', row: { id: 'R' + id, sale_id: id, date: d, amount: total, mode: pay, who: '', note: 'Bill ' + id, cancelled: 0, created_at: t } });
    }
    await adapter.apply(ops);
    await reload();
    return { ok: true, sale: state.sales.filter(function (s) { return s.id === id; })[0] };
  }

  async function cancelSale(id) {
    var sale = state.sales.filter(function (s) { return s.id === id && !s.cancelled; })[0];
    if (!sale) return;
    var t = now(), d = today();
    var ops = [{ op: 'upsert', table: 'sales', row: Object.assign({}, sale, { cancelled: 1 }) }];
    state.sale_items.filter(function (si) { return si.sale_id === id; }).forEach(function (si, idx) {
      /* Return stock only when this bill line actually took stock out.
       * The out move exists only for items that were tracked at billing time,
       * so cancelling an old bill after switching an item to tracked can't add fake stock. */
      var suffix = String(si.id).indexOf(id + '_') === 0 ? String(si.id).slice(id.length + 1) : String(idx + 1);
      var outMove = state.stock_moves.filter(function (m) { return m.id === 'M' + id + '_' + suffix; })[0];
      if (!outMove) return;
      var it = state.items.filter(function (i) { return i.id === si.item_id; })[0];
      /* Only return stock when the item still records stock. The out move exists only if
       * the item was tracked at billing time, so switching untracked -> tracked can't add fake stock. */
      if (!it || it.track_stock !== 1) return;
      var back = roundQty(Number(outMove.qty) || 0);
      if (!(back > 0)) return;
      ops.push({ op: 'upsert', table: 'stock_moves', row: { id: 'MR' + id + '_' + suffix, item_id: si.item_id || '', date: d, type: 'return', qty: back, unit_cost: si.cost, unit_price: si.price, amount: si.amount, ref_id: id, note: 'Bill cancelled', cancelled: 0, created_at: t + idx } });
      ops.push({ op: 'upsert', table: 'items', row: Object.assign({}, it, { stock_qty: roundQty((Number(it.stock_qty) || 0) + back), updated_at: t }) });
    });
    state.receipts.forEach(function (r) { if (r.sale_id === id && !r.cancelled) ops.push({ op: 'upsert', table: 'receipts', row: Object.assign({}, r, { cancelled: 1 }) }); });
    await adapter.apply(ops);
    await reload();
  }

  async function markPaid(id, how) {
    var sale = state.sales.filter(function (s) { return s.id === id; })[0];
    if (!sale || sale.paid !== 'No' || sale.cancelled) return;
    var t = now(), d = today();
    await adapter.apply([
      { op: 'upsert', table: 'sales', row: Object.assign({}, sale, { paid: 'Yes', pay: how, paid_on: d }) },
      { op: 'upsert', table: 'receipts', row: { id: 'R' + id, sale_id: id, date: d, amount: sale.total, mode: how, who: sale.who || '', note: 'Udhaar paid', cancelled: 0, created_at: t } }
    ]);
    await reload();
  }

  async function saveExpense(input) {
    var old = input.id ? state.expenses.filter(function (e) { return e.id === input.id; })[0] : null;
    var kind = input.kind === 'fixed' ? 'fixed' : 'daily';
    var freq = kind === 'fixed' ? (input.freq === 'day' ? 'day' : 'month') : '';
    var date;
    if (kind === 'fixed') date = input.date || (old && old.kind === 'fixed' ? old.date : today());
    else date = (old && old.kind === 'daily') ? old.date : (input.date || today());
    if (date > today()) date = today();
    var row = old
      ? Object.assign({}, old, { what: input.what, amount: input.amount, kind: kind, freq: freq, date: date })
      : { id: uid('E'), date: date, what: input.what, amount: input.amount, created_at: now(), kind: kind, freq: freq };
    await adapter.apply([{ op: 'upsert', table: 'expenses', row: row }]);
    await reload();
  }

  async function deleteExpense(id) {
    await adapter.apply([{ op: 'delete', table: 'expenses', id: id }]);
    await reload();
  }

  /* Effective expenses in a date range (YYYY-MM-DD strings, both days included).
   * Daily expenses: counted once on their date.
   * Fixed "every day": counted for every day from its start date inside the range.
   * Fixed "every month": full amount for a whole month; split over the days of the month
   *   when the range covers only part of that month (e.g. one day or one week).
   *   With opts.fullCurrentMonth, the current month always counts the full amount
   *   (used for Dashboard "All days together").
   * Returns [{id, what, kind, freq, date, amount, count}] with amount already totalled for the range.
   */
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function dateUTC(s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function daysBetween(a, b) { return Math.round((dateUTC(b) - dateUTC(a)) / 86400000); }
  function monthKey(s) { return String(s).slice(0, 7); }
  function expensesIn(start, end, opts) {
    var out = [];
    opts = opts || {};
    if (!isDate(start) || !isDate(end) || start > end) return out;
    state.expenses.forEach(function (e) {
      var ed = isDate(e.date) ? e.date : today();
      if (e.kind !== 'fixed') {
        if (ed >= start && ed <= end) out.push({ id: e.id, what: e.what, kind: 'daily', freq: '', date: ed, amount: e.amount, count: 1 });
        return;
      }
      if (e.freq === 'day') {
        var a = ed > start ? ed : start;
        if (a > end) return;
        var n = daysBetween(a, end) + 1;
        if (n > 0) out.push({ id: e.id, what: e.what, kind: 'fixed', freq: 'day', date: ed, amount: e.amount * n, count: n });
        return;
      }
      /* every month */
      var sm = monthKey(start), em = monthKey(end), fm = monthKey(ed);
      var lo = sm > fm ? sm : fm;
      if (lo > em) return;
      var y = +lo.slice(0, 4), m = +lo.slice(5, 7), ey = +em.slice(0, 4), emn = +em.slice(5, 7);
      var tm = monthKey(today()), total = 0, months = 0;
      while (y < ey || (y === ey && m <= emn)) {
        var mk = y + '-' + String(m).padStart(2, '0');
        var dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
        var mStart = mk + '-01', mEnd = mk + '-' + String(dim).padStart(2, '0');
        var ra = start > mStart ? start : mStart, rb = end < mEnd ? end : mEnd;
        if (ra < ed) ra = ed;
        if (ra <= rb) {
          var covered = (opts.fullCurrentMonth && mk === tm && ed <= mStart) ? dim : (daysBetween(ra, rb) + 1);
          total += e.amount * covered / dim;
          months++;
        }
        m++; if (m > 12) { m = 1; y++; }
      }
      if (months > 0) out.push({ id: e.id, what: e.what, kind: 'fixed', freq: 'month', date: ed, amount: Math.round(total), count: months });
    });
    return out;
  }

  /* ---------- backup ---------- */
  async function exportData() {
    await reload();
    var data = {};
    DATA_TABLES.forEach(function (t) { data[t] = state[t].map(function (r) { return Object.assign({}, r); }); });
    return { app: 'thela-khata', format: 1, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: data };
  }

  async function importData(obj) {
    if (!obj || ['thela-khata', 'stallkhata', 'stallsathi'].indexOf(obj.app) < 0 || !obj.data) throw new Error('This is not a StallSathi backup file.');
    var d = obj.data;
    if (!Array.isArray(d.items) || !Array.isArray(d.sales) || !Array.isArray(d.settings)) throw new Error('The backup file is missing data.');
    var rows = {};
    DATA_TABLES.forEach(function (t) {
      var src = Array.isArray(d[t]) ? d[t] : [];
      rows[t] = src.map(function (r) { return normalizeRow(t, r); }).filter(Boolean);
    });
    await replaceRows(rows);
    await reload();
  }

  function setting() {
    return state.settings[0] || { id: 's', shop: 'My Stall', upi: '' };
  }

  /* ---------- small local meta values (app lock PIN hash, account profile) ---------- */
  async function getMeta(key) {
    var rows = await adapter.all('meta');
    var r = rows.filter(function (x) { return x.key === key; })[0];
    return r ? r.value : null;
  }
  async function setMeta(key, value) {
    var ops = (value === null || value === undefined)
      ? [{ op: 'delete', table: 'meta', id: key }]
      : [{ op: 'upsert', table: 'meta', row: { key: key, value: String(value) } }];
    await adapter.apply(ops);
  }

  window.Store = {
    isNative: isNative,
    schemaVersion: SCHEMA_VERSION,
    get state() { return state; },
    init: init,
    reload: reload,
    setting: setting,
    saveSettings: saveSettings,
    saveItem: saveItem,
    updateItemImage: updateItemImage,
    addStock: addStock,
    updateStockMove: updateStockMove,
    deleteStockMove: deleteStockMove,
    deleteItem: deleteItem,
    checkout: checkout,
    cancelSale: cancelSale,
    markPaid: markPaid,
    saveExpense: saveExpense,
    deleteExpense: deleteExpense,
    expensesIn: expensesIn,
    saveDonation: saveDonation,
    deleteDonation: deleteDonation,
    exportData: exportData,
    importData: importData,
    getMeta: getMeta,
    setMeta: setMeta,
    moneyStr: moneyStr,
    inr: inr,
    parseMoney: parseMoney,
    qtyStr: qtyStr,
    parseQty: parseQty,
    unitPlural: unitPlural
  };
})();
