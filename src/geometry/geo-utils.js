/**
 * Geographic utility functions for navigation calculations.
 * Distance, bearing, and position calculations using spherical geometry.
 */

const EARTH_RADIUS_NM = 3440.065; // Earth radius in nautical miles
const EARTH_RADIUS_KM = 6371.0; // Earth radius in kilometers

/**
 * Calculate great circle distance between two points using Haversine formula.
 * @param {number} lat1 - Start latitude in degrees
 * @param {number} lon1 - Start longitude in degrees
 * @param {number} lat2 - End latitude in degrees
 * @param {number} lon2 - End longitude in degrees
 * @returns {number} Distance in nautical miles
 */
export function calculateDistance(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_NM * c;
}

/**
 * Calculate initial bearing (forward azimuth) from point 1 to point 2.
 * @param {number} lat1 - Start latitude in degrees
 * @param {number} lon1 - Start longitude in degrees
 * @param {number} lat2 - End latitude in degrees
 * @param {number} lon2 - End longitude in degrees
 * @returns {number} Bearing in degrees (0-360)
 */
export function calculateBearing(lat1, lon1, lat2, lon2) {
  const dLon = toRadians(lon2 - lon1);
  const lat1Rad = toRadians(lat1);
  const lat2Rad = toRadians(lat2);

  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);

  const bearing = Math.atan2(y, x);

  return (toDegrees(bearing) + 360) % 360;
}

/**
 * Calculate destination point given start point, bearing, and distance.
 * @param {number} lat - Start latitude in degrees
 * @param {number} lon - Start longitude in degrees
 * @param {number} bearing - Bearing in degrees
 * @param {number} distance - Distance in nautical miles
 * @returns {Object} Destination point {lat, lon}
 */
export function calculateDestination(lat, lon, bearing, distance) {
  const angularDistance = distance / EARTH_RADIUS_NM;
  const bearingRad = toRadians(bearing);
  const latRad = toRadians(lat);
  const lonRad = toRadians(lon);

  const lat2Rad = Math.asin(
    Math.sin(latRad) * Math.cos(angularDistance) +
      Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearingRad)
  );

  const lon2Rad =
    lonRad +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(angularDistance) * Math.cos(latRad),
      Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(lat2Rad)
    );

  return {
    lat: toDegrees(lat2Rad),
    lon: toDegrees(lon2Rad)
  };
}

/**
 * Calculate cross-track distance (perpendicular distance from a point to a great circle path).
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {number} lat1 - Path start latitude
 * @param {number} lon1 - Path start longitude
 * @param {number} lat2 - Path end latitude
 * @param {number} lon2 - Path end longitude
 * @returns {number} Cross-track distance in nautical miles (positive = right of path)
 */
export function crossTrackDistance(lat, lon, lat1, lon1, lat2, lon2) {
  const d13 = calculateDistance(lat1, lon1, lat, lon) / EARTH_RADIUS_NM;
  const bearing13 = toRadians(calculateBearing(lat1, lon1, lat, lon));
  const bearing12 = toRadians(calculateBearing(lat1, lon1, lat2, lon2));

  const dxt = Math.asin(Math.sin(d13) * Math.sin(bearing13 - bearing12));

  return dxt * EARTH_RADIUS_NM;
}

/**
 * Calculate along-track distance (distance along a great circle path to closest point).
 * @param {number} lat - Point latitude
 * @param {number} lon - Point longitude
 * @param {number} lat1 - Path start latitude
 * @param {number} lon1 - Path start longitude
 * @param {number} lat2 - Path end latitude
 * @param {number} lon2 - Path end longitude
 * @returns {number} Along-track distance in nautical miles
 */
export function alongTrackDistance(lat, lon, lat1, lon1, lat2, lon2) {
  const d13 = calculateDistance(lat1, lon1, lat, lon) / EARTH_RADIUS_NM;
  const dxt = crossTrackDistance(lat, lon, lat1, lon1, lat2, lon2) / EARTH_RADIUS_NM;

  const dat = Math.acos(Math.cos(d13) / Math.cos(dxt));

  return dat * EARTH_RADIUS_NM;
}

/**
 * Calculate rhumb line (constant bearing) distance between two points.
 * @param {number} lat1 - Start latitude
 * @param {number} lon1 - Start longitude
 * @param {number} lat2 - End latitude
 * @param {number} lon2 - End longitude
 * @returns {number} Distance in nautical miles
 */
export function rhumbDistance(lat1, lon1, lat2, lon2) {
  const lat1Rad = toRadians(lat1);
  const lat2Rad = toRadians(lat2);
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(Math.abs(lon2 - lon1));

  const dPhi = Math.log(
    Math.tan(lat2Rad / 2 + Math.PI / 4) / Math.tan(lat1Rad / 2 + Math.PI / 4)
  );
  const q = Math.abs(dPhi) > 1e-12 ? dLat / dPhi : Math.cos(lat1Rad);

  // Handle dateline crossing
  if (dLon > Math.PI) {
    dLon = 2 * Math.PI - dLon;
  }

  const distance = Math.sqrt(dLat * dLat + q * q * dLon * dLon);

  return distance * EARTH_RADIUS_NM;
}

/**
 * Calculate rhumb line bearing between two points.
 * @param {number} lat1 - Start latitude
 * @param {number} lon1 - Start longitude
 * @param {number} lat2 - End latitude
 * @param {number} lon2 - End longitude
 * @returns {number} Bearing in degrees
 */
export function rhumbBearing(lat1, lon1, lat2, lon2) {
  const lat1Rad = toRadians(lat1);
  const lat2Rad = toRadians(lat2);
  const dLon = toRadians(lon2 - lon1);

  const dPhi = Math.log(
    Math.tan(lat2Rad / 2 + Math.PI / 4) / Math.tan(lat1Rad / 2 + Math.PI / 4)
  );

  const bearing = Math.atan2(dLon, dPhi);

  return (toDegrees(bearing) + 360) % 360;
}

/**
 * Calculate velocity made good (VMG) toward destination.
 * @param {number} boatSpeed - Boat speed in knots
 * @param {number} boatHeading - Boat heading in degrees
 * @param {number} destBearing - Bearing to destination in degrees
 * @returns {number} VMG in knots
 */
export function calculateVMG(boatSpeed, boatHeading, destBearing) {
  const angleDiff = toRadians(destBearing - boatHeading);
  return boatSpeed * Math.cos(angleDiff);
}

/**
 * Convert degrees to radians.
 * @param {number} degrees - Angle in degrees
 * @returns {number} Angle in radians
 */
export function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Convert radians to degrees.
 * @param {number} radians - Angle in radians
 * @returns {number} Angle in degrees
 */
export function toDegrees(radians) {
  return (radians * 180) / Math.PI;
}

/**
 * Normalize angle to 0-360 range.
 * @param {number} angle - Angle in degrees
 * @returns {number} Normalized angle
 */
export function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

/**
 * Calculate the difference between two angles (shortest path).
 * @param {number} angle1 - First angle in degrees
 * @param {number} angle2 - Second angle in degrees
 * @returns {number} Angle difference in degrees (-180 to 180)
 */
export function angleDifference(angle1, angle2) {
  let diff = angle2 - angle1;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}
