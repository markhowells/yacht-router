# Yacht Router

Sailing yacht route planning system using the Modified Isochrone algorithm for optimal route computation.

## Overview

This application computes optimal sailing routes based on weather forecasts, boat performance characteristics (polar diagrams), and voyage parameters. It runs on embedded hardware (Raspberry Pi 5) and provides a browser-based Progressive Web App (PWA) interface for visualization.

### Key Features

- **Modified Isochrone Algorithm**: Time-based wavefront propagation for optimal route finding
- **Weather Integration**: GRIB file parsing for wind field data
- **Polar Diagram Support**: Boat-specific performance modeling
- **Real-time Visualization**: Streaming isochrone updates via Server-Sent Events
- **Offline Capability**: PWA with service worker for offline chart caching
- **Responsive Design**: Desktop, tablet, and mobile support

## Quick Start

### Prerequisites

- Node.js 20+ (LTS)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/yacht-router.git
cd yacht-router

# Install dependencies
npm install

# Start the server
npm start
```

The application will be available at `http://localhost:3000`

### Development Mode

```bash
# Run with auto-reload
npm run dev
```

## Project Structure

```
yacht-router/
├── src/
│   ├── router/              # Core routing engine
│   │   ├── isochrone.js     # Isochrone propagation
│   │   ├── pruning.js       # Pruning strategies
│   │   ├── polars.js        # Polar diagram handling
│   │   └── spatial-hash.js  # Spatial indexing
│   ├── weather/             # Weather data handling
│   │   ├── grib-parser.js   # GRIB file parsing
│   │   └── wind-interpolation.js
│   ├── geometry/            # Geographic utilities
│   │   └── geo-utils.js     # Distance, bearing calculations
│   ├── api/                 # HTTP API
│   │   ├── server.js        # Express server
│   │   └── route-service.js # Route computation service
│   └── web/                 # Frontend
│       ├── app.js           # Main application
│       ├── map.js           # Leaflet map manager
│       └── route-display.js # Route visualization
├── config/
│   └── routing-params.json  # Configuration
├── data/
│   ├── polars/              # Polar diagrams
│   ├── gribs/               # Weather data
│   └── charts/              # Cached chart tiles
├── public/                  # Static assets
│   ├── index.html
│   ├── manifest.json        # PWA manifest
│   └── sw.js                # Service worker
└── tests/
    ├── unit/
    └── integration/
```

## Usage

### Setting Up a Route

1. **Open the Application**: Navigate to `http://localhost:3000`
2. **Set Start Point**: Click on the map or use "Set Start Point" button
3. **Set End Point**: Click on the map or use "Set End Point" button
4. **Compute Route**: Click "Compute Route" to start calculation

### Viewing Results

- **Isochrones**: Blue contours showing reachable positions at each time step
- **Route**: Red line showing optimal path
- **Statistics**: Distance, duration, and average speed displayed in sidebar

## Configuration

Edit `config/routing-params.json` to adjust routing parameters:

```json
{
  "pruning": {
    "spatialToleranceDegrees": 0.02,  // Spatial resolution
    "vmgThreshold": 0.4,               // VMG pruning threshold
    "sectorCount": 16                  // Number of angular sectors
  },
  "propagation": {
    "timeStepHours": 1,                // Time step size
    "headingIncrementDegrees": 10,     // Heading test resolution
    "maxDurationHours": 120            // Maximum route duration
  }
}
```

### Optimization Profiles

Three pre-configured profiles are available:

- **Aggressive**: Faster computation (4-8s), lower accuracy
- **Balanced**: Standard performance (6-12s), good accuracy
- **Conservative**: Slower computation (15-25s), maximum accuracy

## API Endpoints

### Compute Route

```http
POST /api/route/compute
Content-Type: application/json

{
  "start": { "lat": 25.0, "lon": -80.0 },
  "end": { "lat": 32.0, "lon": -64.0 },
  "departureTime": 1234567890000,
  "options": {}
}
```

Returns Server-Sent Events stream with isochrone updates.

### Get Weather Metadata

```http
GET /api/weather/latest
```

Returns current wind field metadata.

### Health Check

```http
GET /api/health
```

Returns server status.

## Development

### Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm test:unit

# Run integration tests only
npm test:integration
```

### Building for Production

```bash
# Build frontend assets
npm run build:web

# Start production server
NODE_ENV=production npm start
```

## Deployment on Raspberry Pi 5

### Hardware Requirements

- Raspberry Pi 5 (8GB RAM recommended)
- M.2 NVMe SSD via HAT (or microSD card)
- Power supply
- Network connection (WiFi or Ethernet)

### Installation Steps

1. **Install Node.js 20 LTS**:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

2. **Clone and Install**:
   ```bash
   git clone https://github.com/yourusername/yacht-router.git /opt/yacht-router
   cd /opt/yacht-router
   npm install --production
   ```

3. **Set Up tmpfs for GRIB Data**:
   ```bash
   sudo mkdir -p /opt/yacht-router/data/gribs
   echo "tmpfs /opt/yacht-router/data/gribs tmpfs size=512M 0 0" | sudo tee -a /etc/fstab
   sudo mount -a
   ```

4. **Create systemd Service**:
   ```bash
   sudo nano /etc/systemd/system/yacht-router.service
   ```

   Add:
   ```ini
   [Unit]
   Description=Yacht Router Service
   After=network.target

   [Service]
   Type=simple
   User=pi
   WorkingDirectory=/opt/yacht-router
   ExecStart=/usr/bin/node src/api/server.js
   Restart=on-failure
   Environment=NODE_ENV=production

   [Install]
   WantedBy=multi-user.target
   ```

5. **Enable and Start Service**:
   ```bash
   sudo systemctl enable yacht-router
   sudo systemctl start yacht-router
   ```

6. **Access**: Navigate to `http://raspberrypi.local:3000` from any device on the network.

## Technology Stack

- **Backend**: Node.js 20, Express
- **Frontend**: Vanilla JavaScript (ES6+), Leaflet.js
- **Charts**: OpenStreetMap, OpenSeaMap
- **PWA**: Service Workers, Web App Manifest
- **Build**: Vite (for production builds)

## Algorithm Details

### Modified Isochrone Method

The routing algorithm works by:

1. Starting at the departure point at time T0
2. For each time step (1 hour):
   - Test multiple headings (every 10°)
   - Calculate boat speed using polar diagram and wind data
   - Propagate to new positions
   - Apply pruning strategies to manage growth
3. Continue until destination reached or max duration exceeded
4. Backtrack from destination to origin for final route

### Pruning Strategies

Critical for performance, applied in sequence:

1. **Time-window pruning**: Eliminate unreachable points
2. **Distance-based culling**: Remove points too far from rhumb line
3. **VMG threshold pruning**: Keep only points making progress
4. **Dominance pruning**: Keep earliest arrival at each location
5. **Sector-based pruning**: Best point per angular sector

## Performance

Expected computation times on Raspberry Pi 5:

- 500nm route: ~3 seconds
- 1000nm route: ~6-12 seconds
- 2000nm route: ~20-30 seconds

Memory usage: ~100-150MB for typical routes

## Contributing

Contributions welcome! Please read CONTRIBUTING.md for guidelines.

## License

MIT License - see LICENSE file for details

## Acknowledgments

- Based on isochrone routing research
- Chart data from OpenStreetMap and OpenSeaMap
- Weather data from NOAA GRIB forecasts

## Support

For issues and questions:
- GitHub Issues: https://github.com/yourusername/yacht-router/issues
- Documentation: See `yacht-routing-spec.md` for detailed design information

## Roadmap

### Phase 1: Core Algorithm (Current)
- [x] Basic isochrone propagation
- [x] Polar diagram interpolation
- [x] Pruning strategies
- [ ] Complete GRIB parsing
- [ ] Validation testing

### Phase 2: Optimization
- [ ] Memory profiling
- [ ] Performance tuning
- [ ] Benchmark suite

### Phase 3: Advanced Features
- [ ] Current/tidal data integration
- [ ] Multi-objective optimization
- [ ] Weather uncertainty handling
- [ ] Obstacle avoidance

## Authors

See CONTRIBUTORS.md

---

**Status**: Pre-alpha development
**Version**: 0.1.0
**Last Updated**: January 2026
