import type { ModelSpec } from '../types/notula';

/**
 * Typed integration contracts for external backends not configured in this local-first build.
 * UI layers inspect `available` and expose honest states instead of fabricating success.
 */

export interface ModelRepositoryContract {
  available: boolean;
  downloadModel: (model: ModelSpec) => Promise<{ ok: false; reason: 'HOST_UNAVAILABLE' }>;
}

export const modelRepositoryService: ModelRepositoryContract = {
  available: false,
  async downloadModel() {
    return { ok: false, reason: 'HOST_UNAVAILABLE' };
  },
};

export interface BillingContract {
  available: boolean;
  purchasePro: () => Promise<{ ok: false; reason: 'BILLING_UNAVAILABLE' }>;
}

export const billingService: BillingContract = {
  available: false,
  async purchasePro() {
    return { ok: false, reason: 'BILLING_UNAVAILABLE' };
  },
};
