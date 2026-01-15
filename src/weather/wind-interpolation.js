/**
 * Spatial and temporal interpolation for wind data.
 * Provides smooth wind values between grid points and time steps.
 */

/**
 * Bilinear interpolation for spatial wind data.
 * @param {number} lat - Target latitude
 * @param {number} lon - Target longitude
 * @param {Array} gridData - Wind data grid
 * @param {number} resolution - Grid resolution in degrees
 * @returns {Object} Interpolated wind {u, v}
 */
export function spatialInterpolation(lat, lon, gridData, resolution) {
  // Find surrounding grid points
  const lat1 = Math.floor(lat / resolution) * resolution;
  const lat2 = lat1 + resolution;
  const lon1 = Math.floor(lon / resolution) * resolution;
  const lon2 = lon1 + resolution;

  // Find wind values at four corners
  const wind11 = findGridPoint(gridData, lat1, lon1);
  const wind12 = findGridPoint(gridData, lat1, lon2);
  const wind21 = findGridPoint(gridData, lat2, lon1);
  const wind22 = findGridPoint(gridData, lat2, lon2);

  // Interpolation weights
  const wLat = (lat - lat1) / resolution;
  const wLon = (lon - lon1) / resolution;

  // Bilinear interpolation
  const u =
    (1 - wLat) * (1 - wLon) * wind11.u +
    (1 - wLat) * wLon * wind12.u +
    wLat * (1 - wLon) * wind21.u +
    wLat * wLon * wind22.u;

  const v =
    (1 - wLat) * (1 - wLon) * wind11.v +
    (1 - wLat) * wLon * wind12.v +
    wLat * (1 - wLon) * wind21.v +
    wLat * wLon * wind22.v;

  return { u, v };
}

/**
 * Temporal interpolation between two time steps.
 * @param {number} time - Target time
 * @param {Object} wind1 - Wind at earlier time
 * @param {Object} wind2 - Wind at later time
 * @param {number} time1 - Earlier time
 * @param {number} time2 - Later time
 * @returns {Object} Interpolated wind {u, v}
 */
export function temporalInterpolation(time, wind1, wind2, time1, time2) {
  const weight = (time - time1) / (time2 - time1);

  return {
    u: wind1.u + weight * (wind2.u - wind1.u),
    v: wind1.v + weight * (wind2.v - wind1.v)
  };
}

/**
 * Combined spatial and temporal interpolation.
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @param {number} time - Time
 * @param {Array} timeStep1 - Earlier time step grid
 * @param {Array} timeStep2 - Later time step grid
 * @param {number} time1 - Earlier time
 * @param {number} time2 - Later time
 * @param {number} resolution - Grid resolution
 * @returns {Object} Interpolated wind {u, v, speed, direction}
 */
export function spatioTemporalInterpolation(
  lat,
  lon,
  time,
  timeStep1,
  timeStep2,
  time1,
  time2,
  resolution
) {
  // Spatial interpolation at both time steps
  const wind1 = spatialInterpolation(lat, lon, timeStep1, resolution);
  const wind2 = spatialInterpolation(lat, lon, timeStep2, resolution);

  // Temporal interpolation
  const wind = temporalInterpolation(time, wind1, wind2, time1, time2);

  // Convert to speed and direction
  const speed = Math.sqrt(wind.u * wind.u + wind.v * wind.v);
  const direction = (Math.atan2(wind.u, wind.v) * 180) / Math.PI;

  return {
    u: wind.u,
    v: wind.v,
    speed,
    direction: (direction + 360) % 360
  };
}

/**
 * Find a specific grid point in the wind data.
 * @param {Array} gridData - Wind data grid
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @returns {Object} Wind data {u, v}
 */
function findGridPoint(gridData, lat, lon) {
  // TODO: Implement efficient grid lookup (spatial hash or index)
  // For now, linear search
  for (const point of gridData) {
    if (Math.abs(point.lat - lat) < 0.01 && Math.abs(point.lon - lon) < 0.01) {
      return point;
    }
  }

  // Return zero wind if not found
  return { u: 0, v: 0 };
}

/**
 * Convert u,v components to speed and direction.
 * @param {number} u - East-west component
 * @param {number} v - North-south component
 * @returns {Object} {speed, direction}
 */
export function componentsToSpeedDirection(u, v) {
  const speed = Math.sqrt(u * u + v * v);
  const direction = (Math.atan2(u, v) * 180) / Math.PI;

  return {
    speed,
    direction: (direction + 360) % 360
  };
}

/**
 * Convert speed and direction to u,v components.
 * @param {number} speed - Wind speed
 * @param {number} direction - Wind direction (where it's coming from)
 * @returns {Object} {u, v}
 */
export function speedDirectionToComponents(speed, direction) {
  const dirRad = (direction * Math.PI) / 180;

  return {
    u: speed * Math.sin(dirRad),
    v: speed * Math.cos(dirRad)
  };
}
