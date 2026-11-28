export type SubscriptionTier = 'free' | 'pro';

export type SubscriptionPlanId = 'monthly' | 'annual' | 'lifetime';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  title: string;
  priceDisplay: string;
  periodDisplay: string;
  badge?: string;
  savingsNote?: string;
}

export interface SubscriptionState {
  isPro: boolean;
  tier: SubscriptionTier;
  activePlan?: SubscriptionPlanId;
  activatedAt?: string;
  expiresAt?: string;
}

export interface Entitlements {
  unlimitedScans: boolean;
  highQualityPdfExport: boolean;
  documentCategories: boolean;
  documentNotes: boolean;
  batchExport: boolean;
  priorityProcessing: boolean;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'annual',
    title: 'Annual Pro',
    priceDisplay: '$19.99',
    periodDisplay: '/ year ($1.66/mo)',
    badge: 'BEST VALUE',
    savingsNote: 'Save 44% compared to monthly',
  },
  {
    id: 'monthly',
    title: 'Monthly Pro',
    priceDisplay: '$2.99',
    periodDisplay: '/ month',
  },
  {
    id: 'lifetime',
    title: 'Lifetime Access',
    priceDisplay: '$29.99',
    periodDisplay: 'one-time purchase',
    badge: 'PAY ONCE',
    savingsNote: 'Never pay another subscription fee',
  },
];
