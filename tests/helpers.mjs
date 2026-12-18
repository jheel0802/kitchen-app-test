// Test helpers only. Nothing here implements the app.
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Loads the real app module. Imported inside each test, so a missing
// module fails every test on its own instead of the whole file.
export async function openApp(storage) {
  const { createStore } = await import('../src/store.js');
  return createStore(storage);
}

// localStorage-shaped storage that outlives one "app session",
// so making a new store on the same storage is closing and reopening the app.
export class MemoryStorage {
  #data = new Map();
  get length() { return this.#data.size; }
  key(i) { return [...this.#data.keys()][i] ?? null; }
  getItem(k) { return this.#data.has(k) ? this.#data.get(k) : null; }
  setItem(k, v) { this.#data.set(k, String(v)); }
  removeItem(k) { this.#data.delete(k); }
  clear() { this.#data.clear(); }
}

// Records each confirm prompt and answers it.
export function confirmer(answer) {
  const fn = (message) => { fn.messages.push(message); return answer; };
  fn.messages = [];
  return fn;
}

const SCOPE = 'https://kitchen.example/';

// Cache Storage API, so the real sw.js can run outside a browser.
class FakeCache {
  constructor(net) { this.net = net; this.entries = new Map(); }
  key(req) { return typeof req === 'string' ? new URL(req, SCOPE).href : req.url; }
  async match(req) { return this.entries.get(this.key(req))?.clone(); }
  async put(req, res) { this.entries.set(this.key(req), res.clone()); }
  async add(req) { await this.addAll([req]); }
  async addAll(reqs) {
    const got = [];
    for (const r of reqs) got.push([this.key(r), await this.net.fetch(this.key(r))]);
    for (const [k, res] of got) this.entries.set(k, res);
  }
  async delete(req) { return this.entries.delete(this.key(req)); }
  async keys() { return [...this.entries.keys()].map((u) => new Request(u)); }
}

class FakeCacheStorage {
  constructor(net) { this.net = net; this.map = new Map(); }
  async open(name) {
    if (!this.map.has(name)) this.map.set(name, new FakeCache(this.net));
    return this.map.get(name);
  }
  async has(name) { return this.map.has(name); }
  async delete(name) { return this.map.delete(name); }
  async keys() { return [...this.map.keys()]; }
  async match(req) {
    for (const c of this.map.values()) { const r = await c.match(req); if (r) return r; }
    return undefined;
  }
}

// Runs the app's real sw.js in a worker-like global with a switchable network.
export async function loadServiceWorker() {
  const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const net = {
    online: true,
    async fetch(input) {
      if (!net.online) throw new TypeError('Failed to fetch (offline)');
      const url = typeof input === 'string' ? new URL(input, SCOPE).href : input.url;
      return new Response(`network copy of ${url}`, { status: 200 });
    },
  };
  const caches = new FakeCacheStorage(net);
  const listeners = {};
  const global = {
    caches,
    fetch: (i) => net.fetch(i),
    location: new URL(SCOPE),
    registration: { scope: SCOPE },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn); },
    Request, Response, Headers, URL, console, Promise, setTimeout,
  };
  global.self = global;
  vm.runInNewContext(source, global, { filename: 'sw.js' });

  async function lifecycle(type) {
    const waits = [];
    for (const fn of listeners[type] ?? []) fn({ waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
  }
  return {
    net,
    caches,
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
    async fetch(path) {
      const request = new Request(new URL(path, SCOPE).href);
      let response;
      for (const fn of listeners.fetch ?? []) fn({ request, respondWith: (p) => { response = p; } });
      if (!response) throw new Error('service worker did not answer the request');
      return response;
    },
  };
}
