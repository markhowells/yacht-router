/**
 * Leaflet map management for route visualization.
 * Handles chart layers, route display, and user interactions.
 */

/* global L */

export class MapManager {
  constructor(containerId, options = {}) {
    this.containerId = containerId;
    this.options = options;
    this.map = null;
    this.layers = {
      route: null,
      isochrones: [],
      wind: null,
      markers: []
    };
  }

  /**
   * Initialize the Leaflet map.
   */
  initialize() {
    // Create map centered on Atlantic
    this.map = L.map(this.containerId).setView([32.0, -64.0], 6);

    // Add base layer (OpenStreetMap)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.map);

    // Add nautical overlay (OpenSeaMap)
    L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
      attribution: 'OpenSeaMap',
      maxZoom: 18
    }).addTo(this.map);

    // Set up event handlers
    this.setupEventHandlers();

    return this.map;
  }

  /**
   * Set up map event handlers.
   */
  setupEventHandlers() {
    this.map.on('click', (e) => {
      this.onMapClick(e);
    });
  }

  /**
   * Handle map click events.
   */
  onMapClick(e) {
    console.log(`Clicked at: ${e.latlng.lat}, ${e.latlng.lng}`);

    // Emit custom event for application to handle
    const event = new CustomEvent('map-click', {
      detail: { lat: e.latlng.lat, lon: e.latlng.lng }
    });
    document.dispatchEvent(event);
  }

  /**
   * Add a marker to the map.
   * @param {number} lat - Latitude
   * @param {number} lon - Longitude
   * @param {Object} options - Marker options
   * @returns {Object} Leaflet marker
   */
  addMarker(lat, lon, options = {}) {
    const marker = L.marker([lat, lon], options).addTo(this.map);
    this.layers.markers.push(marker);
    return marker;
  }

  /**
   * Add a route to the map.
   * @param {Array} waypoints - Array of {lat, lon} points
   * @param {Object} options - Polyline options
   */
  addRoute(waypoints, options = {}) {
    // Remove existing route
    if (this.layers.route) {
      this.map.removeLayer(this.layers.route);
    }

    // Convert waypoints to Leaflet format
    const latlngs = waypoints.map((wp) => [wp.lat, wp.lon]);

    // Create polyline
    const defaultOptions = {
      color: '#ff0000',
      weight: 3,
      opacity: 0.8
    };

    this.layers.route = L.polyline(latlngs, { ...defaultOptions, ...options }).addTo(
      this.map
    );

    // Fit bounds to route
    this.map.fitBounds(this.layers.route.getBounds(), { padding: [50, 50] });
  }

  /**
   * Add an isochrone to the map.
   * @param {Array} points - Array of {lat, lon} points
   * @param {Object} options - Polygon options
   */
  addIsochrone(points, options = {}) {
    // Convert points to Leaflet format
    const latlngs = points.map((p) => [p.lat, p.lon]);

    // Create polygon
    const defaultOptions = {
      color: '#0000ff',
      weight: 1,
      opacity: 0.5,
      fill: false
    };

    const isochrone = L.polygon(latlngs, { ...defaultOptions, ...options }).addTo(
      this.map
    );

    this.layers.isochrones.push(isochrone);

    return isochrone;
  }

  /**
   * Clear all isochrones from the map.
   */
  clearIsochrones() {
    this.layers.isochrones.forEach((layer) => {
      this.map.removeLayer(layer);
    });
    this.layers.isochrones = [];
  }

  /**
   * Clear all markers from the map.
   */
  clearMarkers() {
    this.layers.markers.forEach((marker) => {
      this.map.removeLayer(marker);
    });
    this.layers.markers = [];
  }

  /**
   * Clear the route from the map.
   */
  clearRoute() {
    if (this.layers.route) {
      this.map.removeLayer(this.layers.route);
      this.layers.route = null;
    }
  }

  /**
   * Clear all layers from the map.
   */
  clearAll() {
    this.clearRoute();
    this.clearIsochrones();
    this.clearMarkers();
  }

  /**
   * Fit map bounds to include all markers and routes.
   */
  fitBounds() {
    const bounds = L.latLngBounds([]);

    // Add marker positions
    this.layers.markers.forEach((marker) => {
      bounds.extend(marker.getLatLng());
    });

    // Add route bounds
    if (this.layers.route) {
      bounds.extend(this.layers.route.getBounds());
    }

    if (bounds.isValid()) {
      this.map.fitBounds(bounds, { padding: [50, 50] });
    }
  }

  /**
   * Get the map instance.
   * @returns {Object} Leaflet map
   */
  getMap() {
    return this.map;
  }

  /**
   * Destroy the map and clean up resources.
   */
  destroy() {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
