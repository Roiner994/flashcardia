import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface PracticeItemProps {
  text: string;
  phonetic: string | null;
  isWord: boolean;
  onListen: () => void;
  onListenSlow: () => void;
  disabled?: boolean;
}

export const PracticeItem = ({
  text,
  phonetic,
  isWord,
  onListen,
  onListenSlow,
  disabled,
}: PracticeItemProps) => {
  const { t } = useTranslation();
  // Cards store the phonetic with or without slashes; normalize so it never shows "//aɪl//".
  const ipa = phonetic?.trim().replace(/^[/\[]+|[/\]]+$/g, "").trim();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Text style={styles.kind}>
        {isWord ? t("practice.kindWord") : t("practice.kindPhrase")}
      </Text>
      <Text style={[styles.text, !isWord && styles.textPhrase]} accessibilityRole="header">
        {text}
      </Text>
      {ipa ? <Text style={styles.phonetic}>/{ipa}/</Text> : null}

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.listenButton, disabled && styles.disabled]}
          onPress={onListen}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t("practice.listenLabel")}
        >
          <Ionicons name="volume-high" size={20} color={colors.text} />
          <Text style={styles.listenText}>{t("practice.listen")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.listenButton, disabled && styles.disabled]}
          onPress={onListenSlow}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t("practice.listenSlowLabel")}
        >
          <Ionicons name="volume-low" size={20} color={colors.text} />
          <Text style={styles.listenText}>{t("practice.listenSlow")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 28,
      paddingHorizontal: 20,
      width: "100%",
    },
    kind: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 12,
    },
    text: {
      color: colors.text,
      fontSize: 36,
      fontWeight: "700",
      textAlign: "center",
      lineHeight: 44,
    },
    textPhrase: {
      fontSize: 24,
      lineHeight: 32,
      fontWeight: "600",
    },
    phonetic: {
      color: colors.textSecondary,
      fontSize: 16,
      fontStyle: "italic",
      marginTop: 8,
    },
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: 12,
      marginTop: 24,
    },
    listenButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 48,
      minWidth: 120,
      paddingHorizontal: 20,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    listenText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "600",
    },
    disabled: {
      opacity: 0.5,
    },
  });
