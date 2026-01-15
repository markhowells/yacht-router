/**
 * Integration tests for route computation.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { IsochroneEngine } from '../../src/router/isochrone.js';
import { PolarDiagram } from '../../src/router/polars.js';
import { SpatialHash } from '../../src/router/spatial-hash.js';
import { GribParser, WindField } from '../../src/weather/grib-parser.js';

describe('Route Computation', () => {
  it('should compute a basic route', async () => {
    // Set up test configuration
    const config = {
      pruning: {
        spatialToleranceDegrees: 0.02,
        vmgThreshold: 0.4,
        maxLateralDeviationNm: 100,
        lateralGrowthNmPerHour: 15,
        sectorCount: 16
      },
      propagation: {
        timeStepHours: 1,
        headingIncrementDegrees: 10,
        maxDurationHours: 120
      },
      maxPointsPerIsochrone: 10000,
      maxIsochrones: 100
    };

    // Create components
    const polar = PolarDiagram.createSample();
    const spatialHash = new SpatialHash();
    const gribParser = new GribParser();
    const gribData = await gribParser.parseFile('mock.grib');
    const windField = new WindField(gribData);

    // Create engine
    const engine = new IsochroneEngine(config, polar, spatialHash);

    // Define route
    const start = { lat: 25.0, lon: -80.0, time: Date.now() };
    const end = { lat: 26.0, lon: -79.0 };

    // Compute route
    const result = engine.computeRoute(start, end, windField, null);

    // Basic assertions
    assert.ok(result, 'Should return a result');
  });
});
