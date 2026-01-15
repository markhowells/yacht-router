# Sailing Yacht Route Planning System - Design Specification

## Project Overview

Development of a sailing yacht route planning system using Modified Isochrone algorithm for optimal route computation. The system will run on embedded hardware (Raspberry Pi 5) and provide browser-based visualization for desktop, tablet, and mobile devices.

### Target User
Retired software engineer with strong technical background but not a mathematician. Familiar with multiple programming languages and comfortable with technical jargon.

### Primary Use Case
Pre-departure route planning and real-time route recomputation during passages, with emphasis on efficient resource usage on constrained hardware.

## Core Algorithm: Modified Isochrone Routing

### Algorithm Selection Rationale

**Chosen: Modified Isochrone Algorithm**

The isochrone approach computes optimal routes by propagating wavefronts of reachable positions at fixed time intervals. Instead of searching paths directly, it calculates "where can I be in 1 hour, 2 hours, 3 hours..." from the starting position.

**Key advantages for sailing:**
- Naturally handles time-varying wind fields
- Accounts for velocity made good (VMG) toward destination
- Supports polar-dependent boat performance
- Provides visual representation of reachable areas

### Modifications for Sailing Applications

Standard isochrone assumes uniform vehicle performance. Sailing requires specific modifications:

1. **Polar-dependent speed**: Boat speed depends heavily on wind angle and wind speed, requiring integration of polar diagrams
2. **Tacking/jibing penalties**: Course changes crossing the wind incur time costs
3. **Wind field evolution**: Weather forecasts provide time-varying wind data; each isochrone uses different conditions
4. **VMG optimization**: Sometimes sailing away from destination is faster overall

### Algorithm Flow

1. Load wind forecast data into memory (GRIB format)
2. Initialize first isochrone at start position
3. For each time step:
   - For each point on current isochrone
   - Test multiple headings (5-15 degree increments)
   - Calculate boat speed using polars + current wind
   - Apply current drift if available
   - Propagate to next time position
   - Filter for feasibility (land avoidance, VMG)
4. Prune redundant points (Pareto frontier)
5. Backtrack from destination region to origin

### Computational Challenge: Exponential Growth

Each isochrone can exponentially grow in point count without aggressive pruning. This is the primary performance and memory bottleneck requiring sophisticated pruning strategies.

## Hardware Platform

### Decision: Raspberry Pi 5 (8GB RAM)

**Rationale:**
- Low power consumption suitable for boat electrical systems
- Sufficient computational performance for route planning
- 8GB RAM adequate for weather data and isochrone storage
- PCIe/M.2 support eliminates SD card wear concerns
- Well-supported platform with mature ecosystem

### Performance Characteristics

**CPU:**
- Cortex-A76 @ 2.4GHz (ARM v8.2)
- 2.0-2.5x single-threaded performance vs Raspberry Pi 4
- Four cores available for parallelization

**Memory:**
- LPDDR4X-4267, ~17 GB/s bandwidth
- 8GB sufficient for typical route computation
- Memory budget: ~36MB for isochrone data, 15-30MB for weather data, remainder for OS and application

**Storage:**
- M.2 NVMe recommended over SD card
- Eliminates wear concerns
- 5-10x faster I/O for GRIB loading
- tmpfs mount for ephemeral data

### Alternatives Considered and Rejected

**Desktop/laptop:** Excessive power consumption, not suitable for embedded marine environment

**Raspberry Pi 4:** Viable but 2.5x slower; would push JavaScript performance into marginal territory (15-30 seconds vs 6-12 seconds)

**Higher-end SBC (Rock 5, Odroid):** Cost/complexity not justified by performance gains

## Programming Language

### Decision: JavaScript (Node.js 20 LTS)

**Performance Analysis:**

Expected route computation time (Florida to Bermuda, 1000nm, 72-hour forecast):
- **JavaScript (optimized): 6-12 seconds on Pi 5**
- C++: 0.8-1.6 seconds on Pi 5
- JavaScript (naive): 12-24 seconds on Pi 5

**Rationale for JavaScript:**

1. **Performance sufficient for requirements:** 6-12 second computation time acceptable for pre-departure planning and periodic recomputation during passage
2. **Development velocity:** Rapid prototyping, easier debugging, faster iteration
3. **Ecosystem alignment:** Natural integration with browser-based UI, JSON handling trivial
4. **Single codebase:** Backend routing logic and frontend visualization share geospatial libraries
5. **Acceptable trade-offs:** 2-10x slower than C++ but development time significantly faster

**Trade-offs Accepted:**

