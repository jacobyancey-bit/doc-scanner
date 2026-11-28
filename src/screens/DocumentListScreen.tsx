import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Linking,
  Pressable,
  Platform,
  ScrollView,
} from 'react-native';
import { useTheme } from '../tokens';
import {
  ScannedDocument,
  DocumentCategory,
  DOCUMENT_CATEGORIES,
} from '../types/document';
import { SubscriptionState } from '../types/subscription';
import { AppText } from '../components/common/AppText';
import { ScreenContainer } from '../components/common/ScreenContainer';
import { DocumentCard } from '../components/scanner/DocumentCard';
import { DocumentViewerModal } from '../components/scanner/DocumentViewerModal';
import { SettingsModal } from '../components/scanner/SettingsModal';
import { PaywallModal } from '../components/scanner/PaywallModal';
import { ScannerService } from '../services/scannerService';
import { ImagePickerService } from '../services/imagePickerService';
import { PDFService, PDFQuality } from '../services/pdfService';
import { StorageService } from '../services/storageService';
import { DeepLinkService, WebSessionTrigger } from '../services/deepLinkService';
import { SubscriptionService } from '../services/subscriptionService';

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
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<DocumentCategory | 'All'>('All');
  const [subscriptionState, setSubscriptionState] = useState<SubscriptionState>({
    isPro: false,
    tier: 'free',
  });

  // Load saved documents, clean temp files, and initialize subscription state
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

      const subState = await SubscriptionService.initialize();
      if (isMounted) {
        setSubscriptionState(subState);
      }

      await PDFService.cleanupOrphanedFiles();
    };

    initializeData();

    const unsubscribe = SubscriptionService.subscribe((state) => {
      if (isMounted) {
        setSubscriptionState(state);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Filtered documents by category
  const filteredDocuments = useMemo(() => {
    if (selectedCategoryFilter === 'All') {
      return documents;
    }
    return documents.filter((doc) => doc.category === selectedCategoryFilter);
  }, [documents, selectedCategoryFilter]);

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
          'Gallery Permission Required',
          'Photo library access is needed to import photos. Please enable permission in app settings.',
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

  const handleShare = async (
    doc: ScannedDocument,
    options?: { quality?: PDFQuality; watermarkText?: string }
  ) => {
    try {
      if (options?.quality === 'hd') {
        setProcessingStatus('Compiling Ultra-HD PDF...');
        const hdPdfUri = await PDFService.createPDFFromPages(doc.pages, `${doc.title}_HD`, {
          quality: 'hd',
        });
        await PDFService.sharePDF(hdPdfUri, `Share ${doc.title} (Ultra-HD)`);
      } else if (doc.pdfUri) {
        await PDFService.sharePDF(doc.pdfUri, `Share ${doc.title}`);
      } else {
        setProcessingStatus('Compiling PDF...');
        const newPdfUri = await PDFService.createPDFFromPages(doc.pages, doc.title, {
          quality: 'standard',
        });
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

  const handleUpdateCategory = async (documentId: string, category: DocumentCategory) => {
    const docToUpdate = documents.find((d) => d.id === documentId);
    if (!docToUpdate) return;

    const updatedDoc: ScannedDocument = { ...docToUpdate, category: category || undefined };
    await StorageService.updateDocument(updatedDoc);
    setDocuments((prev) => prev.map((d) => (d.id === documentId ? updatedDoc : d)));
    if (selectedDoc?.id === documentId) {
      setSelectedDoc(updatedDoc);
    }
  };

  const handleUpdateNotes = async (documentId: string, notes: string) => {
    const docToUpdate = documents.find((d) => d.id === documentId);
    if (!docToUpdate) return;

    const updatedDoc: ScannedDocument = { ...docToUpdate, notes: notes || undefined };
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
            <AppText variant="caption" color={colors.success} style={{ fontSize: 11, fontWeight: '600', letterSpacing: 0.5 }}>
              ZERO-RETENTION • ON-DEVICE
            </AppText>
          </View>
        </View>

        <View style={styles.headerRight}>
          {subscriptionState.isPro ? (
            <View style={[styles.proBadge, { backgroundColor: colors.surfaceVariant, borderColor: colors.primary }]}>
              <AppText variant="caption" color={colors.primary} style={{ fontWeight: '800', fontSize: 11 }}>
                PRO
              </AppText>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upgrade to DocScanner Pro"
              onPress={() => setIsPaywallOpen(true)}
              hitSlop={8}
              style={[styles.upgradePill, { backgroundColor: colors.primary, marginRight: spacing.sm }]}
            >
              <AppText variant="caption" color="#0F172A" style={{ fontWeight: '800', fontSize: 11 }}>
                GO PRO
              </AppText>
            </Pressable>
          )}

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
            <AppText variant="bodySmall" color={colors.textPrimary} style={{ fontWeight: '600' }}>
              Settings
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Category Filter Chips Bar */}
      <View style={[styles.filterBar, { borderBottomColor: colors.border, paddingVertical: spacing.xs }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md }}>
          <Pressable
            onPress={() => setSelectedCategoryFilter('All')}
            style={[
              styles.filterChip,
              {
                backgroundColor: selectedCategoryFilter === 'All' ? colors.primary : colors.surfaceVariant,
                borderColor: selectedCategoryFilter === 'All' ? colors.primary : colors.border,
                borderRadius: radii.sm,
              },
            ]}
          >
            <AppText
              variant="caption"
              color={selectedCategoryFilter === 'All' ? '#0F172A' : colors.textSecondary}
              style={{ fontWeight: selectedCategoryFilter === 'All' ? '800' : '600' }}
            >
              All ({documents.length})
            </AppText>
          </Pressable>

          {DOCUMENT_CATEGORIES.map((cat) => {
            const isSelected = selectedCategoryFilter === cat;
            const count = documents.filter((d) => d.category === cat).length;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategoryFilter(cat)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surfaceVariant,
                    borderColor: isSelected ? colors.primary : colors.border,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  color={isSelected ? '#0F172A' : colors.textSecondary}
                  style={{ fontWeight: isSelected ? '800' : '600' }}
                >
                  {cat} {count > 0 ? `(${count})` : ''}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Processing Banner */}
      {isProcessing && (
        <View style={[styles.processingBanner, { backgroundColor: colors.surfaceVariant }]}>
          <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 8 }} />
          <AppText variant="bodySmall" color={colors.textPrimary} style={{ fontWeight: '600' }}>
            {processingStatus || 'Processing...'}
          </AppText>
        </View>
      )}

      {/* Active Web Sync Pairing Notice */}
      {Boolean(activeWebSession) && (
        <View style={[styles.webNotice, { marginHorizontal: spacing.lg, marginTop: spacing.md, backgroundColor: colors.surfaceVariant }]}>
          <AppText variant="titleSmall" color={colors.primary} style={{ fontWeight: '700' }}>
            Web Pairing Active
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} style={{ marginTop: 2 }}>
            Session #{activeWebSession?.sessionId?.slice(0, 8)}... Your next scan or import will automatically sync to your browser.
          </AppText>
        </View>
      )}

      {/* Document List */}
      <FlatList
        data={filteredDocuments}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <DocumentCard
            document={item}
            onPress={() => setSelectedDoc(item)}
            onShare={() => handleShare(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.md,
            paddingBottom: 130, // 130dp so list items & promo card never collide with bottom floating action dock
          },
        ]}
        ListEmptyComponent={
          !isProcessing ? (
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surfaceVariant }]}>
                <AppText variant="titleMedium" color={colors.textSecondary} style={{ fontWeight: '700' }}>
                  DOCS
                </AppText>
              </View>
              <AppText variant="titleMedium" style={{ marginTop: 16 }}>
                {selectedCategoryFilter === 'All' ? 'No Scanned Documents' : `No ${selectedCategoryFilter} Documents`}
              </AppText>
              <AppText
                variant="bodySmall"
                color={colors.textSecondary}
                style={{ textAlign: 'center', marginTop: 8, paddingHorizontal: 20 }}
              >
                {selectedCategoryFilter === 'All'
                  ? 'Tap "Scan Document" or "Import Photos" below to capture contracts, receipts, or notes.'
                  : `Assign the "${selectedCategoryFilter}" tag in the document viewer to see files here.`}
              </AppText>
            </View>
          ) : null
        }
        ListFooterComponent={
          documents.length > 0 ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Visit Dangling Dice Studios on Google Play"
              onPress={handleOpenStudioLink}
              style={[
                styles.studioPromotionBox,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.border,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppText variant="titleSmall" color={colors.textPrimary} style={{ fontWeight: '700' }}>
                Dangling Dice Studios
              </AppText>
              <AppText
                variant="caption"
                color={colors.textSecondary}
                style={{ textAlign: 'center', marginTop: 4, lineHeight: 18 }}
              >
                Explore Tutor Calculator, Beats & more privacy-first utilities on Google Play
              </AppText>
              <AppText variant="caption" color={colors.primary} style={{ marginTop: 6, fontWeight: '700' }}>
                View All Apps on Google Play
              </AppText>
            </Pressable>
          ) : null
        }
      />

      {/* Floating Action Dock (Adobe Scan Ergonomics) */}
      <View style={[styles.fabDock, elevations[4]]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Import existing photos from gallery"
          onPress={handleImportPress}
          disabled={isProcessing}
          style={({ pressed }) => [
            styles.fabSecondary,
            {
              backgroundColor: pressed ? colors.surface : colors.surfaceVariant,
              borderColor: colors.border,
            },
          ]}
        >
          <AppText variant="bodySmall" color={colors.textPrimary} style={styles.fabSecondaryText}>
            Import Photos
          </AppText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan new physical document with camera"
          onPress={handleScanPress}
          disabled={isProcessing}
          style={({ pressed }) => [
            styles.fabPrimary,
            {
              backgroundColor: pressed ? '#0284C7' : colors.primary,
            },
          ]}
        >
          <AppText variant="button" color="#0F172A" style={styles.fabPrimaryText}>
            + Scan Document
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
        onUpdateCategory={handleUpdateCategory}
        onUpdateNotes={handleUpdateNotes}
        onOpenPaywall={() => setIsPaywallOpen(true)}
        isPro={subscriptionState.isPro}
      />

      {/* Settings & Privacy Modal */}
      <SettingsModal
        visible={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onClearAllData={handleClearAllData}
        documentCount={documents.length}
        subscriptionState={subscriptionState}
        onOpenPaywall={() => setIsPaywallOpen(true)}
        onSubscriptionUpdated={() => {
          setSubscriptionState(SubscriptionService.getState());
        }}
      />

      {/* Pro Paywall Modal */}
      <PaywallModal
        visible={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        subscriptionState={subscriptionState}
        onSubscriptionUpdated={() => {
          setSubscriptionState(SubscriptionService.getState());
        }}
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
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
  upgradePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  proBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    marginRight: 8,
  },
  settingsBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filterChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginRight: 8,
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
    marginTop: 40,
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
