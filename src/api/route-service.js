/**
 * Route computation service with HTTP API endpoints.
 * Handles route requests and streams isochrone updates via SSE.
 */

import { IsochroneEngine } from '../router/isochrone.js';
import { PruningEngine } from '../router/pruning.js';
import { PolarDiagram } from '../router/polars.js';
import { SpatialHash } from '../router/spatial-hash.js';
import { GribParser, WindField } from '../weather/grib-parser.js';

export class RouteService {
  constructor(config) {
    this.config = config;
    this.polarDiagram = null;
    this.windField = null;
    this.gribParser = new GribParser();
  }

  /**
   * Initialize the service (load polars, weather data, etc.).
   */
  async initialize() {
    // Load polar diagram
    this.polarDiagram = PolarDiagram.createSample();
    console.log('Polar diagram loaded');

    // TODO: Load actual GRIB file
    const gribData = await this.gribParser.parseFile('mock.grib');
    this.windField = new WindField(gribData);
    console.log('Wind field loaded');
  }

  /**
   * Compute a route and stream updates via callback.
   * @param {Object} params - Route parameters
   * @param {Function} progressCallback - Called with isochrone updates
   * @returns {Promise<Object>} Route result
   */
  async computeRoute(params, progressCallback) {
    const { start, end, departureTime, options } = params;

    // Create routing engine
    const spatialHash = new SpatialHash(this.config.pruning.spatialToleranceDegrees);
    const pruningEngine = new PruningEngine(this.config);
    const engine = new IsochroneEngine(this.config, this.polarDiagram, spatialHash);

    // Compute route
    const startPoint = {
      lat: start.lat,
      lon: start.lon,
      time: departureTime || Date.now()
    };

    const endPoint = {
      lat: end.lat,
      lon: end.lon
    };

    const result = await engine.computeRoute(
      startPoint,
      endPoint,
      this.windField,
      progressCallback
    );

    return result;
  }

  /**
   * Get metadata about current weather data.
   * @returns {Object} Weather metadata
   */
  getWeatherMetadata() {
    return this.gribParser.getMetadata();
  }

  /**
   * Store a computed route.
   * @param {string} id - Route ID
   * @param {Object} route - Route data
   */
  saveRoute(id, route) {
    // TODO: Implement route storage (filesystem or database)
    console.log(`Saving route ${id}`);
  }

  /**
   * Retrieve a stored route.
   * @param {string} id - Route ID
   * @returns {Object} Route data
   */
  getRoute(id) {
    // TODO: Implement route retrieval
    console.log(`Retrieving route ${id}`);
    return null;
  }
}

/**
 * Create Express route handlers for the API.
 * @param {RouteService} routeService - Route service instance
 * @returns {Object} Express router
 */
export function createRouteHandlers(routeService) {
  const handlers = {
    /**
     * POST /api/route/compute
     * Compute a route and stream isochrone updates.
     */
    computeRoute: (req, res) => {
      // Set up SSE
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const params = req.body;

      // Progress callback sends SSE updates
      const progressCallback = (update) => {
        res.write(`data: ${JSON.stringify(update)}\n\n`);
      };

      // Compute route
      routeService
        .computeRoute(params, progressCallback)
        .then((result) => {
          // Send final result
          res.write(`data: ${JSON.stringify({ type: 'complete', result })}\n\n`);
          res.end();
        })
        .catch((error) => {
          res.write(
            `data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`
          );
          res.end();
        });
    },

    /**
     * GET /api/route/:id
     * Retrieve a previously computed route.
     */
    getRoute: (req, res) => {
      const routeId = req.params.id;
      const route = routeService.getRoute(routeId);

      if (route) {
        res.json(route);
      } else {
        res.status(404).json({ error: 'Route not found' });
      }
    },

    /**
     * GET /api/weather/latest
     * Get current weather data metadata.
     */
    getWeather: (req, res) => {
      const metadata = routeService.getWeatherMetadata();
      res.json(metadata);
    },

    /**
     * POST /api/charts/cache
     * Get list of chart tiles to cache.
     */
    getCacheTiles: (req, res) => {
      const { bounds, zoomLevels } = req.body;

      // Generate tile URLs for the requested area
      const tiles = generateTileUrls(bounds, zoomLevels);

      res.json({ tiles });
    }
  };

  return handlers;
}

/**
 * Generate tile URLs for a bounding box and zoom levels.
 * @param {Object} bounds - {north, south, east, west}
 * @param {Array} zoomLevels - Array of zoom levels
 * @returns {Array} Tile URLs
 */
function generateTileUrls(bounds, zoomLevels) {
  const tiles = [];

  // TODO: Implement proper tile URL generation
  // This is a placeholder

  return tiles;
}
