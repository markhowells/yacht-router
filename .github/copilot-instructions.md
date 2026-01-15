# Sailing Yacht Route Planning System - AI Agent Instructions

## Project Overview
Modified Isochrone algorithm for optimal sailing routes on Raspberry Pi 5 (8GB) using JavaScript/Node.js with PWA frontend. See `yacht-routing-spec.md` for comprehensive design rationale.

## Critical Architecture Patterns

### 1. Memory Management - Typed Arrays over Objects
**Why**: Raspberry Pi 5 with 8GB RAM requires aggressive optimization to avoid GC pauses.

**Pattern**: Flat typed arrays instead of object instances
```javascript
// src/router/isochrone.js - Store 6 fields per point
this.pointPool = new Float64Array(maxPoints * maxIsochrones * 6);
// Access: pointPool[pointIndex * 6 + 0] for lat, [pointIndex * 6 + 1] for lon, etc.
```
**Apply to**: All frequently-allocated data structures in `src/router/` and `src/weather/`. Pre-allocate at startup, reuse across computations.

### 2. Aggressive Pruning Pipeline (Order Matters)
**Why**: Exponential growth of isochrone points without pruning = computation failure.

**Pipeline sequence** (`src/router/pruning.js`):
1. Time-window (cheapest)
2. Distance-based culling
3. VMG threshold (only keep 30-60% of best progress toward destination)
4. Dominance pruning with spatial hash (critical - O(1) lookup using cell-based Map)
5. Sector-based (16-24 angular sectors per point)

**Thresholds are externalized** to `config/routing-params.json` for runtime tuning without recompilation.

### 3. Spatial Indexing with Hash Cells
**Why**: Fast dominance checks against 10^5+ candidate points.

**Pattern** (`src/router/spatial-hash.js`):
- Cell size matches spatial tolerance (0.02-0.05°)
- 3×3 neighborhood search for nearby point detection
- Use Map with string keys: `"${cellLat},${cellLon}"`

### 4. Polar Diagram Interpolation
**Pattern** (`src/router/polars.js`):
- Pre-load yacht polars from JSON files (`data/polars/`) at startup
- Interpolate boat speed given (windSpeed, windAngle)
- Support multiple polar tables for different conditions

### 5. Display: Progressive Rendering via SSE
**Why**: Computation takes 6-12 seconds; users need progressive feedback.

**Pattern** (`src/api/route-service.js` → `src/web/app.js`):
- Server streams isochrones as computed via EventSource (not WebSocket)
- Each message includes `{type: 'isochrone', time, points}`
- Client uses Leaflet + Turf.js to simplify polygons on receipt

### 6. Offline-First PWA Design
**Why**: Sailboats operate without internet connectivity.

**Pattern**:
- Service worker caches chart tiles (OSM + OpenSeaMap) to IndexedDB
- Pre-download tiles for operating area (user selects bounds in `src/web/`)
- Application assets cached with cache-first strategy

## Development Workflow

### Setup
```bash
npm install  # Node.js 20 LTS required
```

### Build & Run
- Watch mode: `npm run dev` (Vite)
- Production: `npm run build`
- Target bundle size: < 500KB

### Testing
- Unit: Polar interpolation accuracy, distance/bearing calculations (known values)
- Integration: Symmetry test (route A→B mirrors B→A in reversed wind)
- Performance: Benchmark 1000nm route, target < 12 seconds computation

### GRIB Weather Data
- Parser: `src/weather/grib-parser.js` (loads NOAA GRIB files)
- Storage: tmpfs mount at `/opt/router/data/gribs` (512MB, RAM-backed)
- Interpolation: Spatial + temporal (bilinear/trilinear) in `src/weather/wind-interpolation.js`

## Key File Responsibilities

| File | Responsibility |
|------|-----------------|
| `src/router/isochrone.js` | Core wavefront propagation (largest file, innermost loop) |
| `src/router/pruning.js` | 6 pruning strategies applied in sequence |
| `src/router/spatial-hash.js` | O(1) dominance lookup by geographic cell |
| `src/weather/grib-parser.js` | Load GRIB binary → typed arrays |
| `src/web/map.js` | Leaflet initialization + layer management |
| `config/routing-params.json` | **All tunable thresholds** (externalize, never hardcode) |

## Common Pitfalls to Avoid

1. **Hardcoding pruning thresholds**: Always externalize to config - see "Configuration vs Hard-Coding" in spec
2. **Object allocation in loops**: Use typed arrays + pre-allocation; benchmark GC pauses on Pi 5
3. **Rendering all isochrones**: Display only every Nth isochrone (every 3 hours vs 1 hour) after simplification
4. **Ignoring wind evolution**: Each isochrone uses different timestep weather - verify GRIB interpolation logic
5. **Assuming synchronous route computation**: UI must handle 6-12 second blocking time gracefully

## External Dependencies & Integrations

- **Leaflet 1.9+**: Mapping (keep bundle < 500KB total)
- **Turf.js**: Polygon simplification (Douglas-Peucker)
- **Node.js 20 LTS**: Target ARM v8.2 (Raspberry Pi 5 native)
- **GRIB format**: NOAA weather (wgrib2 for local testing)

## Configuration Architecture
See `config/routing-params.json` - three optimization profiles:
- **Aggressive**: 4-8s, higher pruning (real-time updates)
- **Balanced**: 6-12s, moderate pruning (pre-departure)
- **Conservative**: 15-25s, minimal pruning (critical passages)

## Performance Targets
- 500nm route: 3 seconds
- 1000nm route: 6-12 seconds
- 2000nm route: 20-30 seconds
- GC pause: < 12ms on Pi 5
- Memory: < 36MB isochrone data + 20MB weather data

---
**Last Updated**: January 2026 | **Phase**: Pre-implementation | See `yacht-routing-spec.md` for full context
