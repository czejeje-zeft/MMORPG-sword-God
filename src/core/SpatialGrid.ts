export interface SpatialCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  kind: 'tree' | 'rock' | 'wall' | 'prop' | 'pillar';
}

export interface SpatialBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

/**
 * 2D Spatial Hash Grid for O(1) static obstacle & actor neighborhood queries.
 */
export class SpatialGrid<T extends { x: number; z: number }> {
  private readonly cellSize: number;
  private readonly buckets = new Map<number, T[]>();

  constructor(cellSize = 24) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cz: number): number {
    // Supports world coords within [-2048..2048] cleanly
    return ((cx + 512) << 12) | (cz + 512);
  }

  clear(): void {
    this.buckets.clear();
  }

  insert(item: T): void {
    const cx = Math.floor(item.x / this.cellSize);
    const cz = Math.floor(item.z / this.cellSize);
    const k = this.key(cx, cz);
    let arr = this.buckets.get(k);
    if (!arr) {
      arr = [];
      this.buckets.set(k, arr);
    }
    arr.push(item);
  }

  insertSpanningBox(box: SpatialBoxCollider, store: Map<number, SpatialBoxCollider[]>): void {
    const minCx = Math.floor(box.minX / this.cellSize);
    const maxCx = Math.floor(box.maxX / this.cellSize);
    const minCz = Math.floor(box.minZ / this.cellSize);
    const maxCz = Math.floor(box.maxZ / this.cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = this.key(cx, cz);
        let arr = store.get(k);
        if (!arr) {
          arr = [];
          store.set(k, arr);
        }
        arr.push(box);
      }
    }
  }

  queryRadius(x: number, z: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCz = Math.floor((z - radius) / this.cellSize);
    const maxCz = Math.floor((z + radius) / this.cellSize);
    const rSq = radius * radius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.buckets.get(this.key(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          const dx = item.x - x;
          const dz = item.z - z;
          if (dx * dx + dz * dz <= rSq) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }
}

export class CollisionWorld {
  readonly circleGrid = new SpatialGrid<SpatialCircleCollider>(20);
  private readonly boxBuckets = new Map<number, SpatialBoxCollider[]>();
  private readonly seenBoxes = new Set<SpatialBoxCollider>();
  private readonly tmpCircles: SpatialCircleCollider[] = [];
  private readonly cellSize = 20;

  private boxKey(cx: number, cz: number): number {
    return ((cx + 512) << 12) | (cz + 512);
  }

  addCircle(c: SpatialCircleCollider): void {
    this.circleGrid.insert(c);
  }

  addBox(box: SpatialBoxCollider): void {
    const minCx = Math.floor(box.minX / this.cellSize);
    const maxCx = Math.floor(box.maxX / this.cellSize);
    const minCz = Math.floor(box.minZ / this.cellSize);
    const maxCz = Math.floor(box.maxZ / this.cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = this.boxKey(cx, cz);
        let arr = this.boxBuckets.get(k);
        if (!arr) {
          arr = [];
          this.boxBuckets.set(k, arr);
        }
        arr.push(box);
      }
    }
  }

  /**
   * Resolves horizontal circle-vs-circle and circle-vs-AABB collisions with smooth sliding.
   */
  resolveMovement(
    pos: { x: number; y: number; z: number },
    actorRadius: number
  ): void {
    // 1. Circle obstacles (trees, rocks, lamp posts)
    this.circleGrid.queryRadius(pos.x, pos.z, actorRadius + 3.5, this.tmpCircles);
    for (let i = 0; i < this.tmpCircles.length; i++) {
      const c = this.tmpCircles[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minDist = actorRadius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.x += minDist;
        }
      }
    }

    // 2. AABB Walls & Houses
    this.seenBoxes.clear();
    const minCx = Math.floor((pos.x - actorRadius - 1) / this.cellSize);
    const maxCx = Math.floor((pos.x + actorRadius + 1) / this.cellSize);
    const minCz = Math.floor((pos.z - actorRadius - 1) / this.cellSize);
    const maxCz = Math.floor((pos.z + actorRadius + 1) / this.cellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const arr = this.boxBuckets.get(this.boxKey(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const box = arr[i];
          if (this.seenBoxes.has(box)) continue;
          this.seenBoxes.add(box);

          if (box.maxY !== undefined && pos.y > box.maxY) continue;
          if (box.minY !== undefined && pos.y + 1.8 < box.minY) continue;

          const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
          const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
          const dx = pos.x - closestX;
          const dz = pos.z - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < actorRadius * actorRadius) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const push = actorRadius - dist;
              pos.x += (dx / dist) * push;
              pos.z += (dz / dist) * push;
            } else {
              // Inside box: push out toward nearest edge
              const dl = Math.abs(pos.x - box.minX);
              const dr = Math.abs(box.maxX - pos.x);
              const dt = Math.abs(pos.z - box.minZ);
              const db = Math.abs(box.maxZ - pos.z);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) pos.x = box.minX - actorRadius;
              else if (m === dr) pos.x = box.maxX + actorRadius;
              else if (m === dt) pos.z = box.minZ - actorRadius;
              else pos.z = box.maxZ + actorRadius;
            }
          }
        }
      }
    }
  }
}
