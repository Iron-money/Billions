import Fastify from 'fastify';
import cors from '@fastify/cors';
import { escrowRoutes } from './routes/escrows.js';

const fastify = Fastify({ logger: true });

// ── Register plugins ──────────────────────────────────────────────────────────
await fastify.register(cors, {
  origin: true, // Refine to specific origins in production
});

// ── Register routes ───────────────────────────────────────────────────────────
fastify.register(escrowRoutes, { prefix: '/api/v1' });

// ── Health check ──────────────────────────────────────────────────────────────
fastify.get('/health', async () => ({
  status: 'ok',
  service: 'Billions Escrow API',
  version: '0.1.0',
  timestamp: new Date().toISOString(),
}));

// ── Root info ─────────────────────────────────────────────────────────────────
fastify.get('/', async () => ({
  name: 'Billions — Decentralized Escrow Service API',
  github: 'https://github.com/iron-money/Billions',
  docs: '/health',
  endpoints: {
    listEscrows: 'GET /api/v1/escrows',
    createEscrow: 'POST /api/v1/escrows',
    getEscrow: 'GET /api/v1/escrows/:id',
    updateStatus: 'PATCH /api/v1/escrows/:id/status',
    byParty: 'GET /api/v1/escrows/party/:publicKey',
    decodeXdr: 'POST /api/v1/escrows/decode-xdr',
  },
}));

// ── Start server ──────────────────────────────────────────────────────────────
const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3001;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`\n🚀  Billions Escrow API running on http://localhost:${port}`);
    console.log(`📡  GitHub: https://github.com/iron-money/Billions\n`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
