/**
 * Polar diagram handling for boat performance calculations.
 * Interpolates boat speed based on wind speed and angle.
 */

export class PolarDiagram {
  constructor(polarData) {
    this.polarData = polarData;
    this.windSpeeds = polarData.windSpeeds; // Array of wind speeds in knots
    this.trueWindAngles = polarData.trueWindAngles; // Array of TWA in degrees
    this.speeds = polarData.speeds; // 2D array: speeds[twaIndex][windSpeedIndex]
  }

  /**
   * Get boat speed for given wind conditions and boat heading.
   * @param {number} windSpeed - Wind speed in knots
   * @param {number} windDirection - Wind direction in degrees (where it's coming from)
   * @param {number} boatHeading - Boat heading in degrees
   * @returns {number} Boat speed in knots
   */
  getSpeed(windSpeed, windDirection, boatHeading) {
    // Calculate true wind angle (TWA)
    const twa = this.calculateTWA(windDirection, boatHeading);

    // Interpolate speed from polar diagram
    return this.interpolateSpeed(windSpeed, twa);
  }

  /**
   * Calculate true wind angle from wind direction and boat heading.
   * @returns {number} TWA in degrees (0-180)
   */
  calculateTWA(windDirection, boatHeading) {
    let twa = Math.abs(windDirection - boatHeading);

    // Normalize to 0-180 (symmetrical on port/starboard)
    if (twa > 180) {
      twa = 360 - twa;
    }

    return twa;
  }

  /**
   * Bilinear interpolation of boat speed from polar table.
   * @param {number} windSpeed - Wind speed in knots
   * @param {number} twa - True wind angle in degrees
   * @returns {number} Interpolated boat speed in knots
   */
  interpolateSpeed(windSpeed, twa) {
    // Clamp wind speed to available range
    const minWind = this.windSpeeds[0];
    const maxWind = this.windSpeeds[this.windSpeeds.length - 1];
    windSpeed = Math.max(minWind, Math.min(maxWind, windSpeed));

    // Clamp TWA to available range
    const minTWA = this.trueWindAngles[0];
    const maxTWA = this.trueWindAngles[this.trueWindAngles.length - 1];
    twa = Math.max(minTWA, Math.min(maxTWA, twa));

    // Find surrounding indices for wind speed
    let wsIndex1 = 0;
    for (let i = 0; i < this.windSpeeds.length - 1; i++) {
      if (windSpeed >= this.windSpeeds[i] && windSpeed <= this.windSpeeds[i + 1]) {
        wsIndex1 = i;
        break;
      }
    }
    const wsIndex2 = Math.min(wsIndex1 + 1, this.windSpeeds.length - 1);

    // Find surrounding indices for TWA
    let twaIndex1 = 0;
    for (let i = 0; i < this.trueWindAngles.length - 1; i++) {
      if (twa >= this.trueWindAngles[i] && twa <= this.trueWindAngles[i + 1]) {
        twaIndex1 = i;
        break;
      }
    }
    const twaIndex2 = Math.min(twaIndex1 + 1, this.trueWindAngles.length - 1);

    // Bilinear interpolation
    const ws1 = this.windSpeeds[wsIndex1];
    const ws2 = this.windSpeeds[wsIndex2];
    const twa1 = this.trueWindAngles[twaIndex1];
    const twa2 = this.trueWindAngles[twaIndex2];

    const speed11 = this.speeds[twaIndex1][wsIndex1];
    const speed12 = this.speeds[twaIndex1][wsIndex2];
    const speed21 = this.speeds[twaIndex2][wsIndex1];
    const speed22 = this.speeds[twaIndex2][wsIndex2];

    // Interpolate in wind speed dimension
    const wsFactor = ws2 === ws1 ? 0 : (windSpeed - ws1) / (ws2 - ws1);
    const speed1 = speed11 + wsFactor * (speed12 - speed11);
    const speed2 = speed21 + wsFactor * (speed22 - speed21);

    // Interpolate in TWA dimension
    const twaFactor = twa2 === twa1 ? 0 : (twa - twa1) / (twa2 - twa1);
    const interpolatedSpeed = speed1 + twaFactor * (speed2 - speed1);

    return Math.max(0, interpolatedSpeed);
  }

  /**
   * Get maximum boat speed from polar diagram.
   * @returns {number} Maximum speed in knots
   */
  getMaxSpeed() {
    let maxSpeed = 0;
    for (const row of this.speeds) {
      for (const speed of row) {
        maxSpeed = Math.max(maxSpeed, speed);
      }
    }
    return maxSpeed;
  }

  /**
   * Load polar diagram from JSON file.
   * @param {string} filePath - Path to polar JSON file
   * @returns {PolarDiagram} Loaded polar diagram
   */
  static async loadFromFile(filePath) {
    const fs = await import('fs/promises');
    const data = JSON.parse(await fs.readFile(filePath, 'utf8'));
    return new PolarDiagram(data);
  }

  /**
   * Create a sample polar diagram for testing.
   * @returns {PolarDiagram} Sample polar diagram
   */
  static createSample() {
    // Simple polar for a typical cruising yacht
    const polarData = {
      name: 'Sample 40ft Cruiser',
      windSpeeds: [6, 8, 10, 12, 14, 16, 20, 25],
      trueWindAngles: [0, 30, 45, 60, 75, 90, 110, 120, 135, 150, 180],
      speeds: [
        [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], // 0° (dead into wind)
        [2.5, 3.2, 3.8, 4.2, 4.5, 4.7, 4.9, 5.0], // 30° (close hauled)
        [3.8, 4.8, 5.6, 6.2, 6.7, 7.0, 7.3, 7.4], // 45°
        [4.5, 5.6, 6.5, 7.2, 7.7, 8.0, 8.2, 8.3], // 60°
        [5.0, 6.2, 7.0, 7.8, 8.3, 8.6, 8.8, 8.9], // 75°
        [5.2, 6.4, 7.3, 8.0, 8.5, 8.8, 9.0, 9.0], // 90° (beam reach)
        [5.3, 6.5, 7.4, 8.1, 8.6, 8.9, 9.0, 9.0], // 110°
        [5.4, 6.6, 7.5, 8.2, 8.7, 8.9, 9.0, 9.0], // 120° (broad reach)
        [5.2, 6.4, 7.3, 8.0, 8.5, 8.7, 8.8, 8.8], // 135°
        [4.8, 5.9, 6.8, 7.5, 8.0, 8.2, 8.4, 8.4], // 150°
        [4.2, 5.2, 6.0, 6.7, 7.2, 7.5, 7.8, 7.9]  // 180° (dead downwind)
      ]
    };

    return new PolarDiagram(polarData);
  }
}
