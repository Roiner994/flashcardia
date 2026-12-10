import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { Reading } from "@services/ReadingsRepo";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  reading: Reading;
  confirming: boolean;
  deleteFailed: boolean;
  onOpen: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}

export function ReadingListItem({
  reading,
  confirming,
  deleteFailed,
  onOpen,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: Props) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const date = new Date(reading.created_at).toLocaleDateString(i18n.language, {
    day: "numeric",
    month: "short",
  });
  const meta = [
    t(`reading.source.${reading.source}`),
    reading.level ? t("reading.levelTag", { level: reading.level }) : null,
    date,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.main}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={t("reading.openReading", { title: reading.title })}
        >
          <Text style={styles.title} numberOfLines={2}>
            {reading.title}
          </Text>
          <Text style={styles.meta} numberOfLines={2}>
            {meta}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onAskDelete}
          accessibilityRole="button"
          accessibilityLabel={t("reading.deleteLabel", { title: reading.title })}
        >
          <Ionicons name="trash-outline" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      {confirming ? (
        <View style={styles.confirm} accessibilityLiveRegion="polite">
          <Text style={styles.confirmText}>
            {deleteFailed ? t("reading.deleteError") : t("reading.deleteConfirm")}
          </Text>
          <View style={styles.confirmActions}>
            <Button
              title={t("reading.deleteCancel")}
              variant="outline"
              size="sm"
              style={styles.confirmButton}
              onPress={onCancelDelete}
            />
            <Button
              title={t("reading.delete")}
              variant="danger"
              size="sm"
              style={styles.confirmButton}
              onPress={onConfirmDelete}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    main: {
      flex: 1,
      minHeight: 56,
      justifyContent: "center",
      paddingVertical: 6,
      gap: 4,
    },
    title: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    meta: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    confirm: {
      gap: 10,
      paddingVertical: 10,
    },
    confirmText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
    },
    confirmActions: {
      flexDirection: "row",
      gap: 10,
    },
    confirmButton: {
      flex: 1,
      height: 44,
      shadowOpacity: 0,
      elevation: 0,
    },
  });
