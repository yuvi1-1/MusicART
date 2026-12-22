/** A small in-memory cache that forgets the least recently used entries. */
class Cache {
  constructor(maxEntries, maxAgeMs = Infinity) {
    this.maxEntries = maxEntries;
    this.maxAgeMs = maxAgeMs;
    this.entries = new Map();
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    if (Date.now() - entry.savedAt > this.maxAgeMs) return undefined;
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    this.entries.delete(key);
    this.entries.set(key, { value, savedAt: Date.now() });
    if (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value);
    }
  }

  clear() {
    this.entries.clear();
  }
}

module.exports = Cache;
