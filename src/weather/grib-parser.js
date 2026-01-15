/**
 * GRIB file parsing and wind field management.
 * Handles loading and indexing of weather forecast data.
 */

export class GribParser {
  constructor() {
    this.windData = null;
    this.metadata = null;
  }

  /**
   * Parse a GRIB file and load wind data into memory.
   * @param {string} filePath - Path to GRIB file
   * @returns {Promise<Object>} Parsed wind field data
   */
  async parseFile(filePath) {
    // TODO: Implement actual GRIB parsing
    // For now, return mock data structure
    console.log(`Loading GRIB file: ${filePath}`);

    // Mock wind field for development
    this.metadata = {
      source: 'mock',
      generatedAt: new Date(),
      forecastStart: new Date(),
      forecastEnd: new Date(Date.now() + 72 * 3600000),
      resolution: 0.5, // degrees
      coverage: {
        minLat: 20,
        maxLat: 45,
        minLon: -85,
        maxLon: -60
      }
    };

    this.windData = this.generateMockWindField();

    return {
      metadata: this.metadata,
      windData: this.windData
    };
  }

  /**
   * Generate mock wind field for testing.
   * @returns {Array} Mock wind data
   */
  generateMockWindField() {
    // Simple mock: constant wind from NE at 15 knots
    const windField = [];
    const timeSteps = 72; // 72 hours
    const latSteps = 50;
    const lonSteps = 50;

    for (let t = 0; t < timeSteps; t++) {
      const timeData = [];
      for (let lat = 0; lat < latSteps; lat++) {
        for (let lon = 0; lon < lonSteps; lon++) {
          timeData.push({
            lat: 20 + lat * 0.5,
            lon: -85 + lon * 0.5,
            u: -10, // West component (10 knots from east)
            v: -10, // South component (10 knots from north)
            time: t * 3600000 // Time in milliseconds
          });
        }
      }
      windField.push(timeData);
    }

    return windField;
  }

  /**
   * Get metadata about the loaded GRIB file.
   * @returns {Object} Metadata
   */
  getMetadata() {
    return this.metadata;
  }
}

/**
 * Wind field interpolation and access.
 */
export class WindField {
  constructor(gribData) {
    this.windData = gribData.windData;
    this.metadata = gribData.metadata;
  }

  /**
   * Get wind at a specific location and time using interpolation.
   * @param {number} lat - Latitude in degrees
   * @param {number} lon - Longitude in degrees
   * @param {number} time - Time in milliseconds since epoch
   * @returns {Object} {speed, direction} in knots and degrees
   */
  getWind(lat, lon, time) {
    // TODO: Implement proper spatial and temporal interpolation
    // For now, return constant wind

    // Mock: Simple NE wind at 15 knots
    const u = -10; // 10 knots from east
    const v = -10; // 10 knots from north

    const speed = Math.sqrt(u * u + v * v);
    const direction = (Math.atan2(u, v) * 180) / Math.PI;

    return {
      speed,
      direction: (direction + 360) % 360,
      u,
      v
    };
  }

  /**
   * Get wind components (u, v) at a location.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @param {number} time - Time
   * @returns {Object} {u, v} wind components
   */
  getWindComponents(lat, lon, time) {
    const wind = this.getWind(lat, lon, time);
    return { u: wind.u, v: wind.v };
  }

  /**
   * Check if a position is within the wind field coverage.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @returns {boolean} True if within coverage
   */
  isInCoverage(lat, lon) {
    const coverage = this.metadata.coverage;
    return (
      lat >= coverage.minLat &&
      lat <= coverage.maxLat &&
      lon >= coverage.minLon &&
      lon <= coverage.maxLon
    );
  }

  /**
   * Get forecast duration in hours.
   * @returns {number} Duration in hours
   */
  getForecastDuration() {
    return (
      (this.metadata.forecastEnd - this.metadata.forecastStart) / 3600000
    );
  }
}
