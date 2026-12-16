import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

export type CommunityReportReason = "inappropriate" | "spam" | "harassment" | "rights" | "other";

const REASONS: { value: CommunityReportReason; key: string }[] = [
  { value: "inappropriate", key: "store.moderation.reasonInappropriate" },
  { value: "spam", key: "store.moderation.reasonSpam" },
  { value: "harassment", key: "store.moderation.reasonHarassment" },
  { value: "rights", key: "store.moderation.reasonRights" },
  { value: "other", key: "store.moderation.reasonOther" },
];

/** Reportar un mazo o una persona de la comunidad. */
export function ReportSheet({
  visible,
  onClose,
  title,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  onSubmit: (reason: CommunityReportReason, note: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [reason, setReason] = useState<CommunityReportReason>("inappropriate");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setNote("");
      setReason("inappropriate");
      setError(null);
      setBusy(false);
    }
  }, [visible]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(reason, note.trim());
      onClose();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(
        code === "own_content"
          ? t("store.moderation.ownContent")
          : code === "not_found"
            ? t("store.moderation.notFound")
            : t("store.moderation.error"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {() => (
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{t("store.moderation.reasonTitle")}</Text>
          {REASONS.map(({ value, key }) => (
            <TouchableOpacity
              key={value}
              style={styles.option}
              onPress={() => setReason(value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: reason === value }}
            >
              <Ionicons
                name={reason === value ? "radio-button-on" : "radio-button-off"}
                size={20}
                color={reason === value ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.optionText, styles.wrap]}>{t(key)}</Text>
            </TouchableOpacity>
          ))}
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder={t("store.moderation.notePlaceholder")}
            placeholderTextColor={colors.textSecondary}
            maxLength={300}
            multiline
            accessibilityLabel={t("store.moderation.notePlaceholder")}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            title={busy ? t("store.moderation.sending") : t("store.moderation.send")}
            disabled={busy}
            loading={busy}
            style={styles.flat}
            onPress={send}
          />
          <Button title={t("books.cancel")} variant="ghost" style={styles.flat} onPress={onClose} />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    sheet: { gap: 12, paddingBottom: 8 },
    title: { color: colors.text, fontSize: 20, fontWeight: "800" },
    body: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 6 },
    optionText: { color: colors.text, fontSize: 16, flexShrink: 1 },
    wrap: { flex: 1 },
    error: { color: colors.error, fontSize: 14 },
    flat: { shadowOpacity: 0, elevation: 0 },
    input: {
      minHeight: 72,
      borderRadius: 12,
      backgroundColor: colors.surfaceMuted,
      color: colors.text,
      padding: 12,
      fontSize: 15,
      textAlignVertical: "top",
    },
  });
