/**
 * Zero-GC fixed-capacity object pool for particles, slash trails, and effects.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly active: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;

  constructor(initialSize: number, factory: () => T, resetFn: (item: T) => void) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      this.items.push(this.factory());
    }
  }

  acquire(): T {
    const item = this.items.length > 0 ? this.items.pop()! : this.factory();
    this.resetFn(item);
    this.active.push(item);
    return item;
  }

  releaseAt(activeIndex: number): void {
    const lastIdx = this.active.length - 1;
    const item = this.active[activeIndex];
    if (activeIndex !== lastIdx) {
      this.active[activeIndex] = this.active[lastIdx];
    }
    this.active.pop();
    this.items.push(item);
  }

  getActive(): readonly T[] {
    return this.active;
  }

  clear(): void {
    while (this.active.length > 0) {
      this.items.push(this.active.pop()!);
    }
  }
}
