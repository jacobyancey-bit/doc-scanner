let mockStorage: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStorage[key] || null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStorage[key] = val;
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    delete mockStorage[key];
    return Promise.resolve();
  }),
}));

import { SubscriptionService } from '../src/services/subscriptionService';

describe('SubscriptionService & Entitlements', () => {
  beforeEach(async () => {
    mockStorage = {};
    await SubscriptionService.setProStatus(false);
  });

  it('starts in free tier by default', () => {
    const state = SubscriptionService.getState();
    expect(state.isPro).toBe(false);
    expect(state.tier).toBe('free');

    const entitlements = SubscriptionService.getEntitlements();
    expect(entitlements.unlimitedScans).toBe(true);
    expect(entitlements.highQualityPdfExport).toBe(false);
    expect(entitlements.documentCategories).toBe(false);
  });

  it('grants Pro entitlements when annual plan is purchased', async () => {
    const result = await SubscriptionService.purchasePlan('annual');
    expect(result.success).toBe(true);

    const state = SubscriptionService.getState();
    expect(state.isPro).toBe(true);
    expect(state.tier).toBe('pro');
    expect(state.activePlan).toBe('annual');

    const entitlements = SubscriptionService.getEntitlements();
    expect(entitlements.highQualityPdfExport).toBe(true);
    expect(entitlements.documentCategories).toBe(true);
    expect(entitlements.documentNotes).toBe(true);
  });

  it('allows QA / Sandbox toggle for instant dev testing', async () => {
    await SubscriptionService.setProStatus(true, 'lifetime');
    expect(SubscriptionService.getState().isPro).toBe(true);
    expect(SubscriptionService.getState().activePlan).toBe('lifetime');

    await SubscriptionService.setProStatus(false);
    expect(SubscriptionService.getState().isPro).toBe(false);
  });

  it('notifies registered subscribers when subscription state changes', async () => {
    const mockListener = jest.fn();
    const unsubscribe = SubscriptionService.subscribe(mockListener);

    await SubscriptionService.purchasePlan('monthly');
    expect(mockListener).toHaveBeenCalled();
    const lastCallArg = mockListener.mock.calls[mockListener.mock.calls.length - 1][0];
    expect(lastCallArg.isPro).toBe(true);
    expect(lastCallArg.activePlan).toBe('monthly');

    unsubscribe();
  });
});
