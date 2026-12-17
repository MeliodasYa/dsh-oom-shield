/**
 * Zero-dependency BoundedLruMap & mapWithConcurrency helper generator.
 */

export function generateBoundedHelpers({ lang = "js" } = {}) {
  if (lang === "python") {
    return {
      ok: true,
      lang: "python",
      code: `import asyncio
from collections import OrderedDict

class BoundedLruCache:
    def __init__(self, max_entries: int = 1000):
        self.max_entries = max_entries
        self._store = OrderedDict()

    def get(self, key):
        if key not in self._store:
            return None
        self._store.move_to_end(key)
        return self._store[key]

    def set(self, key, value):
        if key in self._store:
            self._store.move_to_end(key)
        self._store[key] = value
        while len(self._store) > self.max_entries:
            self._store.popitem(last=False)

async def map_with_concurrency(items, limit: int, worker):
    sem = asyncio.Semaphore(max(1, limit))
    async def run_one(item):
        async with sem:
            return await worker(item)
    return await asyncio.gather(*(run_one(i) for i in items))
`,
    };
  }

  return {
    ok: true,
    lang: "js",
    code: `export class BoundedLruMap {
  constructor({ maxEntries = 1000, ttlMs = 0 } = {}) {
    this.maxEntries = Math.max(1, maxEntries);
    this.ttlMs = Math.max(0, ttlMs);
    this.map = new Map();
  }
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (this.ttlMs > 0 && Date.now() > entry.exp) { this.map.delete(key); return undefined; }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.val;
  }
  set(key, val) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { val, exp: this.ttlMs > 0 ? Date.now() + this.ttlMs : 0 });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    return this;
  }
}

export async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}
`,
  };
}
