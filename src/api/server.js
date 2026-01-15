/**
 * Express server for yacht routing API.
 * Serves API endpoints and static PWA files.
 */

import express from 'express';
import { RouteService, createRouteHandlers } from './route-service.js';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load configuration
const configPath = join(__dirname, '../../config/routing-params.json');
const config = JSON.parse(await readFile(configPath, 'utf8'));

// Create Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(join(__dirname, '../../public')));

// Initialize route service
const routeService = new RouteService(config);
await routeService.initialize();

// Create API handlers
const handlers = createRouteHandlers(routeService);

// API Routes
app.post('/api/route/compute', handlers.computeRoute);
app.get('/api/route/:id', handlers.getRoute);
app.get('/api/weather/latest', handlers.getWeather);
app.post('/api/charts/cache', handlers.getCacheTiles);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '0.1.0',
    timestamp: new Date().toISOString()
  });
});

// Serve PWA for all other routes
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, '../../public/index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Yacht Router API running on port ${PORT}`);
  console.log(`Access the app at http://localhost:${PORT}`);
  console.log(`API endpoints:`);
  console.log(`  POST /api/route/compute - Compute a route`);
  console.log(`  GET  /api/route/:id - Get route by ID`);
  console.log(`  GET  /api/weather/latest - Get weather metadata`);
  console.log(`  GET  /api/health - Health check`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});
