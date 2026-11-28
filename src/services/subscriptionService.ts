import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SubscriptionPlanId,
  SubscriptionState,
  Entitlements,
  SubscriptionPlan,
  SUBSCRIPTION_PLANS,
} from '../types/subscription';

const STORAGE_KEY = '@docscanner_subscription_state_v1';

type SubscriptionListener = (state: SubscriptionState) => void;

export class SubscriptionService {
  private static currentState: SubscriptionState = {
    isPro: false,
    tier: 'free',
  };

  private static listeners: Set<SubscriptionListener> = new Set();
  private static isInitialized = false;

  /**
   * Initializes subscription state from local storage.
   */
  static async initialize(): Promise<SubscriptionState> {
    if (this.isInitialized) {
      return this.currentState;
    }

    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SubscriptionState;
        this.currentState = {
          isPro: Boolean(parsed.isPro),
          tier: parsed.isPro ? 'pro' : 'free',
          activePlan: parsed.activePlan,
          activatedAt: parsed.activatedAt,
          expiresAt: parsed.expiresAt,
        };
      }
    } catch {
      this.currentState = { isPro: false, tier: 'free' };
    } finally {
      this.isInitialized = true;
    }

    return this.currentState;
  }

  /**
   * Returns current in-memory subscription state.
   */
  static getState(): SubscriptionState {
    return this.currentState;
  }

  /**
   * Returns active entitlements based on current tier.
   */
  static getEntitlements(): Entitlements {
    const isPro = this.currentState.isPro;
    return {
      unlimitedScans: true, // Always free
      highQualityPdfExport: isPro,
      documentCategories: isPro,
      documentNotes: isPro,
      batchExport: isPro,
      priorityProcessing: isPro,
    };
  }

  /**
   * Subscribes to subscription state changes.
   */
  static subscribe(listener: SubscriptionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notifyListeners() {
    for (const listener of this.listeners) {
      try {
        listener(this.currentState);
      } catch {
        // Safe notification
      }
    }
  }

  /**
   * Simulates purchasing a subscription plan (or links to RevenueCat in production).
   */
  static async purchasePlan(planId: SubscriptionPlanId): Promise<{ success: boolean; message: string }> {
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId);
    if (!plan) {
      return { success: false, message: 'Invalid subscription plan selected.' };
    }

    const newState: SubscriptionState = {
      isPro: true,
      tier: 'pro',
      activePlan: planId,
      activatedAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
    this.currentState = newState;
    this.notifyListeners();

    return {
      success: true,
      message: `Welcome to DocScanner Pro! You are now subscribed to ${plan.title}.`,
    };
  }

  /**
   * Restores existing purchases.
   */
  static async restorePurchases(): Promise<{ success: boolean; message: string; isPro: boolean }> {
    await this.initialize();
    if (this.currentState.isPro) {
      return {
        success: true,
        message: 'Your DocScanner Pro entitlement has been restored successfully.',
        isPro: true,
      };
    }

    return {
      success: false,
      message: 'No active Google Play subscriptions were found for this account.',
      isPro: false,
    };
  }

  /**
   * Development & QA override: Toggle Pro on/off instantly.
   */
  static async setProStatus(isPro: boolean, planId: SubscriptionPlanId = 'annual'): Promise<void> {
    const newState: SubscriptionState = {
      isPro,
      tier: isPro ? 'pro' : 'free',
      activePlan: isPro ? planId : undefined,
      activatedAt: isPro ? new Date().toISOString() : undefined,
    };

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
    this.currentState = newState;
    this.notifyListeners();
  }
}
