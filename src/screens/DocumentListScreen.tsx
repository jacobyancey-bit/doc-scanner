import React, { useState, useEffect } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Pressable,
  Linking,
  Platform,
} from 'react-native';
import { useTheme } from '../tokens';
import { ScannedDocument } from '../types/document';
import { ScreenContainer } from '../components/common/ScreenContainer';
import { AppText } from '../components/common/AppText';
import { DocumentCard } from '../components/scanner/DocumentCard';
import { DocumentViewerModal } from '../components/scanner/DocumentViewerModal';
import { SettingsModal } from '../components/scanner/SettingsModal';
import { ScannerService } from '../services/scannerService';
import { ImagePickerService } from '../services/imagePickerService';
import { PDFService } from '../services/pdfService';
import { StorageService } from '../services/storageService';
import { DeepLinkService, WebSessionTrigger } from '../services/deepLinkService';

export interface DocumentListScreenProps {
  activeWebSession?: WebSessionTrigger | null;
  onClearWebSession?: () => void;
}

const STUDIO_PLAY_STORE_URL = 'https://play.google.com/store/apps/dev?id=7874983050116812838';
const STUDIO_FALLBACK_URL = 'https://dangling-dice-studios.com';

export const DocumentListScreen: React.FC<DocumentListScreenProps> = ({
  activeWebSession,
  onClearWebSession,
}) => {
  const { colors, spacing, radii, elevations } = useTheme();
  const [documents, setDocuments] = useState<ScannedDocument[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<ScannedDocument | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Load saved documents and clean orphaned temp files on app start
  useEffect(() => {
    let isMounted = true;
    const initializeData = async () => {
      try {
        const stored = await StorageService.loadDocuments();
        if (isMounted) {
          setDocuments(stored);
        }
      } catch (err) {
        if (__DEV__) {
          console.warn('Could not load stored documents:', err);
        }
      }
      await PDFService.cleanupOrphanedFiles();
    };

    initializeData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleScanPress = async () => {
    setIsProcessing(true);
    setProcessingStatus('Opening Camera...');
    try {
      const doc = await ScannerService.scanDocument({
        documentTitle: `Document_${documents.length + 1}`,
      });

      if (doc) {
        // Active web session sync check
        if (activeWebSession?.sessionId && activeWebSession.callbackUrl && doc.pdfUri) {
          setProcessingStatus('Syncing to Web Session...');
          try {
            const pdfBase64 = await PDFService.exportPDFBase64(doc.pdfUri);
            const success = await DeepLinkService.sendToWebSession(
              activeWebSession.callbackUrl,
              activeWebSession.sessionId,
              pdfBase64,
              doc.title
            );

            if (success) {
              doc.syncStatus = 'synced';
              Alert.alert('Transferred to Web', 'Document successfully sent to your browser session!');
              onClearWebSession?.();
            }
          } catch (syncErr) {
            if (__DEV__) {
              console.warn('Web sync deferred:', syncErr);
            }
          }
        }

        // Persist to local storage
        await StorageService.saveDocument(doc);
        setDocuments((prev) => [doc, ...prev]);
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('Scan handling notice:', error?.message || 'Scan cancelled');
      }
      const msg = error?.message?.toLowerCase() || '';
      if (msg.includes('permission') || msg.includes('camera')) {
        Alert.alert(
          'Camera Permission Required',
          'Camera access is needed to capture physical documents. Please enable camera permission in app settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
      } else {
        Alert.alert(
          'Scan Notice',
          error?.message || 'Could not complete scan session. Ensure camera permission is granted.'
        );
      }
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
    }
  };

  const handleImportPress = async () => {
    setIsProcessing(true);
    setProcessingStatus('Opening Gallery...');
    try {
      const doc = await ImagePickerService.pickImagesFromGallery(
        `Import_${documents.length + 1}`
      );

      if (doc) {
        await StorageService.saveDocument(doc);
        setDocuments((prev) => [doc, ...prev]);
        Alert.alert('Import Complete', `Successfully imported ${doc.pageCount} page(s) as PDF.`);
      }
    } catch (error: any) {
      const msg = error?.message?.toLowerCase() || '';
      if (msg.includes('permission')) {
        Alert.alert(
          'Photo Access Required',
          'Gallery permission is needed to import photos. Please enable it in device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
      } else {
        Alert.alert('Import Notice', error?.message || 'Could not import images.');
      }
    } finally {
      setIsProcessing(false);
      setProcessingStatus(null);
    }
  };

  const handleShare = async (doc: ScannedDocument) => {
    try {
      if (doc.pdfUri) {
        await PDFService.sharePDF(doc.pdfUri, `Share ${doc.title}`);
      } else {
        setProcessingStatus('Compiling PDF...');
        const newPdfUri = await PDFService.createPDFFromPages(doc.pages, doc.title);
        doc.pdfUri = newPdfUri;
        await StorageService.updateDocument(doc);
        await PDFService.sharePDF(newPdfUri, `Share ${doc.title}`);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to share document.');
    } finally {
      setProcessingStatus(null);
    }
  };

  const handleDelete = async (doc: ScannedDocument) => {
    await PDFService.deleteDocumentFiles(doc);
    await StorageService.deleteDocument(doc.id);
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    if (selectedDoc?.id === doc.id) {
      setSelectedDoc(null);
    }
  };

  const handleClearAllData = async () => {
    await PDFService.shredAllStorage();
    await StorageService.clearAll();
    setDocuments([]);
    setSelectedDoc(null);
  };

  const handleRename = async (documentId: string, newTitle: string) => {
    const docToUpdate = documents.find((d) => d.id === documentId);
    if (!docToUpdate) return;

    const updatedDoc: ScannedDocument = { ...docToUpdate, title: newTitle };
    await StorageService.updateDocument(updatedDoc);
    setDocuments((prev) => prev.map((d) => (d.id === documentId ? updatedDoc : d)));
    if (selectedDoc?.id === documentId) {
      setSelectedDoc(updatedDoc);
    }
  };

  const handleOpenStudioLink = async () => {
    try {
      const supported = await Linking.canOpenURL(STUDIO_PLAY_STORE_URL);
      if (supported) {
        await Linking.openURL(STUDIO_PLAY_STORE_URL);
      } else {
        await Linking.openURL(STUDIO_FALLBACK_URL);
      }
    } catch {
      await Linking.openURL(STUDIO_FALLBACK_URL);
    }
  };

  return (
    <ScreenContainer>
      {/* Clean Top App Bar */}
      <View style={[styles.header, { borderBottomColor: colors.border, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }]}>
        <View style={styles.headerLeft}>
          <AppText variant="titleMedium" style={styles.brandTitle}>
            DocScanner
          </AppText>
          <View style={styles.pillBadge}>
            <AppText variant="caption" color={colors.success} style={{ fontSize: 11, fontWeight: '600' }}>
              🛡️ Zero-Retention
            </AppText>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings and privacy disclosures"
          onPress={() => setIsSettingsOpen(true)}
          hitSlop={12}
          style={({ pressed }) => [
            styles.settingsBtn,
            {
              backgroundColor: colors.surfaceVariant,
              borderColor: colors.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AppText style={styles.settingsIcon}>⚙</AppText>
        </Pressable>
      </View>

      {/* Processing Status Banner */}
      {Boolean(processingStatus) && (
        <View style={[styles.processingBanner, { backgroundColor: colors.surfaceVariant }]}>
          <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 8 }} />
          <AppText variant="caption" color={colors.primary} style={{ fontWeight: '600' }}>
            {processingStatus}
          </AppText>
        </View>
      )}

      {/* Active Web Session Notification */}
      {Boolean(activeWebSession?.sessionId) && (
        <View style={[styles.webNotice, { backgroundColor: '#131B2E', marginHorizontal: spacing.md, marginTop: spacing.sm }]}>
          <AppText variant="bodySmall" color={colors.primary} style={{ fontWeight: '600' }}>
            🔗 Connected to Web Session: {activeWebSession?.sessionId?.slice(0, 8)}...
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} style={{ marginTop: 2 }}>
            Next scan will be sent directly to your website.
          </AppText>
        </View>
      )}

      {/* Document List */}
      <FlatList
        data={documents}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <DocumentCard
            document={item}
            onPress={() => setSelectedDoc(item)}
            onShare={() => handleShare(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={[styles.listContent, { padding: spacing.md, paddingBottom: 130 }]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.surfaceVariant }]}>
              <AppText style={{ fontSize: 48 }}>📄</AppText>
            </View>

            <AppText variant="titleMedium" color={colors.textPrimary} style={{ marginTop: 16, marginBottom: 6 }}>
              No Scanned Documents
            </AppText>
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 300 }}>
              Use the camera button below to scan paper documents with auto-edge detection, or import photos from your device.
            </AppText>

            {/* Studio Cross-Promotion Box */}
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="View Dangling Dice Studios apps on Google Play"
              onPress={handleOpenStudioLink}
              style={({ pressed }) => [
                styles.studioPromotionBox,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderRadius: radii.md,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <AppText variant="caption" color={colors.primary} style={{ fontWeight: '600' }}>
                Dangling Dice Studios™ ↗
              </AppText>
              <AppText variant="caption" color={colors.textSecondary} style={{ textAlign: 'center', marginTop: 4, fontSize: 11 }}>
                Explore Tutor Calculator, Beats & more privacy-first utilities on Google Play.
              </AppText>
            </Pressable>
          </View>
        }
      />

      {/* Adobe Scan-Style Floating Action Dock */}
      <View style={[styles.fabDock, { ...elevations[4] }]}>
        {/* Gallery / Import Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Import photos from gallery"
          onPress={handleImportPress}
          disabled={isProcessing}
          style={({ pressed }) => [
            styles.fabSecondary,
            {
              backgroundColor: colors.surfaceVariant,
              borderColor: colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <AppText style={{ fontSize: 18 }}>🖼️</AppText>
          <AppText variant="caption" color={colors.textPrimary} style={styles.fabSecondaryText}>
            Import
          </AppText>
        </Pressable>

        {/* Primary Camera Scan Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan document with camera"
          onPress={handleScanPress}
          disabled={isProcessing}
          style={({ pressed }) => [
            styles.fabPrimary,
            {
              backgroundColor: colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <AppText style={{ fontSize: 20, marginRight: 8 }}>📷</AppText>
          <AppText variant="bodyMedium" color={colors.onPrimary} style={styles.fabPrimaryText}>
            Scan Document
          </AppText>
        </Pressable>
      </View>

      {/* In-App Document Viewer & Rename Modal */}
      <DocumentViewerModal
        visible={Boolean(selectedDoc)}
        document={selectedDoc}
        onClose={() => setSelectedDoc(null)}
        onRename={handleRename}
        onShare={handleShare}
        onDelete={handleDelete}
      />

      {/* Settings & Privacy Disclosures Modal */}
      <SettingsModal
        visible={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onClearAllData={handleClearAllData}
        documentCount={documents.length}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  brandTitle: {
    fontWeight: '700',
    fontSize: 20,
    letterSpacing: -0.3,
  },
  pillBadge: {
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 20,
  },
  processingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  webNotice: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  listContent: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studioPromotionBox: {
    padding: 16,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    marginTop: 60,
  },
  // Floating Action Dock (Adobe Scan ergonomics)
  fabDock: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 34 : 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderRadius: 36,
    padding: 6,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  fabSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    marginRight: 6,
  },
  fabSecondaryText: {
    marginLeft: 6,
    fontWeight: '600',
    fontSize: 13,
  },
  fabPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
  },
  fabPrimaryText: {
    fontWeight: '700',
    fontSize: 14,
  },
});
