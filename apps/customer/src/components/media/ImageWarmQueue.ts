type WarmResult = { until: number; success: boolean };

// Fetch encoded files, not decoded bitmaps. Pending windows are replaceable:
// fast scrolling/tab changes must not leave a catalogue-sized download queue.
export class ImageWarmQueue {
  private windows = new Map<symbol, { urls: string[]; priority: number }>();
  private active = new Set<string>();
  private recent = new Map<string, WarmResult>();
  private pending: string[] = [];
  private paused = false;
  private policy = { concurrency: 2, pendingLimit: 32, secondary: true };

  constructor(private load: (uri: string) => Promise<boolean>, private now = Date.now) {}

  setWindow(owner: symbol, uris: readonly (string | undefined)[], priority = 1) {
    const urls = [...new Set(uris.filter((uri): uri is string => !!uri && /^https?:\/\/\S+$/i.test(uri)))].slice(0, 16);
    this.windows.delete(owner);
    if (urls.length) this.windows.set(owner, { urls, priority });
    this.schedule();
  }

  release(owner: symbol) { this.windows.delete(owner); this.schedule(); }
  setPaused(paused: boolean) { this.paused = paused; this.schedule(); }
  setPolicy(policy: { concurrency: number; pendingLimit: number; secondary: boolean }) {
    this.policy = { concurrency: Math.max(1, Math.min(2, policy.concurrency)), pendingLimit: Math.max(1, Math.min(32, policy.pendingLimit)), secondary: policy.secondary };
    this.schedule();
  }
  snapshot() { return { active: this.active.size, pending: this.pending.length, remembered: this.recent.size }; }

  private schedule() {
    const seen = new Set<string>();
    this.pending = [...this.windows.values()].filter(window => this.policy.secondary || window.priority > 0).reverse().sort((a, b) => b.priority - a.priority).flatMap(window => window.urls).filter(uri => {
      if (seen.has(uri)) return false;
      seen.add(uri);
      return !this.active.has(uri) && (this.recent.get(uri)?.until ?? 0) <= this.now();
    }).slice(0, this.policy.pendingLimit);
    while (!this.paused && this.active.size < this.policy.concurrency && this.pending.length) {
      const uri = this.pending.shift()!;
      this.active.add(uri);
      void Promise.resolve().then(() => this.load(uri)).then(
        success => this.remember(uri, success),
        () => this.remember(uri, false),
      ).finally(() => { this.active.delete(uri); this.schedule(); });
    }
  }

  private remember(uri: string, success: boolean) {
    this.recent.delete(uri);
    // A failed/offline prefetch can retry later; it never marks an image loaded.
    this.recent.set(uri, { until: this.now() + (success ? 600_000 : 15_000), success });
    while (this.recent.size > 256) this.recent.delete(this.recent.keys().next().value!);
  }
}