- Higher memory usage (3-6x vs C++)
- Garbage collection pauses (6-12ms on Pi 5)
- Single-threaded execution (unless using workers)
- Less predictable performance than compiled languages

**Optimization Strategy:**

Use typed arrays (Float64Array, Uint32Array) instead of object instances:
- Reduces memory footprint by 60-70%
- Minimizes GC pressure
- Improves cache locality
- Maintains readable code structure

### Alternatives Considered

**C++:**
- Pros: 4-6x faster, lower memory usage, more predictable
- Cons: Slower development, more complex debugging, longer iteration cycles
- Verdict: Overkill for stated performance requirements; reserve for future optimization if needed

**Rust:**
- Similar profile to C++ with memory safety benefits
- Learning curve for team
- Smaller marine software ecosystem
- Verdict: Not justified given JavaScript suffices

**Python:**
- Would struggle with nested loop performance
- Requires numpy/numba for acceptable speed
- Verdict: Rejected due to performance concerns

**Hybrid (JavaScript UI + C++ core):**
- Best performance with good development experience
- Adds complexity (N-API, cross-compilation)
- Verdict: Deferred; start pure JavaScript, revisit if performance insufficient

## Pruning Strategies

Critical for managing exponential growth of candidate positions. Without aggressive pruning, routes would require hours to compute or exceed available memory.

### 1. Dominance Pruning (Critical Priority)

**Concept:** If two points reach the same location, keep only the one that arrived earlier.

**Implementation:**
- Spatial hash with 0.01-0.05 degree tolerance (~0.5-3nm)
- O(1) lookup for nearby points
- Replace or discard based on arrival time

**Impact:** Reduces each isochrone from 10^5+ potential points to 10^3-10^4 points

**Rationale:** Two boats at same position have identical future options; earlier arrival strictly dominates.

### 2. Sector-Based Pruning

**Concept:** Divide space around each point into angular sectors (16-24 sectors of 15-22.5° each). Keep only best point per sector based on VMG or arrival time.

**Impact:** 5-10x reduction after dominance pruning

**Rationale:** 50 points heading roughly the same direction are redundant; keep only the best performers.

### 3. VMG Threshold Pruning

**Concept:** Eliminate points making poor progress toward destination.

**Implementation:**
```
vmg = velocity.dot(direction_to_destination) / distance_to_destination
discard if vmg < threshold * max_possible_vmg
```

**Threshold values:**
- Conservative: 0.3 (30% of theoretical best)
- Aggressive: 0.5-0.6
- Dynamic: More permissive early in route, stricter approaching destination

**Impact:** 20-40% reduction

**Rationale:** Sailing perpendicular to destination may be optimal; sailing backward almost never is.

### 4. Distance-Based Culling

**Concept:** Eliminate points too far from rhumb line to destination.

**Implementation:**
```
max_lateral_distance = base_distance + growth_factor * elapsed_time
discard if cross_track_distance > max_lateral_distance
```

**Parameters:**
- Base: 50-100nm
- Growth: 10-20nm per hour

**Impact:** 10-30% reduction

**Rationale:** Optimal routes deviate from straight line but not arbitrarily far.

### 5. Adaptive Resolution Pruning

**Concept:** Use coarser spatial resolution far from destination, finer resolution near destination.

**Implementation:**
- Distance > 200nm: 0.1° tolerance (~6nm)
- Distance 50-200nm: 0.05° tolerance (~3nm)
- Distance < 50nm: 0.02° tolerance (~1.2nm)

**Impact:** Significant early isochrone reduction while maintaining destination accuracy

### 6. Time-Window Pruning

**Concept:** Discard points that cannot possibly reach destination within acceptable timeframe.

**Implementation:**
```
min_remaining_time = distance_to_destination / max_boat_speed
discard if elapsed_time + min_remaining_time > max_duration
```

**Impact:** Eliminates hopeless branches early

### Pruning Pipeline Order

Apply in sequence for efficiency:

1. Time-window pruning (cheapest check)
2. Distance-based culling (simple geometry)
3. VMG threshold pruning (vector math)
4. Dominance pruning with spatial hashing (critical, more expensive)
5. Sector-based pruning (redundancy elimination)
6. Pareto frontier (optional, most expensive)

### Configuration vs Hard-Coding

All pruning thresholds externalized to configuration file (JSON) for runtime tuning without recompilation. Enables experimentation and user preference adjustments.

## Memory Management

### Pre-Allocation Strategy

**Problem:** JavaScript GC pauses from repeated allocation/deallocation of point objects.

**Solution:** Pre-allocate typed arrays, reuse across computations.

