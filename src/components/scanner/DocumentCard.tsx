import React from 'react';
import { View, Image, StyleSheet, Pressable } from 'react-native';
import { useTheme } from '../../tokens';
import { ScannedDocument } from '../../types/document';
import { AppText } from '../common/AppText';
import { AppButton } from '../common/AppButton';

export interface DocumentCardProps {
  document: ScannedDocument;
  onPress: () => void;
  onShare: () => void;
  onDelete: () => void;
}

export const DocumentCard: React.FC<DocumentCardProps> = ({
  document,
  onPress,
  onShare,
  onDelete,
}) => {
  const { colors, spacing, radii, elevations } = useTheme();
  const firstPageUri = document.pages[0]?.imageUri;

  const formattedDate = new Date(document.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Document ${document.title}, ${document.pageCount} ${document.pageCount === 1 ? 'page' : 'pages'}, created on ${formattedDate}`}
      accessibilityHint="Tap to view or share this document"
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderRadius: radii.lg,
          padding: spacing.md,
          marginBottom: spacing.md,
          ...elevations[2],
        },
      ]}
      android_ripple={{ color: colors.ripple }}
    >
      <View style={styles.contentRow}>
        {Boolean(firstPageUri) && (
          <Image
            source={{ uri: firstPageUri }}
            style={[styles.thumbnail, { borderRadius: radii.sm, backgroundColor: colors.surfaceVariant }]}
            resizeMode="cover"
            accessible={true}
            accessibilityLabel={`Thumbnail for ${document.title}`}
          />
        )}

        <View style={styles.metaCol}>
          <View style={styles.titleRow}>
            <AppText variant="titleSmall" numberOfLines={1} style={{ flex: 1 }}>
              {document.title}
            </AppText>
            {Boolean(document.category) && (
              <View style={[styles.categoryBadge, { backgroundColor: colors.surfaceVariant, borderColor: colors.border }]}>
                <AppText variant="caption" color={colors.primary} style={{ fontSize: 10, fontWeight: '700' }}>
                  {document.category?.toUpperCase()}
                </AppText>
              </View>
            )}
          </View>

          <AppText variant="caption" color={colors.textSecondary} style={{ marginTop: 2 }}>
            {formattedDate} • {document.pageCount} {document.pageCount === 1 ? 'page' : 'pages'}
          </AppText>

          {Boolean(document.notes) && (
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={{ marginTop: 2, fontStyle: 'italic' }}>
              "{document.notes}"
            </AppText>
          )}

          {document.syncStatus === 'synced' && (
            <View style={[styles.syncBadge, { backgroundColor: colors.surfaceVariant }]}>
              <AppText variant="caption" color={colors.success} style={{ fontSize: 10 }}>
                ● Synced with Web
              </AppText>
            </View>
          )}

          <View style={styles.actionRow}>
            <AppButton
              title="Share PDF"
              variant="outline"
              onPress={onShare}
              style={styles.actionBtn}
              textStyle={{ fontSize: 12 }}
            />
            <AppButton
              title="Delete"
              variant="text"
              onPress={onDelete}
              style={{ ...styles.actionBtn, marginLeft: spacing.sm }}
              textStyle={{ fontSize: 12, color: colors.error }}
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbnail: {
    width: 60,
    height: 80,
    marginRight: 12,
  },
  metaCol: {
    flex: 1,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    marginLeft: 6,
  },
  syncBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  actionBtn: {
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
});
