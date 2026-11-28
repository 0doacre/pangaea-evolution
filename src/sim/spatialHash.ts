export class SpatialHash<T extends { x: number; y: number }> {
  private readonly cellSize: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly buckets: T[][];

  constructor(worldWidth: number, worldHeight: number, cellSize: number) {
    this.cellSize = cellSize;
    this.cols = Math.max(1, Math.ceil(worldWidth / cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / cellSize));
    const total = this.cols * this.rows;
    this.buckets = Array.from({ length: total }, () => []);
  }

  clear(): void {
    for (let i = 0; i < this.buckets.length; i++) {
      this.buckets[i].length = 0;
    }
  }

  insert(item: T): void {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(item.x / this.cellSize)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(item.y / this.cellSize)));
    this.buckets[cy * this.cols + cx].push(item);
  }

  queryRadius(x: number, y: number, radius: number, visitor: (item: T) => void): void {
    const minCx = Math.max(0, Math.floor((x - radius) / this.cellSize));
    const maxCx = Math.min(this.cols - 1, Math.floor((x + radius) / this.cellSize));
    const minCy = Math.max(0, Math.floor((y - radius) / this.cellSize));
    const maxCy = Math.min(this.rows - 1, Math.floor((y + radius) / this.cellSize));

    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOffset = cy * this.cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets[rowOffset + cx];
        for (let i = 0; i < bucket.length; i++) {
          visitor(bucket[i]);
        }
      }
    }
  }
}
