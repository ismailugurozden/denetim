import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import { validateTaxOrVatId } from '@isohaccp/compiler-core';
import { requireCustomerPermission } from '../auth/security.js';
import { assertValidUuid, type DatabaseAdapter } from '../db/types.js';
import { checkClientLimit } from '../services/entitlements.js';

const CreateClientSchema = z.object({
  clientName: z.string().min(2, 'Musteri unvani en az 2 karakter olmalidir.').max(200),
  clientVkn: z.string().min(1, 'Musteri VKN veya AB KDV No zorunludur.'),
  clientAddress: z.string().min(5, 'Musteri adresi en az 5 karakter olmalidir.').max(500),
  sector: z.string().max(80).optional().default(''),
  countryCode: z.string().min(2).max(2).optional().default('TR')
});

const UpdateClientSchema = z.object({
  clientName: z.string().min(2).max(200).optional(),
  clientAddress: z.string().min(5).max(500).optional(),
  sector: z.string().max(80).optional(),
  countryCode: z.string().min(2).max(2).optional()
});

export interface ClientsRoutesDeps {
  db: DatabaseAdapter;
  requireAuth: preHandlerHookHandler;
}

function mapClientRow(r: {
  id: string;
  client_name: string;
  client_vkn: string;
  client_address: string;
  sector: string | null;
  country_code?: string | null;
  created_at: string | Date;
}) {
  return {
    id: r.id,
    clientName: r.client_name,
    clientVkn: r.client_vkn,
    clientAddress: r.client_address,
    sector: r.sector || '',
    countryCode: r.country_code || 'TR',
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
  };
}

export async function registerClientsRoutes(app: FastifyInstance, deps: ClientsRoutesDeps): Promise<void> {
  const { db, requireAuth } = deps;

  app.get(
    '/api/v1/clients',
    { preHandler: [requireAuth, requireCustomerPermission('clients.read')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;

      const rows = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<{
          id: string;
          client_name: string;
          client_vkn: string;
          client_address: string;
          sector: string | null;
          country_code: string | null;
          created_at: string | Date;
        }>(
          `SELECT id, client_name, client_vkn, client_address, sector, country_code, created_at
           FROM consultant_clients
           ORDER BY created_at DESC`
        );
        return res.rows;
      });

      return reply.send({
        clients: rows.map(mapClientRow)
      });
    }
  );

  app.post(
    '/api/v1/clients',
    { preHandler: [requireAuth, requireCustomerPermission('clients.manage')] },
    async (request, reply) => {
      const parsed = CreateClientSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Musteri bilgileri gecersiz.'
        });
      }

      const tenantId = request.authUser!.tenantId;
      const limitCheck = await checkClientLimit(db, tenantId);
      if (!limitCheck.allowed) {
        return reply.status(402).send({
          code: 'TIER_LIMIT_EXCEEDED',
          error: `PLAN LIMITI ASILDI: "${limitCheck.planTier}" planinizda maksimum ${limitCheck.maxClients} danismanlik musterisi olusturulabilir (mevcut: ${limitCheck.currentClients}). Danismanlik / Denetci Pro ($79) veya Factory ($249) planina yukseltin.`,
          currentClients: limitCheck.currentClients,
          maxClients: limitCheck.maxClients,
          planTier: limitCheck.planTier
        });
      }

      const vknCheck = validateTaxOrVatId(parsed.data.clientVkn, parsed.data.countryCode);
      if (!vknCheck.valid) {
        return reply.status(400).send({
          error: `Musteri Vergi/KDV No Dogrulama Hatasi: ${vknCheck.reasonTr}`
        });
      }

      const created = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<{
          id: string;
          client_name: string;
          client_vkn: string;
          client_address: string;
          sector: string | null;
          country_code: string | null;
          created_at: string | Date;
        }>(
          `INSERT INTO consultant_clients (tenant_id, client_name, client_vkn, client_address, sector, country_code)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, client_name, client_vkn, client_address, sector, country_code, created_at`,
          [
            tenantId,
            parsed.data.clientName.trim(),
            vknCheck.normalized,
            parsed.data.clientAddress.trim(),
            parsed.data.sector.trim() || null,
            parsed.data.countryCode.trim().toUpperCase()
          ]
        );
        return res.rows[0];
      });

      return reply.status(201).send({
        client: mapClientRow(created)
      });
    }
  );

  app.patch(
    '/api/v1/clients/:id',
    { preHandler: [requireAuth, requireCustomerPermission('clients.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validClientId: string;
      try {
        validClientId = assertValidUuid(id, 'clientId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz clientId.' });
      }

      const parsed = UpdateClientSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Guncelleme verisi gecersiz.' });
      }

      const b = parsed.data;
      const updated = await db.withTenant(request.authUser!.tenantId, async (tx) => {
        const cur = await tx.query<{
          client_name: string;
          client_address: string;
          sector: string | null;
          country_code: string | null;
        }>(
          `SELECT client_name, client_address, sector, country_code FROM consultant_clients WHERE id = $1 LIMIT 1`,
          [validClientId]
        );
        if (cur.rows.length === 0) return null;
        const row = cur.rows[0];
        const res = await tx.query<{
          id: string;
          client_name: string;
          client_vkn: string;
          client_address: string;
          sector: string | null;
          country_code: string | null;
          created_at: string | Date;
        }>(
          `UPDATE consultant_clients
           SET client_name = $2, client_address = $3, sector = $4, country_code = $5
           WHERE id = $1
           RETURNING id, client_name, client_vkn, client_address, sector, country_code, created_at`,
          [
            validClientId,
            b.clientName ? b.clientName.trim() : row.client_name,
            b.clientAddress ? b.clientAddress.trim() : row.client_address,
            b.sector !== undefined ? b.sector.trim() || null : row.sector,
            b.countryCode ? b.countryCode.trim().toUpperCase() : row.country_code || 'TR'
          ]
        );
        return res.rows[0];
      });

      if (!updated) {
        return reply.status(404).send({ error: 'Danismanlik musterisi bulunamadi.' });
      }
      return reply.send({ client: mapClientRow(updated) });
    }
  );

  app.delete(
    '/api/v1/clients/:id',
    { preHandler: [requireAuth, requireCustomerPermission('clients.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validClientId: string;
      try {
        validClientId = assertValidUuid(id, 'clientId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz clientId.' });
      }

      const outcome = await db.withTenant(request.authUser!.tenantId, async (tx) => {
        const draftCnt = await tx.query<{ cnt: string | number }>(
          `SELECT COUNT(*) AS cnt FROM compiled_drafts WHERE client_id = $1`,
          [validClientId]
        );
        if (Number(draftCnt.rows[0]?.cnt ?? 0) > 0) {
          return { ok: false as const, status: 409 as const, error: 'Altinda teknik dosya kaydi bulunan musteri silinemez.' };
        }
        const del = await tx.query<{ id: string }>(
          `DELETE FROM consultant_clients WHERE id = $1 RETURNING id`,
          [validClientId]
        );
        if (del.rows.length === 0) {
          return { ok: false as const, status: 404 as const, error: 'Danismanlik musterisi bulunamadi.' };
        }
        return { ok: true as const };
      });

      if (!outcome.ok) {
        return reply.status(outcome.status).send({ error: outcome.error });
      }
      return reply.send({ deleted: true });
    }
  );
}
