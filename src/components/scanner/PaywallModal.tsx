import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useTheme } from '../../tokens';
import { AppText } from '../common/AppText';
import { AppButton } from '../common/AppButton';
import {
  SubscriptionPlanId,
  SUBSCRIPTION_PLANS,
  SubscriptionState,
} from '../../types/subscription';
import { SubscriptionService } from '../../services/subscriptionService';

export interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  subscriptionState: SubscriptionState;
  onSubscriptionUpdated?: () => void;
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  visible,
  onClose,
  subscriptionState,
  onSubscriptionUpdated,
}) => {
  const { colors, spacing, radii } = useTheme();
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('annual');
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePurchase = async () => {
    setIsProcessing(true);
    try {
      const result = await SubscriptionService.purchasePlan(selectedPlan);
      if (result.success) {
        Alert.alert('Success', result.message, [
          {
            text: 'Get Started',
            onPress: () => {
              onSubscriptionUpdated?.();
              onClose();
            },
          },
        ]);
      } else {
        Alert.alert('Notice', result.message);
      }
    } catch (err: any) {
      Alert.alert('Purchase Error', err?.message || 'Unable to complete purchase.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestore = async () => {
    setIsProcessing(true);
    try {
      const result = await SubscriptionService.restorePurchases();
      if (result.success) {
        Alert.alert('Restored', result.message, [
          {
            text: 'OK',
            onPress: () => {
              onSubscriptionUpdated?.();
              onClose();
            },
          },
        ]);
      } else {
        Alert.alert('No Subscriptions', result.message);
      }
    } catch {
      Alert.alert('Restore Error', 'Could not communicate with Google Play store.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleSandboxPro = async () => {
    const nextPro = !subscriptionState.isPro;
    await SubscriptionService.setProStatus(nextPro, selectedPlan);
    onSubscriptionUpdated?.();
    Alert.alert(
      'Sandbox Mode',
      `DocScanner Pro ${nextPro ? 'ENABLED' : 'DISABLED'} for local testing.`
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border, paddingHorizontal: spacing.md }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close paywall"
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
          >
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ fontWeight: '600' }}>
              Close
            </AppText>
          </Pressable>
          <View style={styles.proPill}>
            <AppText variant="caption" color={colors.primary} style={{ fontWeight: '800', letterSpacing: 1 }}>
              DOCSCANNER PRO
            </AppText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Restore purchases"
            onPress={handleRestore}
            hitSlop={12}
          >
            <AppText variant="caption" color={colors.textSecondary} style={{ fontWeight: '600' }}>
              Restore
            </AppText>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[styles.content, { padding: spacing.lg }]}>
          {/* Hero Banner */}
          <View style={styles.hero}>
            <AppText variant="display" style={styles.heroTitle}>
              Upgrade to Pro
            </AppText>
            <AppText variant="bodyMedium" color={colors.textSecondary} style={styles.heroSubtitle}>
              Uncompromising privacy, archival document quality, and smart organization.
            </AppText>
          </View>

          {/* Feature List */}
          <View style={[styles.featuresCard, { backgroundColor: colors.surfaceVariant, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md }]}>
            <View style={styles.featureItem}>
              <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
              <View style={styles.featureTextCol}>
                <AppText variant="titleSmall" style={styles.featureTitle}>
                  Ultra-HD Archival PDF Quality
                </AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  Export crystal-clear 300 DPI documents without blur or heavy compression.
                </AppText>
              </View>
            </View>

            <View style={styles.featureItem}>
              <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
              <View style={styles.featureTextCol}>
                <AppText variant="titleSmall" style={styles.featureTitle}>
                  Document Categories & Smart Tags
                </AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  Tag and filter scans as Receipts, Invoices, Contracts, IDs, and Tax filings.
                </AppText>
              </View>
            </View>

            <View style={styles.featureItem}>
              <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
              <View style={styles.featureTextCol}>
                <AppText variant="titleSmall" style={styles.featureTitle}>
                  Private Notes & Text Records
                </AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  Attach private text notes, reference IDs, and tax amounts to any scan.
                </AppText>
              </View>
            </View>

            <View style={styles.featureItem}>
              <View style={[styles.bullet, { backgroundColor: colors.primary }]} />
              <View style={styles.featureTextCol}>
                <AppText variant="titleSmall" style={styles.featureTitle}>
                  100% On-Device & Zero Retention
                </AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  No cloud accounts, no servers, and zero telemetry. Always private.
                </AppText>
              </View>
            </View>
          </View>

          {/* Plan Options */}
          <AppText variant="titleSmall" style={{ marginTop: spacing.lg, marginBottom: spacing.sm, fontWeight: '700' }}>
            Select a Plan
          </AppText>

          {SUBSCRIPTION_PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <Pressable
                key={plan.id}
                onPress={() => setSelectedPlan(plan.id)}
                style={[
                  styles.planCard,
                  {
                    backgroundColor: isSelected ? colors.surface : colors.surfaceVariant,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderRadius: radii.md,
                    padding: spacing.md,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                <View style={styles.planHeader}>
                  <View style={styles.planTitleRow}>
                    <View
                      style={[
                        styles.radioOuter,
                        { borderColor: isSelected ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {isSelected && (
                        <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                      )}
                    </View>
                    <AppText variant="titleSmall" style={{ fontWeight: '700', marginLeft: spacing.sm }}>
                      {plan.title}
                    </AppText>
                  </View>

                  {plan.badge && (
                    <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                      <AppText variant="caption" color="#0F172A" style={{ fontWeight: '800', fontSize: 10 }}>
                        {plan.badge}
                      </AppText>
                    </View>
                  )}
                </View>

                <View style={styles.planPriceRow}>
                  <AppText variant="titleMedium" color={colors.primary} style={{ fontWeight: '800' }}>
                    {plan.priceDisplay}
                  </AppText>
                  <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginLeft: 4 }}>
                    {plan.periodDisplay}
                  </AppText>
                </View>

                {plan.savingsNote && (
                  <AppText variant="caption" color={colors.success} style={{ marginTop: 2, fontWeight: '600' }}>
                    {plan.savingsNote}
                  </AppText>
                )}
              </Pressable>
            );
          })}

          {/* Action Button */}
          <View style={{ marginTop: spacing.md }}>
            <AppButton
              title={
                subscriptionState.isPro
                  ? 'Switch Plan / Re-subscribe'
                  : `Start Pro — ${SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlan)?.priceDisplay}`
              }
              variant="primary"
              onPress={handlePurchase}
              loading={isProcessing}
            />
          </View>

          {/* Legal / Billing Notice */}
          <AppText
            variant="caption"
            color={colors.textSecondary}
            style={[styles.legalText, { marginTop: spacing.md }]}
          >
            Subscriptions renew automatically unless cancelled in Google Play Subscriptions at least 24 hours prior to expiration. Charges are billed to your Google Play account.
          </AppText>

          {/* QA / Dev Sandbox Switch */}
          {__DEV__ && (
            <Pressable
              onPress={handleToggleSandboxPro}
              style={[
                styles.sandboxBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceVariant,
                  borderRadius: radii.sm,
                  marginTop: spacing.xl,
                  padding: spacing.sm,
                },
              ]}
            >
              <AppText variant="caption" color={colors.textSecondary} style={{ textAlign: 'center' }}>
                Sandbox Switch: Currently {subscriptionState.isPro ? 'PRO (Active)' : 'FREE (Inactive)'} — Tap to Toggle
              </AppText>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    height: 52,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  proPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  content: {
    paddingBottom: 40,
  },
  hero: {
    marginBottom: 20,
    alignItems: 'center',
    textAlign: 'center',
  },
  heroTitle: {
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  heroSubtitle: {
    textAlign: 'center',
    paddingHorizontal: 16,
    lineHeight: 20,
  },
  featuresCard: {
    borderWidth: 1,
    marginBottom: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 8,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    marginRight: 10,
  },
  featureTextCol: {
    flex: 1,
  },
  featureTitle: {
    fontWeight: '700',
    marginBottom: 2,
  },
  planCard: {
    borderWidth: 2,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  planPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
    marginLeft: 26,
  },
  legalText: {
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 12,
  },
  sandboxBtn: {
    borderWidth: 1,
  },
});
