import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Image,
  FlatList,
  TextInput,
  StyleSheet,
  Pressable,
  Alert,
  Dimensions,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { ScannedDocument, DocumentCategory, DOCUMENT_CATEGORIES } from '../../types/document';
import { useTheme } from '../../tokens';
import { AppText } from '../common/AppText';
import { AppButton } from '../common/AppButton';
import { PDFQuality } from '../../services/pdfService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface DocumentViewerModalProps {
  visible: boolean;
  document: ScannedDocument | null;
  onClose: () => void;
  onRename: (documentId: string, newTitle: string) => void;
  onShare: (
    document: ScannedDocument,
    options?: { quality?: PDFQuality; watermarkText?: string }
  ) => void;
  onDelete: (document: ScannedDocument) => void;
  onUpdateCategory?: (documentId: string, category: DocumentCategory) => void;
  onUpdateNotes?: (documentId: string, notes: string) => void;
  onOpenPaywall?: () => void;
  isPro?: boolean;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  visible,
  document,
  onClose,
  onRename,
  onShare,
  onDelete,
  onUpdateCategory,
  onUpdateNotes,
  onOpenPaywall,
  isPro = false,
}) => {
  const { colors, spacing, radii } = useTheme();
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  useEffect(() => {
    if (document) {
      setTitleInput(document.title);
      setNotesInput(document.notes || '');
      setActivePageIndex(0);
      setIsEditingTitle(false);
      setIsEditingNotes(false);
    }
  }, [document]);

  if (!document) {
    return null;
  }

  const pageUris =
    document.pages && document.pages.length > 0
      ? document.pages.map((p) => p.imageUri)
      : [];

  const handleSaveTitle = () => {
    const trimmed = titleInput.trim();
    if (trimmed && trimmed !== document.title) {
      onRename(document.id, trimmed);
    }
    setIsEditingTitle(false);
  };

  const handleSaveNotes = () => {
    onUpdateNotes?.(document.id, notesInput.trim());
    setIsEditingNotes(false);
  };

  const handleSelectCategory = (cat: DocumentCategory) => {
    if (document.category === cat) {
      // Unselect
      onUpdateCategory?.(document.id, '' as any);
    } else {
      onUpdateCategory?.(document.id, cat);
    }
  };

  const handleShareHd = () => {
    if (!isPro) {
      Alert.alert(
        'DocScanner Pro Feature',
        'Ultra-HD Archival 300 DPI PDF export is a Pro benefit. Upgrade to export in maximum resolution.',
        [
          { text: 'Maybe Later', style: 'cancel' },
          { text: 'View Pro Plans', onPress: () => onOpenPaywall?.() },
        ]
      );
      return;
    }
    onShare(document, { quality: 'hd' });
  };

  const handleDeletePrompt = () => {
    Alert.alert(
      'Delete Document',
      `Permanently delete "${document.title}" and shred all its files from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: () => {
            onClose();
            onDelete(document);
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
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border, paddingHorizontal: spacing.md }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close viewer"
            onPress={onClose}
            hitSlop={12}
            style={styles.closeBtn}
          >
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ fontWeight: '600' }}>
              Close
            </AppText>
          </Pressable>

          <View style={styles.titleContainer}>
            {isEditingTitle ? (
              <View style={styles.editRow}>
                <TextInput
                  value={titleInput}
                  onChangeText={setTitleInput}
                  autoFocus
                  onSubmitEditing={handleSaveTitle}
                  style={[
                    styles.titleInput,
                    {
                      color: colors.textPrimary,
                      borderColor: colors.primary,
                      backgroundColor: colors.surfaceVariant,
                    },
                  ]}
                  returnKeyType="done"
                />
                <Pressable onPress={handleSaveTitle} style={styles.saveTitleBtn}>
                  <AppText variant="caption" color={colors.primary} style={{ fontWeight: '600' }}>
                    Save
                  </AppText>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => setIsEditingTitle(true)}
                style={styles.titleDisplayRow}
                accessibilityRole="button"
                accessibilityLabel="Tap to rename document"
              >
                <AppText variant="titleSmall" numberOfLines={1} style={styles.titleText}>
                  {document.title}
                </AppText>
                <AppText variant="caption" color={colors.primary} style={styles.editPencil}>
                  (Edit)
                </AppText>
              </Pressable>
            )}
            <AppText variant="caption" color={colors.textMuted}>
              {new Date(document.createdAt).toLocaleDateString()} • {pageUris.length}{' '}
              {pageUris.length === 1 ? 'page' : 'pages'}
            </AppText>
          </View>
        </View>

        {/* Category Tag Chips */}
        <View style={[styles.categoriesBar, { borderBottomColor: colors.border, paddingVertical: spacing.xs }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md }}>
            {DOCUMENT_CATEGORIES.map((cat) => {
              const isSelected = document.category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => handleSelectCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surfaceVariant,
                      borderColor: isSelected ? colors.primary : colors.border,
                      borderRadius: radii.sm,
                      marginRight: spacing.xs,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    color={isSelected ? '#0F172A' : colors.textSecondary}
                    style={{ fontWeight: isSelected ? '700' : '500' }}
                  >
                    {cat}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Page Carousel / Image Preview */}
        <View style={styles.previewContainer}>
          {pageUris.length > 0 ? (
            <FlatList
              data={pageUris}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, index) => `${item}_${index}`}
              onMomentumScrollEnd={(e) => {
                const offsetX = e.nativeEvent.contentOffset.x;
                const pageIndex = Math.round(offsetX / SCREEN_WIDTH);
                setActivePageIndex(pageIndex);
              }}
              renderItem={({ item }) => (
                <View style={[styles.pageSlide, { width: SCREEN_WIDTH }]}>
                  <Image
                    source={{ uri: item }}
                    style={styles.pageImage}
                    resizeMode="contain"
                    accessibilityLabel={`Scanned document page ${activePageIndex + 1}`}
                  />
                </View>
              )}
            />
          ) : (
            <View style={styles.noPreview}>
              <AppText variant="bodyMedium" color={colors.textSecondary}>
                PDF Document Ready
              </AppText>
            </View>
          )}

          {/* Page Counter Badge */}
          {pageUris.length > 1 && (
            <View style={[styles.pageBadge, { backgroundColor: 'rgba(13, 17, 23, 0.85)' }]}>
              <AppText variant="caption" color={colors.textPrimary}>
                {activePageIndex + 1} / {pageUris.length}
              </AppText>
            </View>
          )}
        </View>

        {/* Notes & Annotations Section */}
        <View style={[styles.notesSection, { backgroundColor: colors.surfaceVariant, borderTopColor: colors.border, padding: spacing.sm }]}>
          <View style={styles.notesHeader}>
            <AppText variant="caption" color={colors.textSecondary} style={{ fontWeight: '700' }}>
              PRIVATE NOTES & DETAILS
            </AppText>
            {isEditingNotes ? (
              <Pressable onPress={handleSaveNotes} hitSlop={8}>
                <AppText variant="caption" color={colors.primary} style={{ fontWeight: '700' }}>
                  Save Note
                </AppText>
              </Pressable>
            ) : (
              <Pressable onPress={() => setIsEditingNotes(true)} hitSlop={8}>
                <AppText variant="caption" color={colors.primary} style={{ fontWeight: '600' }}>
                  {document.notes ? 'Edit Note' : '+ Add Note'}
                </AppText>
              </Pressable>
            )}
          </View>

          {isEditingNotes ? (
            <TextInput
              value={notesInput}
              onChangeText={setNotesInput}
              placeholder="Add expense amounts, invoice #, or notes..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={2}
              style={[
                styles.notesInput,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />
          ) : document.notes ? (
            <AppText variant="bodySmall" color={colors.textPrimary} style={{ marginTop: 2 }}>
              {document.notes}
            </AppText>
          ) : (
            <AppText variant="caption" color={colors.textMuted} style={{ marginTop: 2, fontStyle: 'italic' }}>
              No private notes attached to this scan.
            </AppText>
          )}
        </View>

        {/* Bottom Actions Bar */}
        <View style={[styles.footer, { borderTopColor: colors.border, padding: spacing.md }]}>
          <AppButton
            title="Delete"
            variant="outline"
            onPress={handleDeletePrompt}
            style={styles.footerBtn}
          />
          <View style={{ width: spacing.sm }} />
          <AppButton
            title="Share HD (Pro)"
            variant="outline"
            onPress={handleShareHd}
            style={styles.footerBtn}
          />
          <View style={{ width: spacing.sm }} />
          <AppButton
            title="Share PDF"
            variant="primary"
            onPress={() => onShare(document, { quality: 'standard' })}
            style={styles.footerBtn}
          />
        </View>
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
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    paddingLeft: 8,
  },
  titleDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleText: {
    maxWidth: '85%',
  },
  editPencil: {
    marginLeft: 6,
    fontSize: 14,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 15,
  },
  saveTitleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  categoriesBar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  previewContainer: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageSlide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  pageImage: {
    width: '100%',
    height: '100%',
  },
  noPreview: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  notesSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  notesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 6,
    marginTop: 4,
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  footerBtn: {
    flex: 1,
    minHeight: 44,
  },
});
