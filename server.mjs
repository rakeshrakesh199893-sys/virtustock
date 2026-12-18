import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachMarketRoutes } from './marketApi.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4173;

app.use(attachMarketRoutes());
app.use(express.static(path.join(__dirname, 'dist')));

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`VirtuStock server running at http://localhost:${PORT}`);
});
