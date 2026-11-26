import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const REAL_PG_URL = process.env.E2E_REAL_PG_URL?.trim();
const REAL_STAFF_PG_URL = process.env.E2E_REAL_STAFF_PG_URL?.trim();

describe.skipIf(!REAL_PG_URL)(
  'Real PostgreSQL 16 RLS Isolation, Clickwrap Gate & Immutable Ledger',
  () => {
    let built: BuiltApp;

    beforeAll(async () => {
      built = await buildApp({
        dbMode: 'postgres',
        connectionString: REAL_PG_URL,
        staffDbMode: REAL_STAFF_PG_URL ? 'postgres' : 'sqlite',
        staffConnectionString: REAL_STAFF_PG_URL || undefined,
        staffDataDir: REAL_STAFF_PG_URL ? undefined : ':memory:',
        jwtSecret: 'real-pg16-customer-secret-minimum-64-chars-11112222333344445555',
        staffJwtSecret: 'real-pg16-staff-secret-minimum-64-chars-aaaabbbbccccddddeeee',
        totpEncryptionKey: 'real-pg16-totp-secret-minimum-64-chars-zzzzxxxxccccvvvvbbbb'
      });
    }, 60000);

    afterAll(async () => {
      if (built) {
        await built.app.close();
      }
    });

    it('enforces real PG16 FORCE ROW LEVEL SECURITY cross-tenant 404 isolation, Clickwrap 403, ledger verify, and immutable trigger rejection', async () => {
      const suffix = Date.now();

      const regA = await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: `pg-a-${suffix}@firma-a.com.tr`,
          password: 'PgStrongPassword!2026',
          fullName: 'PG Test A',
          companyName: 'PG Firma A A.Ş.',
          vkn: '1234567890',
          address: 'Ankara OSB',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(regA.statusCode).toBe(201);
      const tokenA = regA.json().token as string;

      const regB = await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: `pg-b-${suffix}@firma-b.com.tr`,
          password: 'PgStrongPassword!2026',
          fullName: 'PG Test B',
          companyName: 'PG Firma B A.Ş.',
          vkn: '1111111114',
          address: 'İzmir OSB',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(regB.statusCode).toBe(201);
      const tokenB = regB.json().token as string;

      const baseVector = {
        productName: 'PG16 Deterministik Makine',
        modelCode: 'PG-1600',
        serialPrefix: 'SN-PG16',
        manufacturerName: 'PG Firma A A.Ş.',
        manufacturerVkn: '1234567890',
        manufacturerAddress: 'Ankara OSB',
        marketDate: '2027-03-01',
        hasMovingParts: true,
        voltageAc: 380,
        hasElectronicControl: true
      };

      const compA = await built.app.inject({
        method: 'POST',
        url: '/api/v1/compiler/compile',
        headers: { authorization: `Bearer ${tokenA}` },
        payload: { vector: baseVector }
      });
      expect(compA.statusCode).toBe(201);
      const draftAId = compA.json().draft.draftId as string;

      const compB = await built.app.inject({
        method: 'POST',
        url: '/api/v1/compiler/compile',
        headers: { authorization: `Bearer ${tokenB}` },
        payload: {
          vector: {
            ...baseVector,
            manufacturerName: 'PG Firma B A.Ş.',
            manufacturerVkn: '1111111114'
          }
        }
      });
      expect(compB.statusCode).toBe(201);

      // Tenant B must receive 404 when requesting Tenant A's draft (PostgreSQL FORCE RLS)
      const crossRead = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftAId}`,
        headers: { authorization: `Bearer ${tokenB}` }
      });
      expect(crossRead.statusCode).toBe(404);

      // Pre-Clickwrap 403 block
      const blocked = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftAId}/download/pdf`,
        headers: { authorization: `Bearer ${tokenA}` }
      });
      expect(blocked.statusCode).toBe(403);

      // Valid Clickwrap signature & hash chain verification
      const signRes = await built.app.inject({
        method: 'POST',
        url: `/api/v1/drafts/${draftAId}/sign-clickwrap`,
        headers: { authorization: `Bearer ${tokenA}` },
        payload: {
          acceptedDraftStatus: true,
          acceptedTbk115: true,
          acceptedLiabilityCap: true,
          confirmedVkn: '1234567890'
        }
      });
      expect(signRes.statusCode).toBe(200);

      const verifyRes = await built.app.inject({
        method: 'GET',
        url: '/api/v1/ledger/verify',
        headers: { authorization: `Bearer ${tokenA}` }
      });
      expect(verifyRes.statusCode).toBe(200);
      expect(verifyRes.json().valid).toBe(true);

      // Real PG16 BEFORE UPDATE / DELETE trigger rejection
      await expect(
        built.db.querySystem("UPDATE sha256_audit_ledger SET clickwrap_version = 'TAMPERED'")
      ).rejects.toThrow();
      await expect(built.db.querySystem('DELETE FROM sha256_audit_ledger')).rejects.toThrow();

      if (REAL_STAFF_PG_URL) {
        expect(built.staffDb.engineName).toBe('postgresql');
        const staffLogin = await built.app.inject({
          method: 'POST',
          url: '/api/v1/staff/auth/login',
          payload: {
            email: 'admin@isohaccp-internal.local',
            password: 'StaffAdmin!2026'
          }
        });
        expect(staffLogin.statusCode).toBe(200);
        const staffToken = staffLogin.json().token as string;
        const overviewRes = await built.app.inject({
          method: 'GET',
          url: '/api/v1/staff/overview',
          headers: { authorization: `Bearer ${staffToken}` }
        });
        expect(overviewRes.statusCode).toBe(200);
        expect(overviewRes.json().staffAuditChain.valid).toBe(true);

        await expect(
          built.staffDb.query("UPDATE staff_audit_ledger SET action = 'TAMPERED'")
        ).rejects.toThrow();
      }
    }, 60000);
  }
);
