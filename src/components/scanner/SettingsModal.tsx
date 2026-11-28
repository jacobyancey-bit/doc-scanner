import React from 'react';
import {
  Modal,
  View,
  StyleSheet,
  Pressable,
  Linking,
  Alert,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { useTheme } from '../../tokens';
import { AppText } from '../common/AppText';
import { AppButton } from '../common/AppButton';

export interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onClearAllData: () => Promise<void>;
  documentCount: number;
}

const PRIVACY_POLICY_URL = 'https://dangling-dice-studios.com/privacy';
const TERMS_URL = 'https://dangling-dice-studios.com/terms';
const STUDIO_PLAY_STORE_URL = 'https://play.google.com/store/apps/dev?id=7874983050116812838';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  onClearAllData,
  documentCount,
}) => {
  const { colors, spacing, radii } = useTheme();

  const handleOpenLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Notice', 'Unable to open browser link.');
    }
  };

  const handleShredAllPrompt = () => {
    Alert.alert(
      'Shred All Data?',
      `This will permanently delete all ${documentCount} saved document(s) and overwrite local caches. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Shred Everything',
          style: 'destructive',
          onPress: async () => {
            await onClearAllData();
            onClose();
            Alert.alert('Data Shredded', 'All local documents and caches have been securely wiped.');
          },
        },
      ]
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
        <View style={[styles.header, { borderBottomColor: colors.border, paddingHorizontal: spacing.md }]}>
          <AppText variant="titleMedium">Settings & Privacy</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close settings"
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
          >
            <AppText variant="titleSmall" color={colors.textSecondary}>✕</AppText>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[styles.content, { padding: spacing.lg }]}>
          {/* Privacy Guarantee Card */}
          <View style={[styles.card, { backgroundColor: colors.surfaceVariant, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md }]}>
            <AppText variant="titleSmall" color={colors.success} style={{ marginBottom: 6 }}>
              🛡️ Zero-Retention Architecture
            </AppText>
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ lineHeight: 20 }}>
              DocScanner operates 100% on-device. Your documents, photos, and PDFs are processed strictly in local device memory and are never transmitted to Dangling Dice Studios servers or third-party cloud engines.
            </AppText>
          </View>

          {/* Legal & Compliance Links */}
          <View style={[styles.section, { marginTop: spacing.xl }]}>
            <AppText variant="caption" color={colors.textMuted} style={{ textTransform: 'uppercase', marginBottom: spacing.sm, fontWeight: '600' }}>
              Legal & Disclosures
            </AppText>

            <Pressable
              accessibilityRole="link"
              onPress={() => handleOpenLink(PRIVACY_POLICY_URL)}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Privacy Policy</AppText>
              <AppText variant="bodySmall" color={colors.textMuted}>↗</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="link"
              onPress={() => handleOpenLink(TERMS_URL)}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Terms of Service</AppText>
              <AppText variant="bodySmall" color={colors.textMuted}>↗</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="link"
              onPress={() => handleOpenLink(STUDIO_PLAY_STORE_URL)}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Dangling Dice Studios™ on Google Play</AppText>
              <AppText variant="bodySmall" color={colors.textMuted}>↗</AppText>
            </Pressable>
          </View>

          {/* App Info */}
          <View style={[styles.section, { marginTop: spacing.xl }]}>
            <AppText variant="caption" color={colors.textMuted} style={{ textTransform: 'uppercase', marginBottom: spacing.sm, fontWeight: '600' }}>
              About
            </AppText>
            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
              <AppText variant="bodySmall" color={colors.textSecondary}>App Version</AppText>
              <AppText variant="bodySmall" color={colors.textPrimary}>1.0.0 (Production Build)</AppText>
            </View>
            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
              <AppText variant="bodySmall" color={colors.textSecondary}>Saved Documents</AppText>
              <AppText variant="bodySmall" color={colors.textPrimary}>{documentCount}</AppText>
            </View>
          </View>

          {/* GDPR / CCPA Data Shredder */}
          <View style={[styles.section, { marginTop: spacing['2xl'] }]}>
            <AppText variant="caption" color={colors.textMuted} style={{ textTransform: 'uppercase', marginBottom: spacing.sm, fontWeight: '600' }}>
              Data Governance (GDPR / CCPA)
            </AppText>
            <AppText variant="caption" color={colors.textSecondary} style={{ marginBottom: spacing.md, lineHeight: 18 }}>
              Permanently overwrite and shred all cached scans, generated PDFs, and metadata from your device storage.
            </AppText>
            <AppButton
              title="Shred All Document Data"
              variant="danger"
              onPress={handleShredAllPrompt}
              style={{ minHeight: 48 }}
            />
          </View>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingBottom: 90,
  },
  card: {
    borderWidth: 1,
  },
  section: {
    width: '100%',
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
