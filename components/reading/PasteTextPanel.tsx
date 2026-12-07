import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { MAX_PASTE, MIN_PASTE } from "@hooks/useReadingList";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, View } from "react-native";

interface Props {
  saving: boolean;
  onSave: (title: string, body: string) => void;
}

export function PasteTextPanel({ saving, onSave }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const length = body.trim().length;
  const tooShort = length < MIN_PASTE;

  return (
    <View style={styles.panel}>
      <Text style={styles.label}>{t("reading.pasteTitleLabel")}</Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        editable={!saving}
        placeholder={t("reading.pasteTitlePlaceholder")}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={t("reading.pasteTitleLabel")}
      />
      <Text style={styles.label}>{t("reading.pasteBodyLabel")}</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={body}
        onChangeText={setBody}
        maxLength={MAX_PASTE}
        editable={!saving}
        multiline
        textAlignVertical="top"
        placeholder={t("reading.pasteBodyPlaceholder")}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={t("reading.pasteBodyLabel")}
      />
      <Text style={styles.hint}>
        {length > 0 && tooShort
          ? t("reading.pasteTooShort", { min: MIN_PASTE })
          : t("reading.pasteCount", { count: body.length, max: MAX_PASTE })}
      </Text>
      <Button
        title={t("reading.pasteSave")}
        icon="book-outline"
        disabled={tooShort}
        loading={saving}
        style={styles.flat}
        onPress={() => onSave(title, body)}
      />
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    panel: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    label: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      marginTop: 4,
    },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      color: colors.text,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
    },
    multiline: {
      minHeight: 160,
      lineHeight: 24,
    },
    hint: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    flat: {
      marginTop: 6,
      shadowOpacity: 0,
      elevation: 0,
    },
  });
