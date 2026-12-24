import './loadEnv.js';
import express from 'express';
import cors from 'cors';
import outfitRoutes from './routes/outfits.js';
import chatRoutes from './routes/chat.js';
import historyRoutes from './routes/history.js';
import savedRoutes from './routes/saved.js';
import userRoutes from './routes/user.js';
import weatherRoutes from './routes/weather.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const allowedHosts = new Set(['127.0.0.1', 'localhost']);
const allowedOrigins = new Set(['http://127.0.0.1:5173', 'http://localhost:5173']);

// Block cross-site browser access (including DNS rebinding) to the unauthenticated local demo.
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (!allowedHosts.has(req.hostname) || req.get('Sec-Fetch-Site') === 'cross-site' ||
      (req.get('Origin') && !allowedOrigins.has(req.get('Origin')))) {
    return res.status(403).json({ error: 'Local demo access only' });
  }
  next();
});
app.use(cors({ origin: [...allowedOrigins] }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/outfits', outfitRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/saved', savedRoutes);
app.use('/api/user', userRoutes);
app.use('/api/weather', weatherRoutes);
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'OUTFYT API', mode: 'local-demo' });
});
app.listen(PORT, '127.0.0.1', () => {
  console.log(`OUTFYT local demo API listening on 127.0.0.1:${PORT}`);
});
