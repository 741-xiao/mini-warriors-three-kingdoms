/**
 * 高性能零 GC 空间哈希网格（Spatial Hash Grid, 默认 64x64px 一格）
 * 每帧将存活单位注册进固定网格桶中：
 * - 友军 Boids 软分离与近战索敌严格只查询周围 9 宫格 (queryNineCells)
 * - 远程/AOE 按半径覆盖的局部网格窗口查询 (queryRadius)
 * 彻底消除 O(N²) 双重循环遍历，轻松支撑 1000+ 单位 60fps。
 */
export class SpatialHashGrid<T extends { x: number; y: number; alive: boolean }> {
  public readonly cellSize: number;
  public readonly cols: number;
  public readonly rows: number;
  private readonly buckets: T[][];
  private readonly counts: Int32Array;

  constructor(worldWidth: number, worldHeight: number, cellSize = 64) {
    this.cellSize = cellSize;
    this.cols = Math.ceil(worldWidth / cellSize) + 1;
    this.rows = Math.ceil(worldHeight / cellSize) + 1;
    const total = this.cols * this.rows;
    this.buckets = Array.from({ length: total }, () => []);
    this.counts = new Int32Array(total);
  }

  /** 每帧重置桶计数，复用底层数组避免产生 GC 垃圾 */
  public clear(): void {
    this.counts.fill(0);
    for (const bucket of this.buckets) bucket.length = 0;
  }

  private clampCol(x: number): number {
    const c = (x / this.cellSize) | 0;
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  private clampRow(y: number): number {
    const r = (y / this.cellSize) | 0;
    return r < 0 ? 0 : r >= this.rows ? this.rows - 1 : r;
  }

  /** 注册单个存活单位 */
  public insert(unit: T): void {
    if (!unit.alive) return;
    const c = this.clampCol(unit.x);
    const r = this.clampRow(unit.y);
    const idx = r * this.cols + c;
    const pos = this.counts[idx];
    this.buckets[idx][pos] = unit;
    this.counts[idx] = pos + 1;
  }

  /**
   * 严格查询 (x, y) 所在格及其周围 9 宫格（3x3 邻域）内的存活单位，
   * 结果写入调用方传入的 out 数组（返回写入数量），零临时数组分配！
   */
  public queryNineCells(x: number, y: number, out: T[]): number {
    const cc = this.clampCol(x);
    const cr = this.clampRow(y);
    const minC = cc > 0 ? cc - 1 : 0;
    const maxC = cc + 1 < this.cols ? cc + 1 : this.cols - 1;
    const minR = cr > 0 ? cr - 1 : 0;
    const maxR = cr + 1 < this.rows ? cr + 1 : this.rows - 1;

    let written = 0;
    for (let r = minR; r <= maxR; r++) {
      const rowOffset = r * this.cols;
      for (let c = minC; c <= maxC; c++) {
        const idx = rowOffset + c;
        const len = this.counts[idx];
        const bucket = this.buckets[idx];
        for (let i = 0; i < len; i++) {
          out[written++] = bucket[i];
        }
      }
    }
    return written;
  }

  /**
   * 查询圆形区域内的存活单位（仅扫描半径覆盖的局部网格单元，不做全表扫描）
   */
  public queryRadius(x: number, y: number, radius: number, out: T[]): number {
    const minC = this.clampCol(x - radius);
    const maxC = this.clampCol(x + radius);
    const minR = this.clampRow(y - radius);
    const maxR = this.clampRow(y + radius);
    const r2 = radius * radius;

    let written = 0;
    for (let r = minR; r <= maxR; r++) {
      const rowOffset = r * this.cols;
      for (let c = minC; c <= maxC; c++) {
        const idx = rowOffset + c;
        const len = this.counts[idx];
        const bucket = this.buckets[idx];
        for (let i = 0; i < len; i++) {
          const u = bucket[i];
          const dx = u.x - x;
          const dy = u.y - y;
          if (dx * dx + dy * dy <= r2) {
            out[written++] = u;
          }
        }
      }
    }
    return written;
  }
}
