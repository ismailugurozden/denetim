import type { DatabaseAdapter } from '../db/types.js';

export type PlanTierId = 'free_trial' | 'single_credit_49' | 'consultant_pro_79' | 'factory_249';

export interface TierEntitlements {
  planTier: PlanTierId;
  displayName: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  maxSeats: number;
  maxClients: number;
  apiAccess: boolean;
  includedCreditsPerPeriod: number;
}

export const TIER_ENTITLEMENTS: Record<PlanTierId, TierEntitlements> = {
  free_trial: {
    planTier: 'free_trial',
    displayName: 'Deneme (Starter)',
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    maxSeats: 5,
    maxClients: 0,
    apiAccess: false,
    includedCreditsPerPeriod: 0
  },
  single_credit_49: {
    planTier: 'single_credit_49',
    displayName: 'Tekli İhraç Paketi',
    monthlyPriceUsd: 49,
    annualPriceUsd: 470,
    maxSeats: 3,
    maxClients: 0,
    apiAccess: false,
    includedCreditsPerPeriod: 1
  },
  consultant_pro_79: {
    planTier: 'consultant_pro_79',
    displayName: 'Danışmanlık / Denetçi Pro',
    monthlyPriceUsd: 79,
    annualPriceUsd: 758,
    maxSeats: 10,
    maxClients: 15,
    apiAccess: false,
    includedCreditsPerPeriod: 999
  },
  factory_249: {
    planTier: 'factory_249',
    displayName: 'Factory Enterprise + API',
    monthlyPriceUsd: 249,
    annualPriceUsd: 2390,
    maxSeats: 999,
    maxClients: 999,
    apiAccess: true,
    includedCreditsPerPeriod: 999
  }
};

export function getTierEntitlements(planTier: string | null | undefined): TierEntitlements {
  if (planTier && planTier in TIER_ENTITLEMENTS) {
    return TIER_ENTITLEMENTS[planTier as PlanTierId];
  }
  return TIER_ENTITLEMENTS.free_trial;
}

export async function checkSeatLimit(
  db: DatabaseAdapter,
  tenantId: string
): Promise<{ allowed: boolean; currentSeats: number; maxSeats: number; planTier: string }> {
  const res = await db.querySystem<{ subscription_tier: string; active_seats: string | number }>(
    `SELECT t.subscription_tier,
            (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id AND u.is_active = true) AS active_seats
     FROM tenants t
     WHERE t.id = $1
     LIMIT 1`,
    [tenantId]
  );
  const row = res.rows[0];
  const planTier = String(row?.subscription_tier ?? 'free_trial');
  const currentSeats = Number(row?.active_seats ?? 0);
  const ent = getTierEntitlements(planTier);
  return {
    allowed: currentSeats < ent.maxSeats,
    currentSeats,
    maxSeats: ent.maxSeats,
    planTier
  };
}

export async function checkClientLimit(
  db: DatabaseAdapter,
  tenantId: string
): Promise<{ allowed: boolean; currentClients: number; maxClients: number; planTier: string }> {
  const res = await db.querySystem<{ subscription_tier: string; client_count: string | number }>(
    `SELECT t.subscription_tier,
            (SELECT COUNT(*) FROM consultant_clients c WHERE c.tenant_id = t.id) AS client_count
     FROM tenants t
     WHERE t.id = $1
     LIMIT 1`,
    [tenantId]
  );
  const row = res.rows[0];
  const planTier = String(row?.subscription_tier ?? 'free_trial');
  const currentClients = Number(row?.client_count ?? 0);
  const ent = getTierEntitlements(planTier);
  return {
    allowed: currentClients < ent.maxClients,
    currentClients,
    maxClients: ent.maxClients,
    planTier
  };
}

export function checkEnterpriseApiAccess(planTier: string | null | undefined): {
  allowed: boolean;
  planTier: string;
} {
  const ent = getTierEntitlements(planTier);
  return { allowed: ent.apiAccess, planTier: ent.planTier };
}
