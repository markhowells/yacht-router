/**
 * Unit tests for geographic utility functions.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { calculateDistance, calculateBearing, calculateDestination } from '../../src/geometry/geo-utils.js';

describe('Geo Utils', () => {
  it('should calculate distance between two points', () => {
    // Miami to Bermuda (approximate)
    const distance = calculateDistance(25.7617, -80.1918, 32.3078, -64.7505);

    // Should be approximately 1030 nautical miles
    assert.ok(distance > 1020 && distance < 1040, `Distance ${distance} not in expected range`);
  });

  it('should calculate bearing from point A to point B', () => {
    // North bearing
    const bearing = calculateBearing(0, 0, 1, 0);
    assert.ok(Math.abs(bearing - 0) < 1, 'North bearing should be ~0°');
  });

  it('should calculate destination point', () => {
    // Start at equator, go 60nm north
    const dest = calculateDestination(0, 0, 0, 60);
    assert.ok(Math.abs(dest.lat - 1.0) < 0.01, 'Latitude should be ~1°');
    assert.ok(Math.abs(dest.lon - 0) < 0.01, 'Longitude should be ~0°');
  });
});
