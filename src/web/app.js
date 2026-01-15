/**
 * Main application controller.
 * Coordinates UI interactions, map, and route computation.
 */

import { MapManager } from './map.js';
import { RouteDisplay } from './route-display.js';

class YachtRouterApp {
  constructor() {
    this.mapManager = null;
    this.routeDisplay = null;
    this.waypoints = {
      start: null,
      end: null
    };
    this.mode = 'select-start'; // 'select-start' | 'select-end' | 'ready'
  }

  /**
   * Initialize the application.
   */
  async initialize() {
    console.log('Initializing Yacht Router...');

    // Initialize map
    this.mapManager = new MapManager('map');
    this.mapManager.initialize();

    // Initialize route display
    this.routeDisplay = new RouteDisplay(this.mapManager);

    // Set up UI event handlers
    this.setupUIHandlers();

    // Update UI state
    this.updateUI();

    console.log('Yacht Router initialized');
  }

  /**
   * Set up UI event handlers.
   */
  setupUIHandlers() {
    // Map click handler
    document.addEventListener('map-click', (e) => {
      this.handleMapClick(e.detail);
    });

    // Compute button
    const computeBtn = document.getElementById('compute-route');
    if (computeBtn) {
      computeBtn.addEventListener('click', () => {
        this.computeRoute();
      });
    }

    // Clear button
    const clearBtn = document.getElementById('clear-route');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.clearRoute();
      });
    }

    // Set start button
    const setStartBtn = document.getElementById('set-start');
    if (setStartBtn) {
      setStartBtn.addEventListener('click', () => {
        this.mode = 'select-start';
        this.updateUI();
      });
    }

    // Set end button
    const setEndBtn = document.getElementById('set-end');
    if (setEndBtn) {
      setEndBtn.addEventListener('click', () => {
        this.mode = 'select-end';
        this.updateUI();
      });
    }
  }

  /**
   * Handle map click for waypoint selection.
   * @param {Object} point - {lat, lon}
   */
  handleMapClick(point) {
    if (this.mode === 'select-start') {
      this.setStart(point);
      this.mode = 'select-end';
    } else if (this.mode === 'select-end') {
      this.setEnd(point);
      this.mode = 'ready';
    }

    this.updateUI();
  }

  /**
   * Set start waypoint.
   * @param {Object} point - {lat, lon}
   */
  setStart(point) {
    this.waypoints.start = point;

    // Update map
    this.mapManager.clearMarkers();
    this.mapManager.addMarker(point.lat, point.lon, {
      title: 'Start',
      icon: this.mapManager.createIcon ? this.mapManager.createIcon('green') : null
    });

    // Add end marker if it exists
    if (this.waypoints.end) {
      this.mapManager.addMarker(this.waypoints.end.lat, this.waypoints.end.lon, {
        title: 'End',
        icon: this.mapManager.createIcon ? this.mapManager.createIcon('red') : null
      });
    }
  }

  /**
   * Set end waypoint.
   * @param {Object} point - {lat, lon}
   */
  setEnd(point) {
    this.waypoints.end = point;

    // Update map
    if (this.waypoints.start) {
      this.mapManager.clearMarkers();
      this.mapManager.addMarker(this.waypoints.start.lat, this.waypoints.start.lon, {
        title: 'Start',
        icon: this.mapManager.createIcon ? this.mapManager.createIcon('green') : null
      });
    }

    this.mapManager.addMarker(point.lat, point.lon, {
      title: 'End',
      icon: this.mapManager.createIcon ? this.mapManager.createIcon('red') : null
    });
  }

  /**
   * Compute route between start and end waypoints.
   */
  async computeRoute() {
    if (!this.waypoints.start || !this.waypoints.end) {
      alert('Please select start and end waypoints');
      return;
    }

    // Prepare route parameters
    const params = {
      start: this.waypoints.start,
      end: this.waypoints.end,
      departureTime: Date.now(),
      options: {}
    };

    // Show progress
    const progressDiv = document.getElementById('progress');
    if (progressDiv) {
      progressDiv.style.display = 'block';
      progressDiv.innerHTML = 'Starting route computation...';
    }

    // Compute and display route
    try {
      await this.routeDisplay.computeAndDisplay(params);
    } catch (error) {
      console.error('Route computation failed:', error);
      alert(`Route computation failed: ${error.message}`);
    } finally {
      if (progressDiv) {
        progressDiv.style.display = 'none';
      }
    }
  }

  /**
   * Clear route and reset waypoints.
   */
  clearRoute() {
    this.waypoints.start = null;
    this.waypoints.end = null;
    this.mode = 'select-start';

    this.mapManager.clearAll();
    this.updateUI();

    // Clear statistics
    const statsDiv = document.getElementById('route-stats');
    if (statsDiv) {
      statsDiv.innerHTML = '';
    }
  }

  /**
   * Update UI based on current state.
   */
  updateUI() {
    // Update status text
    const statusDiv = document.getElementById('status');
    if (statusDiv) {
      let statusText = '';
      if (this.mode === 'select-start') {
        statusText = 'Click on map to set start point';
      } else if (this.mode === 'select-end') {
        statusText = 'Click on map to set end point';
      } else if (this.mode === 'ready') {
        statusText = 'Ready to compute route';
      }
      statusDiv.innerHTML = statusText;
    }

    // Update waypoint display
    const startDiv = document.getElementById('start-point');
    if (startDiv) {
      if (this.waypoints.start) {
        startDiv.innerHTML = `Start: ${this.waypoints.start.lat.toFixed(4)}, ${this.waypoints.start.lon.toFixed(4)}`;
      } else {
        startDiv.innerHTML = 'Start: Not set';
      }
    }

    const endDiv = document.getElementById('end-point');
    if (endDiv) {
      if (this.waypoints.end) {
        endDiv.innerHTML = `End: ${this.waypoints.end.lat.toFixed(4)}, ${this.waypoints.end.lon.toFixed(4)}`;
      } else {
        endDiv.innerHTML = 'End: Not set';
      }
    }

    // Enable/disable compute button
    const computeBtn = document.getElementById('compute-route');
    if (computeBtn) {
      computeBtn.disabled = !(this.waypoints.start && this.waypoints.end);
    }
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    const app = new YachtRouterApp();
    app.initialize();
  });
} else {
  const app = new YachtRouterApp();
  app.initialize();
}

export { YachtRouterApp };
