/**
 * Pruning strategies for managing exponential growth of isochrone points.
 * Critical for keeping computation time and memory usage under control.
 */

export class PruningEngine {
  constructor(config) {
    this.config = config.pruning;
  }

  /**
   * Apply full pruning pipeline to an isochrone.
   * @param {Array} points - Candidate points to prune
   * @param {Object} destination - {lat, lon}
   * @param {number} elapsedTime - Time since route start (hours)
   * @returns {Array} Pruned points
   */
  applyPruning(points, destination, elapsedTime) {
    let pruned = points;

    // Apply pruning in order of efficiency
    pruned = this.timeWindowPruning(pruned, destination, elapsedTime);
    pruned = this.distanceBasedCulling(pruned, destination, elapsedTime);
    pruned = this.vmgThresholdPruning(pruned, destination);
    pruned = this.dominancePruning(pruned);
    pruned = this.sectorBasedPruning(pruned, destination);

    return pruned;
  }

  /**
   * 1. Time-Window Pruning
   * Discard points that cannot possibly reach destination within max duration.
   */
  timeWindowPruning(points, destination, elapsedTime) {
    const maxDuration = this.config.maxDurationHours || 120;
    const maxBoatSpeed = 12; // knots, TODO: get from polars

    return points.filter(point => {
      const distanceToDestination = this.calculateDistance(
        point.lat, point.lon,
        destination.lat, destination.lon
      );
      const minRemainingTime = distanceToDestination / maxBoatSpeed;
      return (elapsedTime + minRemainingTime) <= maxDuration;
    });
  }

  /**
   * 2. Distance-Based Culling
   * Eliminate points too far from rhumb line to destination.
   */
  distanceBasedCulling(points, destination, elapsedTime) {
    const baseDistance = this.config.maxLateralDeviationNm || 100;
    const growthFactor = this.config.lateralGrowthNmPerHour || 15;
    const maxLateralDistance = baseDistance + growthFactor * elapsedTime;

    // TODO: Calculate rhumb line and cross-track distance properly
    // For now, simple radius check
    return points.filter(point => {
      const distance = this.calculateDistance(
        point.lat, point.lon,
        destination.lat, destination.lon
      );
      return distance < maxLateralDistance * 2; // Placeholder
    });
  }

  /**
   * 3. VMG Threshold Pruning
   * Eliminate points making poor progress toward destination.
   */
  vmgThresholdPruning(points, destination) {
    const threshold = this.config.vmgThreshold || 0.4;

    // Calculate VMG for each point
    const pointsWithVMG = points.map(point => {
      const bearing = this.calculateBearing(
        point.lat, point.lon,
        destination.lat, destination.lon
      );
      const vmg = Math.cos(((point.heading - bearing) * Math.PI) / 180);
      return { ...point, vmg };
    });

    // Find max VMG
    const maxVMG = Math.max(...pointsWithVMG.map(p => p.vmg));

    // Filter by threshold
    return pointsWithVMG.filter(p => p.vmg >= threshold * maxVMG);
  }

  /**
   * 4. Dominance Pruning
   * If two points are at the same location, keep only the one that arrived earlier.
   */
  dominancePruning(points) {
    const tolerance = this.config.spatialToleranceDegrees || 0.02;
    const spatialHash = new Map();

    const getKey = (lat, lon) => {
      const latKey = Math.floor(lat / tolerance);
      const lonKey = Math.floor(lon / tolerance);
      return `${latKey},${lonKey}`;
    };

    const dominantPoints = [];

    for (const point of points) {
      const key = getKey(point.lat, point.lon);

      // Check 3x3 neighborhood for nearby points
      let dominated = false;
      for (let dlat = -1; dlat <= 1; dlat++) {
        for (let dlon = -1; dlon <= 1; dlon++) {
          const neighborKey = getKey(
            point.lat + dlat * tolerance,
            point.lon + dlon * tolerance
          );
          const existing = spatialHash.get(neighborKey);

          if (existing) {
            const distance = this.calculateDistance(
              point.lat, point.lon,
              existing.lat, existing.lon
            );

            if (distance < tolerance * 60) { // Convert to nautical miles
              if (existing.time <= point.time) {
                dominated = true;
                break;
              } else {
                // Current point is better, replace existing
                spatialHash.set(neighborKey, point);
              }
            }
          }
        }
        if (dominated) break;
      }

      if (!dominated) {
        spatialHash.set(key, point);
        dominantPoints.push(point);
      }
    }

    return dominantPoints;
  }

  /**
   * 5. Sector-Based Pruning
   * Divide space into angular sectors, keep only best point per sector.
   */
  sectorBasedPruning(points, destination) {
    const sectorCount = this.config.sectorCount || 16;
    const sectorAngle = 360 / sectorCount;
    const sectors = new Array(sectorCount).fill(null);

    for (const point of points) {
      const bearing = this.calculateBearing(
        point.lat, point.lon,
        destination.lat, destination.lon
      );
      const sectorIndex = Math.floor(bearing / sectorAngle) % sectorCount;

      // Keep point with earliest arrival time in each sector
      if (!sectors[sectorIndex] || point.time < sectors[sectorIndex].time) {
        sectors[sectorIndex] = point;
      }
    }

    return sectors.filter(p => p !== null);
  }

  /**
   * Calculate great circle distance in nautical miles.
   */
  calculateDistance(lat1, lon1, lat2, lon2) {
    // Haversine formula
    const R = 3440.065; // Earth radius in nautical miles
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Calculate initial bearing between two points.
   */
  calculateBearing(lat1, lon1, lat2, lon2) {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const lat1Rad = (lat1 * Math.PI) / 180;
    const lat2Rad = (lat2 * Math.PI) / 180;

    const y = Math.sin(dLon) * Math.cos(lat2Rad);
    const x =
      Math.cos(lat1Rad) * Math.sin(lat2Rad) -
      Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
    const bearing = (Math.atan2(y, x) * 180) / Math.PI;

    return (bearing + 360) % 360;
  }
}
