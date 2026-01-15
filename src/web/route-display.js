/**
 * Route display and animation controller.
 * Handles streaming isochrone updates and route visualization.
 */

export class RouteDisplay {
  constructor(mapManager) {
    this.mapManager = mapManager;
    this.eventSource = null;
    this.isochrones = [];
  }

  /**
   * Start route computation and display streaming updates.
   * @param {Object} params - Route parameters
   */
  async computeAndDisplay(params) {
    // Clear existing display
    this.mapManager.clearAll();
    this.isochrones = [];

    // Set up Server-Sent Events connection
    const queryParams = new URLSearchParams({
      start: JSON.stringify(params.start),
      end: JSON.stringify(params.end),
      departureTime: params.departureTime || Date.now()
    });

    try {
      // Use POST with fetch for SSE
      const response = await fetch('/api/route/compute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(params)
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Process complete messages
        const lines = buffer.split('\n\n');
        buffer = lines.pop(); // Keep incomplete message in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.substring(6));
            this.handleUpdate(data);
          }
        }
      }
    } catch (error) {
      console.error('Route computation error:', error);
      this.displayError(error.message);
    }
  }

  /**
   * Handle streaming updates from the server.
   * @param {Object} update - Update data
   */
  handleUpdate(update) {
    switch (update.type) {
      case 'isochrone':
        this.displayIsochrone(update);
        break;

      case 'complete':
        this.displayFinalRoute(update.result);
        break;

      case 'error':
        this.displayError(update.error);
        break;

      default:
        console.warn('Unknown update type:', update.type);
    }
  }

  /**
   * Display an isochrone on the map.
   * @param {Object} update - Isochrone update
   */
  displayIsochrone(update) {
    const { time, points, index } = update;

    // Color gradient based on time
    const hue = (index * 10) % 360;
    const color = `hsl(${hue}, 70%, 50%)`;

    // Add isochrone to map
    const isochrone = this.mapManager.addIsochrone(points, {
      color,
      weight: 1,
      opacity: 0.6
    });

    this.isochrones.push({
      time,
      index,
      layer: isochrone
    });

    // Update progress indicator
    this.updateProgress(index);
  }

  /**
   * Display the final computed route.
   * @param {Object} result - Route result
   */
  displayFinalRoute(result) {
    if (result.success) {
      // Add route to map
      this.mapManager.addRoute(result.waypoints, {
        color: '#ff0000',
        weight: 4,
        opacity: 0.9
      });

      // Add start and end markers
      const start = result.waypoints[0];
      const end = result.waypoints[result.waypoints.length - 1];

      this.mapManager.addMarker(start.lat, start.lon, {
        title: 'Start',
        icon: this.createIcon('green')
      });

      this.mapManager.addMarker(end.lat, end.lon, {
        title: 'End',
        icon: this.createIcon('red')
      });

      // Display route statistics
      this.displayStatistics(result);

      // Fit map to show entire route
      this.mapManager.fitBounds();
    } else {
      this.displayError(result.reason || 'Route computation failed');
    }
  }

  /**
   * Display route statistics.
   * @param {Object} result - Route result
   */
  displayStatistics(result) {
    const statsDiv = document.getElementById('route-stats');
    if (!statsDiv) return;

    const durationHours = result.duration / 3600000;
    const averageSpeed = result.averageSpeed || 0;

    statsDiv.innerHTML = `
      <h3>Route Statistics</h3>
      <p><strong>Distance:</strong> ${result.distance.toFixed(1)} nm</p>
      <p><strong>Duration:</strong> ${durationHours.toFixed(1)} hours</p>
      <p><strong>Average Speed:</strong> ${averageSpeed.toFixed(1)} knots</p>
      <p><strong>Waypoints:</strong> ${result.waypoints.length}</p>
    `;
  }

  /**
   * Update progress indicator.
   * @param {number} index - Current isochrone index
   */
  updateProgress(index) {
    const progressDiv = document.getElementById('progress');
    if (!progressDiv) return;

    progressDiv.innerHTML = `Computing route... Isochrone ${index + 1}`;
  }

  /**
   * Display an error message.
   * @param {string} message - Error message
   */
  displayError(message) {
    const errorDiv = document.getElementById('error');
    if (!errorDiv) return;

    errorDiv.innerHTML = `<div class="error">Error: ${message}</div>`;
    errorDiv.style.display = 'block';

    // Hide after 5 seconds
    setTimeout(() => {
      errorDiv.style.display = 'none';
    }, 5000);
  }

  /**
   * Create a custom marker icon.
   * @param {string} color - Icon color
   * @returns {Object} Leaflet icon
   */
  createIcon(color) {
    /* global L */
    return L.icon({
      iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
      shadowUrl:
        'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });
  }

  /**
   * Cancel ongoing route computation.
   */
  cancel() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}
