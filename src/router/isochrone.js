/**
 * Core isochrone propagation engine for yacht route planning.
 * Implements the Modified Isochrone algorithm for optimal route computation.
 */

export class IsochroneEngine {
  constructor(config, polarDiagram, spatialHash) {
    this.config = config;
    this.polarDiagram = polarDiagram;
    this.spatialHash = spatialHash;

    // Pre-allocated typed arrays for memory efficiency
    const maxPoints = config.maxPointsPerIsochrone || 10000;
    const maxIsochrones = config.maxIsochrones || 100;

    // Flat array: [lat0, lon0, time0, heading0, parent0, cost0, lat1, ...]
    this.pointPool = new Float64Array(maxPoints * maxIsochrones * 6);
    this.pointCount = 0;
  }

  /**
   * Compute optimal route from start to end position.
   * @param {Object} start - {lat, lon, time}
   * @param {Object} end - {lat, lon}
   * @param {Object} windField - Wind data provider
   * @param {Function} progressCallback - Called with isochrone updates
   * @returns {Object} Route result with waypoints and metadata
   */
  computeRoute(start, end, windField, progressCallback) {
    // Initialize first isochrone at start position
    const isochrones = [];
    isochrones.push([this.createPoint(start.lat, start.lon, start.time, 0, -1, 0)]);

    const timeStepHours = this.config.propagation.timeStepHours;
    const maxDurationHours = this.config.propagation.maxDurationHours;

    let currentTime = start.time;
    let isochroneIndex = 0;

    // Propagate wavefront forward in time
    while (currentTime < start.time + maxDurationHours * 3600000) {
      const currentIsochrone = isochrones[isochroneIndex];
      const nextIsochrone = [];

      // For each point on current isochrone
      for (const point of currentIsochrone) {
        const candidates = this.propagatePoint(point, windField, currentTime, end);
        nextIsochrone.push(...candidates);
      }

      // Apply pruning strategies
      const prunedIsochrone = this.pruneIsochrone(nextIsochrone, end);

      if (prunedIsochrone.length === 0) {
        break; // No valid points remain
      }

      isochrones.push(prunedIsochrone);

      // Report progress
      if (progressCallback) {
        progressCallback({
          type: 'isochrone',
          time: currentTime,
          points: this.formatIsochroneForDisplay(prunedIsochrone),
          index: isochroneIndex
        });
      }

      // Check if destination reached
      const destinationReached = this.checkDestinationReached(prunedIsochrone, end);
      if (destinationReached) {
        return this.backtrackRoute(isochrones, destinationReached, start, end);
      }

      currentTime += timeStepHours * 3600000;
      isochroneIndex++;
    }

    return { success: false, reason: 'max_duration_exceeded' };
  }

  /**
   * Propagate a single point forward in time.
   * Tests multiple headings and returns candidate positions.
   */
  propagatePoint(point, windField, time, destination) {
    const candidates = [];
    const headingIncrement = this.config.propagation.headingIncrementDegrees;

    // Test multiple headings (0-360 degrees)
    for (let heading = 0; heading < 360; heading += headingIncrement) {
      const wind = windField.getWind(point.lat, point.lon, time);
      const boatSpeed = this.polarDiagram.getSpeed(wind.speed, wind.direction, heading);

      if (boatSpeed > 0) {
        const newPosition = this.calculateNewPosition(
          point.lat,
          point.lon,
          heading,
          boatSpeed,
          this.config.propagation.timeStepHours
        );

        // Create candidate point
        candidates.push(this.createPoint(
          newPosition.lat,
          newPosition.lon,
          time + this.config.propagation.timeStepHours * 3600000,
          heading,
          point.index,
          point.cost + this.calculateCost(point, newPosition, destination)
        ));
      }
    }

    return candidates;
  }

  /**
   * Apply pruning strategies to reduce isochrone size.
   */
  pruneIsochrone(isochrone, destination) {
    // TODO: Implement full pruning pipeline
    // 1. Time-window pruning
    // 2. Distance-based culling
    // 3. VMG threshold pruning
    // 4. Dominance pruning with spatial hashing
    // 5. Sector-based pruning

    return isochrone; // Placeholder
  }

  /**
   * Create a point in the point pool.
   */
  createPoint(lat, lon, time, heading, parent, cost) {
    const index = this.pointCount++;
    return { lat, lon, time, heading, parent, cost, index };
  }

  /**
   * Calculate new position given heading, speed, and time.
   */
  calculateNewPosition(lat, lon, heading, speed, hours) {
    // TODO: Implement proper great circle navigation
    // Placeholder: simple dead reckoning
    const distanceNm = speed * hours;
    const distanceDeg = distanceNm / 60; // Rough approximation

    const headingRad = (heading * Math.PI) / 180;
    const newLat = lat + distanceDeg * Math.cos(headingRad);
    const newLon = lon + distanceDeg * Math.sin(headingRad) / Math.cos((lat * Math.PI) / 180);

    return { lat: newLat, lon: newLon };
  }

  /**
   * Calculate cost for reaching a position (used for optimization).
   */
  calculateCost(fromPoint, toPoint, destination) {
    // Simple time-based cost for now
    return 1.0;
  }

  /**
   * Check if any point in isochrone has reached destination.
   */
  checkDestinationReached(isochrone, destination) {
    const arrivalThresholdNm = 5; // Consider arrived within 5nm
    const arrivalThresholdDeg = arrivalThresholdNm / 60;

    for (const point of isochrone) {
      const distance = Math.sqrt(
        Math.pow(point.lat - destination.lat, 2) +
        Math.pow(point.lon - destination.lon, 2)
      );

      if (distance < arrivalThresholdDeg) {
        return point;
      }
    }

    return null;
  }

  /**
   * Backtrack from destination to origin to construct final route.
   */
  backtrackRoute(isochrones, finalPoint, start, end) {
    const waypoints = [];
    let currentPoint = finalPoint;

    // Walk backwards through parent references
    while (currentPoint && currentPoint.parent >= 0) {
      waypoints.unshift({
        lat: currentPoint.lat,
        lon: currentPoint.lon,
        time: currentPoint.time,
        heading: currentPoint.heading
      });

      // Find parent in previous isochrone
      // TODO: Implement proper parent tracking
      currentPoint = null; // Placeholder
    }

    return {
      success: true,
      waypoints,
      distance: 0, // TODO: Calculate
      duration: finalPoint.time - start.time,
      averageSpeed: 0 // TODO: Calculate
    };
  }

  /**
   * Format isochrone points for display (polygon simplification).
   */
  formatIsochroneForDisplay(isochrone) {
    // TODO: Apply Douglas-Peucker simplification
    // For now, return subset of points
    return isochrone.slice(0, Math.min(500, isochrone.length)).map(p => ({
      lat: p.lat,
      lon: p.lon
    }));
  }
}