```javascript
// Flat array: [lat0, lon0, time0, heading0, parent0, cost0, lat1, ...]
this.pointPool = new Float64Array(
  maxPoints * maxIsochrones * 6  // 6 fields per point
);
```

**Benefits:**
- 90%+ reduction in GC pressure
- Predictable memory footprint
- Better cache locality
- Access pattern: `pointPool[pointIndex * 6 + fieldOffset]`

### Spatial Indexing

Hash-based spatial index using Map with cell-based keys:
- Cell size matches spatial tolerance (0.02-0.05°)
- 3x3 neighborhood search for dominance checking
- O(1) average lookup time

### Memory Budget

Typical 1000nm route, 72-hour forecast:
- Isochrone points: ~36MB (optimized with typed arrays)
- Wind field data: ~20MB (GRIB parsed into memory)
- Spatial hash overhead: ~10MB
- Application code: ~50MB
- **Total: ~116MB, well within 8GB limit**

### Storage Strategy

**tmpfs for transient data:**
```bash
tmpfs /opt/router/data/gribs tmpfs size=512M 0 0
```

GRIB downloads stored in RAM, eliminating SD/NVMe writes.

**NVMe for persistent data:**
- Configuration files
- Polar diagrams
- Route history logs
- Cached chart tiles

Wear is non-issue with NVMe; avoid if using SD card.

## Display Architecture

### Decision: Progressive Web App (PWA)

**Rationale:**

1. **Single codebase:** Desktop, tablet, mobile from one implementation
2. **No app store friction:** Direct deployment, no approval process
3. **Offline capability:** Service workers enable operation without connectivity
4. **Installation:** Add to homescreen on mobile devices
5. **Network simplicity:** Access via local boat WiFi (e.g., http://192.168.1.100:3000)

**Primary target device:** Tablet (10-12" iPad or Android tablet typical on boats)

**Secondary:** Desktop browser, mobile phone

### Mapping Technology

**Chosen: Leaflet 1.9+**

**Rationale:**
- Lightweight (~40KB vs 500KB+ for Mapbox GL)
- Excellent mobile touch support
- Tile layer flexibility for nautical charts
- Active plugin ecosystem
- Well-documented, mature

**Rejected alternatives:**
- **Mapbox GL:** Requires API key, heavier, features not needed
- **OpenLayers:** More complex API, larger bundle, unnecessary features

### Chart Data Sources

**Base layer:** OpenStreetMap tiles
- Free, reliable, good coverage
- Tile server: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`

**Nautical overlay:** OpenSeaMap
- Buoys, lights, depth contours, navigation marks
- Tile server: `https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png`
- Overlays on OSM base

**Alternative (future):** NOAA ENC charts
- Higher quality for US waters
- Requires S-57 format conversion to tiles
- More complex setup

### Display Layer Stack

Bottom to top:
1. Base chart (OSM)
2. Nautical overlay (OpenSeaMap)
3. Wind field visualization (barbs or animated)
4. Isochrone contours (evolving during computation)
5. Candidate routes (multiple alternatives)
6. Selected final route (highlighted)
7. Current vessel position (if GPS integrated)

### Real-Time Route Evolution

**Architecture:**

**Server-Sent Events (SSE)** for streaming isochrones as they compute:

**Why SSE over WebSockets:**
- One-way server→client communication pattern
- Simpler than WebSockets
- Automatic reconnection
- Works through most proxies/firewalls

**Server-side:**
```javascript
app.get('/api/route/compute', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  
  routeEngine.computeRoute(start, end, weather, (update) => {
    res.write(`data: ${JSON.stringify(update)}\n\n`);
  });
});
```

**Client-side:**
```javascript
const eventSource = new EventSource('/api/route/compute');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'isochrone') {
    map.addIsochroneLayer(data.time, data.points);
  }
};
```

### Performance Optimization

**Problem:** 72 isochrones × 10,000 points = 720k points overwhelms renderer.

**Solution:**
- Simplify isochrone polygons using Douglas-Peucker algorithm
- Target 100-500 points per isochrone for display
- Render every Nth isochrone (every 3 hours vs every hour)
- Use `turf.simplify()` server-side before sending to client

### Offline Capability

**Service worker caching strategy:**

**Chart tiles:** Cache-first with background update
- Pre-download tiles for operating area
- Store in IndexedDB or Cache API
- Typical area (1000nm²) at zoom 6-12: ~500MB-2GB
- User selects region, background download with progress

**Application assets:** Cache static files
- HTML, CSS, JavaScript bundles
- Leaflet library
- Icons, fonts

**Route data:** IndexedDB for computed routes
- Last N computed routes
- Historical weather data
- User waypoints

### Wind Visualization

**Option 1: Wind barbs** (traditional nautical)
- Information-dense, clear direction/speed
- Plugin: `leaflet-windbarb`
- Sample at grid points (every 50-100nm)

**Option 2: Animated particle flow** (modern)
- Library: `leaflet-velocity`
- Visually appealing, intuitive
- More CPU intensive

**Recommendation:** Start with barbs for clarity, add animation if performance allows.

### Technology Stack

**Frontend libraries:**
```
- Leaflet 1.9+ (mapping)
- Turf.js (geospatial utilities, polygon simplification)
- Leaflet plugins:
  - leaflet-windbarb (wind display)
  - leaflet-draw (optional: manual route editing)
  - leaflet-geosearch (location search)
