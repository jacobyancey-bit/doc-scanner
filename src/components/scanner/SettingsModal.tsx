import React, { useState } from 'react';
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

const STUDIO_PLAY_STORE_URL = 'https://play.google.com/store/apps/dev?id=7874983050116812838';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  onClearAllData,
  documentCount,
}) => {
  const { colors, spacing, radii } = useTheme();
  const [snackbar, setSnackbar] = useState<{ title: string; message: string } | null>(null);

  const handleOpenLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Notice', 'Unable to open browser link.');
    }
  };

  const showPrivacySnackbar = () => {
    setSnackbar({
      title: 'Privacy Policy',
      message:
        'DocScanner operates 100% on-device. We never collect, track, or upload your documents, photos, or personal data to any servers.',
    });
  };

  const showTermsSnackbar = () => {
    setSnackbar({
      title: 'Terms of Service',
      message:
        'DocScanner is provided for personal and business use. You retain 100% ownership and rights over all your scanned documents and exported PDFs.',
    });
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
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ fontWeight: '600' }}>Close</AppText>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[styles.content, { padding: spacing.lg }]}>
          {/* Privacy Guarantee Card */}
          <View style={[styles.card, { backgroundColor: colors.surfaceVariant, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md }]}>
            <AppText variant="titleSmall" color={colors.success} style={{ marginBottom: 6 }}>
              Zero-Retention Architecture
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
              accessibilityRole="button"
              accessibilityLabel="View Privacy Policy snackbar"
              onPress={showPrivacySnackbar}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Privacy Policy</AppText>
              <AppText variant="caption" color={colors.primary}>View</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View Terms of Service snackbar"
              onPress={showTermsSnackbar}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Terms of Service</AppText>
              <AppText variant="caption" color={colors.primary}>View</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="link"
              onPress={() => handleOpenLink(STUDIO_PLAY_STORE_URL)}
              style={[styles.linkRow, { borderBottomColor: colors.border }]}
            >
              <AppText variant="bodyMedium">Dangling Dice Studios on Google Play</AppText>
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

        {/* In-App Legal Snackbar */}
        {Boolean(snackbar) && (
          <View style={[styles.snackbarContainer, { backgroundColor: '#161B22', borderColor: '#30363D' }]}>
            <View style={styles.snackbarTextCol}>
              <AppText variant="bodySmall" color={colors.textPrimary} style={{ fontWeight: '700', marginBottom: 2 }}>
                {snackbar?.title}
              </AppText>
              <AppText variant="caption" color={colors.textSecondary} style={{ lineHeight: 17 }}>
                {snackbar?.message}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss snackbar"
              onPress={() => setSnackbar(null)}
              hitSlop={12}
              style={styles.snackbarActionBtn}
            >
              <AppText variant="bodySmall" color={colors.primary} style={{ fontWeight: '700' }}>
                OK
              </AppText>
            </Pressable>
          </View>
        )}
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
  snackbarContainer: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  snackbarTextCol: {
    flex: 1,
    marginRight: 12,
  },
  snackbarActionBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});

