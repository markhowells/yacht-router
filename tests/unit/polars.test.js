/**
 * Unit tests for polar diagram functionality.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { PolarDiagram } from '../../src/router/polars.js';

describe('Polar Diagram', () => {
  it('should create a sample polar diagram', () => {
    const polar = PolarDiagram.createSample();
    assert.ok(polar, 'Polar diagram should be created');
    assert.ok(polar.windSpeeds.length > 0, 'Should have wind speeds');
    assert.ok(polar.trueWindAngles.length > 0, 'Should have TWA values');
  });

  it('should interpolate boat speed correctly', () => {
    const polar = PolarDiagram.createSample();
    const speed = polar.getSpeed(10, 0, 90); // 10 knots, wind from north, heading east
    assert.ok(speed > 0, 'Speed should be positive');
    assert.ok(speed < 15, 'Speed should be reasonable');
  });

  it('should return zero speed for dead into wind', () => {
    const polar = PolarDiagram.createSample();
    const speed = polar.getSpeed(10, 0, 0); // Heading directly into wind
    assert.ok(speed < 1, 'Speed should be very low when heading into wind');
  });
});