```

**Build tooling:**
```
- Vite (fast builds, tree shaking)
- Target: < 500KB total bundle
```

**PWA infrastructure:**
```
- Workbox (service worker generation)
- IndexedDB (offline data storage)
- Cache-first strategy for static assets
```

### API Design

**RESTful endpoints:**

```
POST /api/route/compute
  Body: { start, end, departureTime, maxDuration, options }
  Returns: SSE stream

GET /api/route/:id
  Returns: Previously computed route

GET /api/weather/latest
  Returns: Current GRIB metadata

POST /api/charts/cache
  Body: { bounds, zoomLevels }
  Returns: Tile URLs to cache
```

### Mobile Considerations

**Touch interactions:**
- Long-press to set waypoints
- Pinch zoom (Leaflet default)
- Two-finger pan (Leaflet default)
- Tap route segment for details

**Battery optimization:**
- "Low power mode" reduces animation to 2-3fps
- Throttle updates when battery < 20%
- Pause non-essential rendering in background

**Screen adaptation:**
- CSS media queries for responsive layout
- Full-screen map mode on small screens
- Collapsible controls on phone

## Project Structure

```
project/
├── src/
│   ├── router/
│   │   ├── isochrone.js          # Core propagation engine
│   │   ├── pruning.js            # Pruning strategies
│   │   ├── polars.js             # Polar diagram handling
│   │   └── spatial-hash.js       # Spatial indexing
│   ├── weather/
│   │   ├── grib-parser.js        # GRIB file loading
│   │   └── wind-interpolation.js # Spatial/temporal interpolation
│   ├── geometry/
│   │   └── geo-utils.js          # Distance, bearing calculations
│   ├── api/
│   │   └── route-service.js      # HTTP API endpoints
│   └── web/
│       ├── map.js                # Leaflet map management
│       ├── route-display.js      # Route rendering
│       └── app.js                # Main application
├── data/
│   ├── polars/                   # Yacht polar diagrams (JSON)
│   ├── gribs/                    # Weather data (tmpfs mount)
│   └── charts/                   # Cached chart tiles
├── config/
│   └── routing-params.json       # Pruning thresholds, parameters
├── public/
│   ├── index.html
│   ├── manifest.json             # PWA manifest
│   └── sw.js                     # Service worker
└── tests/
    ├── unit/
    └── integration/
