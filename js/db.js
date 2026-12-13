/* IndexedDB minimale, usato sia dalla pagina sia dal service worker. */
(function (root) {
  'use strict';
  const DB_NAME = 'il-mio-percorso';
  const DB_VERSION = 1;
  let dbPromise = null;

  // Archivio in memoria se IndexedDB non è disponibile (anteprime, navigazione privata)
  let memory = null;
  function memDB() {
    const stores = { days: new Map(), weights: new Map(), kv: new Map() };
    const keyOf = (name, v, k) => (k !== undefined ? k : name === 'kv' ? undefined : v.date);
    return {
      get: async (n, k) => stores[n].get(k),
      getAll: async (n) => Array.from(stores[n].values()),
      put: async (n, v, k) => { stores[n].set(keyOf(n, v, k), v); },
      del: async (n, k) => { stores[n].delete(k); },
      clear: async (n) => { stores[n].clear(); },
    };
  }

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('days')) db.createObjectStore('days', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('weights')) db.createObjectStore('weights', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function wrap(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      Promise.resolve(fn(s)).then((r) => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  async function run(op, store, mode, fn, args) {
    if (!memory) {
      try { return await tx(store, mode, fn); } catch (e) { memory = memDB(); root.DB.persistent = false; }
    }
    return memory[op](store, ...args);
  }

  const DB = {
    persistent: true,
    get: (store, key) => run('get', store, 'readonly', (s) => wrap(s.get(key)), [key]),
    getAll: (store) => run('getAll', store, 'readonly', (s) => wrap(s.getAll()), []),
    put: (store, value, key) => run('put', store, 'readwrite', (s) => wrap(key === undefined ? s.put(value) : s.put(value, key)), [value, key]),
    del: (store, key) => run('del', store, 'readwrite', (s) => wrap(s.delete(key)), [key]),
    clear: (store) => run('clear', store, 'readwrite', (s) => wrap(s.clear()), []),
    async getKV(key, fallback) {
      const v = await DB.get('kv', key);
      return v === undefined ? fallback : v;
    },
    setKV: (key, value) => DB.put('kv', value, key),
  };

  root.DB = DB;
})(typeof self !== 'undefined' ? self : window);
