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
} from 'react-native';
import { ScannedDocument } from '../../types/document';
import { useTheme } from '../../tokens';
import { AppText } from '../common/AppText';
import { AppButton } from '../common/AppButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface DocumentViewerModalProps {
  visible: boolean;
  document: ScannedDocument | null;
  onClose: () => void;
  onRename: (documentId: string, newTitle: string) => void;
  onShare: (document: ScannedDocument) => void;
  onDelete: (document: ScannedDocument) => void;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  visible,
  document,
  onClose,
  onRename,
  onShare,
  onDelete,
}) => {
  const { colors, spacing, radii } = useTheme();
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');

  useEffect(() => {
    if (document) {
      setTitleInput(document.title);
      setActivePageIndex(0);
      setIsEditingTitle(false);
    }
  }, [document]);

  if (!document) {
    return null;
  }

  const pageUris = document.pages && document.pages.length > 0
    ? document.pages.map((p) => p.imageUri)
    : [];

  const handleSaveTitle = () => {
    const trimmed = titleInput.trim();
    if (trimmed && trimmed !== document.title) {
      onRename(document.id, trimmed);
    }
    setIsEditingTitle(false);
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
            <AppText variant="bodySmall" color={colors.textSecondary} style={{ fontWeight: '600' }}>Close</AppText>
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
              {new Date(document.createdAt).toLocaleDateString()} • {pageUris.length} {pageUris.length === 1 ? 'page' : 'pages'}
            </AppText>
          </View>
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

        {/* Bottom Actions Bar */}
        <View style={[styles.footer, { borderTopColor: colors.border, padding: spacing.md }]}>
          <AppButton
            title="Delete"
            variant="danger"
            onPress={handleDeletePrompt}
            style={styles.footerBtn}
          />
          <View style={{ width: spacing.md }} />
          <AppButton
            title="Share PDF"
            variant="primary"
            onPress={() => onShare(document)}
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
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
    bottom: 20,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  footerBtn: {
    flex: 1,
    minHeight: 48,
  },
});
