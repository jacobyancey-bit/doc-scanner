import React, { useState, useEffect } from 'react';
import { View, FlatList, StyleSheet, Alert, ActivityIndicator, Pressable, Linking } from 'react-native';
import { useTheme } from '../tokens';
import { ScannedDocument } from '../types/document';
import { ScreenContainer } from '../components/common/ScreenContainer';
import { AppText } from '../components/common/AppText';
import { AppButton } from '../components/common/AppButton';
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
  const { colors, spacing, radii } = useTheme();
  const [documents, setDocuments] = useState<ScannedDocument[]>([]);
  const [isScanning, setIsScanning] = useState(false);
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
    setIsScanning(true);
    setProcessingStatus('Opening Camera...');
    try {
      const doc = await ScannerService.scanDocument({
        documentTitle: `Document_${documents.length + 1}`,
      });

      if (doc) {
        // If there is an active web session triggered by your website QR code!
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
      setIsScanning(false);
      setProcessingStatus(null);
    }
  };

  const handleImportPress = async () => {
    setIsScanning(true);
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
      setIsScanning(false);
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
    // Zero-Retention Guarantee: Physically shred files from local disk and remove from metadata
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
      <View style={[styles.header, { padding: spacing.lg, borderBottomColor: colors.border }]}>
        <View>
          <AppText variant="titleMedium">My Documents</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            🔒 Zero-Retention • Processed in-memory
          </AppText>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings and privacy disclosures"
            onPress={() => setIsSettingsOpen(true)}
            hitSlop={8}
            style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceVariant }]}
          >
            <AppText variant="titleSmall">⚙</AppText>
          </Pressable>

          <AppButton
            title="+ Import"
            variant="outline"
            onPress={handleImportPress}
            loading={isScanning}
            style={styles.importBtn}
          />

          <AppButton
            title="+ Scan"
            variant="primary"
            onPress={handleScanPress}
            loading={isScanning}
            style={styles.scanBtn}
          />
        </View>
      </View>

      {/* Processing Indicator Banner */}
      {Boolean(processingStatus) && (
        <View style={[styles.processingBanner, { backgroundColor: colors.surfaceVariant }]}>
          <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 8 }} />
          <AppText variant="caption" color={colors.primary}>
            {processingStatus}
          </AppText>
        </View>
      )}

      {/* Zero-Retention Guarantee Banner */}
      <View style={[styles.zeroRetentionBadge, { backgroundColor: '#131B2E', marginHorizontal: spacing.md, marginTop: spacing.sm }]}>
        <AppText variant="caption" color={colors.success} style={{ fontWeight: '600' }}>
          🛡️ Zero-Retention Guarantee
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} style={{ fontSize: 11, marginTop: 2 }}>
          Your documents are never uploaded to studio servers. Deleting shreds local storage permanently.
        </AppText>
      </View>

      {Boolean(activeWebSession?.sessionId) && (
        <View style={[styles.webNotice, { backgroundColor: colors.surfaceVariant, margin: spacing.md }]}>
          <AppText variant="bodySmall" color={colors.primary} style={{ fontWeight: '600' }}>
            🔗 Connected to Web Session: {activeWebSession?.sessionId?.slice(0, 8)}...
          </AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            Next scan will be sent directly to your website.
          </AppText>
        </View>
      )}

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
        contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <AppText variant="titleSmall" color={colors.textSecondary} style={{ marginBottom: 6 }}>
              No documents yet
            </AppText>
            <AppText variant="bodySmall" color={colors.textMuted} style={{ textAlign: 'center', marginBottom: 20 }}>
              Scan physical documents with camera auto-edge detection, or import photos from your gallery.
            </AppText>
            <View style={styles.emptyActionsRow}>
              <AppButton
                title="Import Photos"
                variant="outline"
                onPress={handleImportPress}
                loading={isScanning}
                style={{ flex: 1, marginRight: 8, minHeight: 48 }}
              />
              <AppButton
                title="Start Scanning"
                variant="primary"
                onPress={handleScanPress}
                loading={isScanning}
                style={{ flex: 1, marginLeft: 8, minHeight: 48 }}
              />
            </View>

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
                  marginTop: 40,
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  importBtn: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
  },
  scanBtn: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 360,
  },
  processingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  zeroRetentionBadge: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  webNotice: {
    padding: 12,
    borderRadius: 8,
  },
  listContent: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  studioPromotionBox: {
    padding: 14,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: '#30363D',
  },
});




