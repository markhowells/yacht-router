/**
 * Spatial hash for efficient dominance checking.
 * Provides O(1) average-case lookup for nearby points.
 */

export class SpatialHash {
  constructor(cellSize = 0.02) {
    this.cellSize = cellSize; // Cell size in degrees
    this.hash = new Map();
  }

  /**
   * Generate hash key for a position.
   * @param {number} lat - Latitude in degrees
   * @param {number} lon - Longitude in degrees
   * @returns {string} Hash key
   */
  getKey(lat, lon) {
    const latKey = Math.floor(lat / this.cellSize);
    const lonKey = Math.floor(lon / this.cellSize);
    return `${latKey},${lonKey}`;
  }

  /**
   * Insert a point into the spatial hash.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @param {*} data - Associated data
   */
  insert(lat, lon, data) {
    const key = this.getKey(lat, lon);
    if (!this.hash.has(key)) {
      this.hash.set(key, []);
    }
    this.hash.get(key).push({ lat, lon, data });
  }

  /**
   * Find all points within a cell.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @returns {Array} Points in the cell
   */
  findInCell(lat, lon) {
    const key = this.getKey(lat, lon);
    return this.hash.get(key) || [];
  }

  /**
   * Find all points in a 3x3 neighborhood around a position.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @returns {Array} Points in neighborhood
   */
  findNearby(lat, lon) {
    const nearby = [];

    // Check 3x3 grid of cells
    for (let dlat = -1; dlat <= 1; dlat++) {
      for (let dlon = -1; dlon <= 1; dlon++) {
        const searchLat = lat + dlat * this.cellSize;
        const searchLon = lon + dlon * this.cellSize;
        const points = this.findInCell(searchLat, searchLon);
        nearby.push(...points);
      }
    }

    return nearby;
  }

  /**
   * Find the closest point to a given position.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @param {number} maxDistance - Maximum search distance in degrees
   * @returns {Object|null} Closest point or null
   */
  findClosest(lat, lon, maxDistance = this.cellSize * 2) {
    const nearby = this.findNearby(lat, lon);
    let closest = null;
    let minDistance = maxDistance;

    for (const point of nearby) {
      const distance = Math.sqrt(
        Math.pow(point.lat - lat, 2) + Math.pow(point.lon - lon, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        closest = point;
      }
    }

    return closest;
  }

  /**
   * Clear all points from the hash.
   */
  clear() {
    this.hash.clear();
  }

  /**
   * Get the number of cells in use.
   * @returns {number} Cell count
   */
  getCellCount() {
    return this.hash.size;
  }

  /**
   * Get the total number of points stored.
   * @returns {number} Point count
   */
  getPointCount() {
    let count = 0;
    for (const points of this.hash.values()) {
      count += points.length;
    }
    return count;
  }

  /**
   * Get statistics about the spatial hash.
   * @returns {Object} Statistics
   */
  getStats() {
    const cellCount = this.getCellCount();
    const pointCount = this.getPointCount();
    const avgPointsPerCell = cellCount > 0 ? pointCount / cellCount : 0;

    let maxPointsInCell = 0;
    for (const points of this.hash.values()) {
      maxPointsInCell = Math.max(maxPointsInCell, points.length);
    }

    return {
      cellSize: this.cellSize,
      cellCount,
      pointCount,
      avgPointsPerCell: avgPointsPerCell.toFixed(2),
      maxPointsInCell
    };
  }
}