```

## Development Roadmap

### Phase 1: Core Algorithm (Static Wind)
- Implement basic isochrone propagation
- Polar diagram interpolation
- Dominance and sector pruning
- Static wind field (single snapshot)
- **Validation:** Hand-calculated routes, symmetry tests

### Phase 2: Time-Varying Wind
- GRIB parsing and loading
- Temporal wind interpolation
- Full algorithm with evolving weather
- **Validation:** Known routes, real-world weather data

### Phase 3: Optimization
- Memory profiling
- Performance tuning (target < 10 seconds)
- Pruning parameter optimization
- **Validation:** Benchmark suite of standard routes

### Phase 4: Display Layer
- Leaflet map with chart tiles
- Static route display
- Wind visualization
- **Validation:** User interface testing on tablet

### Phase 5: Real-Time Integration
- SSE streaming
- Isochrone animation
- Progress indicators
- **Validation:** End-to-end route computation and display

### Phase 6: PWA Features
- Service worker implementation
- Offline chart caching
- Route history storage
- **Validation:** Offline operation testing

### Phase 7: Polish and Deployment
- Mobile optimization
- Error handling and recovery
- Documentation
- **Validation:** Field testing on boat

## Testing Strategy

### Unit Tests
- Polar interpolation accuracy
- Distance/bearing calculations (known values)
- Pruning logic correctness
- Wind interpolation

### Integration Tests
- Known routes with static wind (compare to hand calculations)
- Symmetry test: route A→B mirrors B→A in reversed wind
- Convergence: finer resolution improves route marginally
- Memory leak detection (repeated computations)

### Performance Tests
- Benchmark routes: 500nm, 1000nm, 2000nm
- Target times: 3s, 6-12s, 20-30s respectively
- GC pause measurement under sustained load
- Memory profiling for unexpected growth

### Field Validation
- Compare computed routes to actual sailed routes
- Expert review by experienced sailors
- Side-by-side with commercial routing software

## Configuration Management

### Routing Parameters (routing-params.json)

```json
{
  "pruning": {
    "spatialToleranceDegrees": 0.02,
    "vmgThreshold": 0.4,
    "maxLateralDeviationNm": 100,
    "lateralGrowthNmPerHour": 15,
    "sectorCount": 16
  },
  "propagation": {
    "timeStepHours": 1,
    "headingIncrementDegrees": 10,
    "maxDurationHours": 120
  },
  "optimization": {
    "mode": "balanced"  // "aggressive" | "balanced" | "conservative"
  }
}
```

### Optimization Profiles

**Aggressive:**
- Faster computation (4-8 seconds)
- Higher pruning thresholds
- Coarser resolution
- Risk missing optimal route
- Use: Real-time updates during passage

**Balanced:**
- Target computation time (6-12 seconds)
- Moderate pruning
- Standard resolution
- Good balance speed/accuracy
- Use: Pre-departure planning

**Conservative:**
- Slower computation (15-25 seconds)
- Minimal pruning
- Fine resolution
- Maximum accuracy
- Use: Critical passages, weather routing competitions

## Key Design Decisions Summary

| Decision | Choice | Rationale | Alternatives Considered |
|----------|--------|-----------|------------------------|
| Algorithm | Modified Isochrone | Handles time-varying wind, provides visual wavefronts, well-suited for sailing | A* (doesn't handle wind evolution well), Dijkstra (poor for continuous space) |
| Hardware | Raspberry Pi 5 (8GB) | Low power, adequate performance, embedded suitable | Pi 4 (too slow for JS), desktop (power hungry), higher-end SBC (unnecessary) |
| Language | JavaScript/Node.js | 6-12s sufficient, fast development, UI integration | C++ (overkill), Python (too slow), Rust (unnecessary complexity) |
| Display | PWA with Leaflet | Offline capability, single codebase, lightweight | Native apps (complexity), Mapbox (heavyweight), desktop-only (limiting) |
| Storage | NVMe via M.2 HAT | Eliminates wear, fast I/O, tmpfs for transient data | SD card (wear issues), USB SSD (acceptable alternative) |

## Critical Success Factors

1. **Pruning effectiveness:** Must reduce point count by 100-1000x to remain computationally feasible
2. **Memory management:** Typed arrays and pre-allocation essential to avoid GC thrashing
3. **Polygon simplification:** Display optimization critical for smooth UI with 72 isochrones
4. **Offline capability:** Must work without internet connectivity on boat
5. **Performance validation:** Must achieve < 12 second computation for typical routes

## Known Limitations and Future Enhancements

### Current Scope Limitations
- No current/tidal data integration (wind only)
- Single-objective optimization (time, not comfort or fuel)
- No obstacle avoidance beyond basic land detection
- Single yacht polar (no performance degradation modeling)

### Future Enhancement Candidates
- Multi-objective optimization (time vs comfort vs safety)
- Current data integration (high complexity, significant benefit)
- Obstacle database (shipping lanes, restricted areas)
- Weather routing with uncertainty (ensemble forecasts)
- Multi-boat fleet optimization
- Integration with onboard navigation systems

## References and Resources

### Libraries and Tools
- **Leaflet:** https://leafletjs.com/
- **Turf.js:** https://turfjs.org/
- **Node.js:** https://nodejs.org/
- **GRIB tools:** wgrib2, node-grib2

### Marine Data Sources
- **OpenSeaMap:** https://www.openseamap.org/
- **OpenStreetMap:** https://www.openstreetmap.org/
- **NOAA GRIB:** https://nomads.ncep.noaa.gov/
- **NOAA ENC Charts:** https://nauticalcharts.noaa.gov/

### Algorithms and Theory
- Isochrone method for yacht routing
- Douglas-Peucker polygon simplification
- Haversine formula for great circle distances
- Polar diagram interpolation techniques

---

**Document Status:** Initial design specification  
**Last Updated:** January 2026  
**Target Audience:** Software engineers, AI development assistants  
**Project Phase:** Pre-implementation design