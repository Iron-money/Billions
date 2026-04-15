import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { XdrHandler } from '../lib/xdrHandler.js';
import { EscrowStore } from '../lib/escrowStore.js';
import type { CreateEscrowBody, EscrowStatus } from '../types/escrow.js';

export async function escrowRoutes(fastify: FastifyInstance): Promise<void> {
  const store = new EscrowStore();

  // ── POST /escrows ─────────────────────────────────────────────────────────
  // Register a newly created escrow (called after on-chain initialize() tx)
  fastify.post<{ Body: CreateEscrowBody }>(
    '/escrows',
    {
      schema: {
        description: 'Register a newly created on-chain escrow',
        tags: ['escrows'],
        body: {
          type: 'object',
          required: ['contractId', 'escrowId', 'buyer', 'seller', 'arbiter', 'tokenAddress', 'amount', 'txHash'],
          properties: {
            contractId: { type: 'string', description: 'Deployed escrow contract address' },
            escrowId: { type: 'number', description: 'On-chain escrow ID' },
            buyer: { type: 'string', description: 'Buyer Stellar public key' },
            seller: { type: 'string', description: 'Seller Stellar public key' },
            arbiter: { type: 'string', description: 'Arbiter Stellar public key' },
            tokenAddress: { type: 'string', description: 'SAC token contract address' },
            amount: { type: 'string', description: 'Escrow amount in token's smallest unit' },
            txHash: { type: 'string', description: 'Stellar transaction hash of initialize()' },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Body: CreateEscrowBody }>, reply: FastifyReply) => {
      const body = request.body;

      const newEscrow = store.create({
        contractId: body.contractId,
        escrowId: body.escrowId,
        buyer: body.buyer,
        seller: body.seller,
        arbiter: body.arbiter,
        tokenAddress: body.tokenAddress,
        amount: body.amount,
        txHash: body.txHash,
        status: 'pending',
      });

      fastify.log.info({ escrowId: newEscrow.id }, 'New escrow registered');
      return reply.status(201).send({ id: newEscrow.id, message: 'Escrow registered successfully' });
    }
  );

  // ── GET /escrows ─────────────────────────────────────────────────────────
  // List all escrows, optionally filtered by status
  fastify.get<{ Querystring: { status?: EscrowStatus } }>(
    '/escrows',
    {
      schema: {
        description: 'List all tracked escrows',
        tags: ['escrows'],
        querystring: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['pending', 'funded', 'released', 'refunded', 'disputed'],
              description: 'Filter by escrow status',
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { status } = request.query as { status?: EscrowStatus };
      const escrows = status ? store.findByStatus(status) : store.all();
      return reply.send({ data: escrows, total: escrows.length });
    }
  );

  // ── GET /escrows/party/:publicKey ─────────────────────────────────────────
  // Fetch all pending escrows in which a given public key is participating
  fastify.get<{ Params: { publicKey: string } }>(
    '/escrows/party/:publicKey',
    {
      schema: {
        description: 'Fetch all pending escrows for a specific Stellar public key',
        tags: ['escrows'],
        params: {
          type: 'object',
          required: ['publicKey'],
          properties: {
            publicKey: { type: 'string', description: 'Stellar G... public key' },
          },
        },
      },
    },
    async (request, reply) => {
      const { publicKey } = request.params;
      const escrows = store.findPendingByParty(publicKey);
      return reply.send({ data: escrows, total: escrows.length });
    }
  );

  // ── GET /escrows/:id ─────────────────────────────────────────────────────
  // Fetch a single escrow by its internal UUID
  fastify.get<{ Params: { id: string } }>(
    '/escrows/:id',
    {
      schema: {
        description: 'Fetch a single escrow by internal ID',
        tags: ['escrows'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const escrow = store.findById(request.params.id);
      if (!escrow) {
        return reply.status(404).send({ error: 'Escrow not found' });
      }
      return reply.send({ data: escrow });
    }
  );

  // ── PATCH /escrows/:id/status ────────────────────────────────────────────
  // Update the off-chain status after an on-chain state change is observed
  fastify.patch<{ Params: { id: string }; Body: { status: EscrowStatus; txHash: string } }>(
    '/escrows/:id/status',
    {
      schema: {
        description: 'Update off-chain escrow status after on-chain state change',
        tags: ['escrows'],
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['status', 'txHash'],
          properties: {
            status: {
              type: 'string',
              enum: ['pending', 'funded', 'released', 'refunded', 'disputed'],
            },
            txHash: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const escrow = store.findById(request.params.id);
      if (!escrow) {
        return reply.status(404).send({ error: 'Escrow not found' });
      }

      const updated = store.updateStatus(request.params.id, request.body.status, request.body.txHash);
      fastify.log.info({ id: request.params.id, status: request.body.status }, 'Escrow status updated');
      return reply.send({ data: updated });
    }
  );

  // ── POST /escrows/decode-xdr ──────────────────────────────────────────────
  // Decode a raw Stellar XDR envelope; useful for reviewers to inspect txs
  fastify.post<{ Body: { xdr: string } }>(
    '/escrows/decode-xdr',
    {
      schema: {
        description: 'Decode a raw Stellar XDR transaction envelope',
        tags: ['utilities'],
        body: {
          type: 'object',
          required: ['xdr'],
          properties: {
            xdr: { type: 'string', description: 'Base64-encoded Stellar XDR string' },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const decoded = XdrHandler.decodeTransactionEnvelope(request.body.xdr);
        return reply.send({ data: decoded });
      } catch (err) {
        fastify.log.error(err, 'XDR decode failed');
        return reply.status(400).send({ error: 'Invalid XDR: ' + (err as Error).message });
      }
    }
  );
}
