import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet, Text, View } from "react-native";

interface Props {
  url: string;
  copied: boolean;
  onCopy: () => void;
}

export function ConnectorCard({ url, copied, onCopy }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const list = (key: "claude" | "chatgpt") => t(`ai.connector.${key}`, { returnObjects: true }) as unknown as string[];

  const renderSteps = (title: string, steps: string[]) => (
    <View style={styles.steps}>
      <Text style={styles.stepsTitle}>{title}</Text>
      {Array.isArray(steps) ? steps.map((s, i) => <Text key={i} style={styles.step}>{`${i + 1}. ${s}`}</Text>) : null}
    </View>
  );

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{t("ai.connector.title")}</Text>
      <Text style={styles.muted}>{t("ai.connector.intro")}</Text>
      <View style={styles.addressBox}>
        <Text style={styles.addressLabel}>{t("ai.connector.address")}</Text>
        <Text selectable style={styles.address}>{url}</Text>
      </View>
      <Button
        title={copied ? t("ai.connector.copied") : t("ai.connector.copy")}
        icon={copied ? "checkmark" : "copy-outline"}
        variant="outline"
        style={styles.flat}
        onPress={onCopy}
      />
      {renderSteps(t("ai.connector.claudeTitle"), list("claude"))}
      {renderSteps(t("ai.connector.chatgptTitle"), list("chatgpt"))}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 14 },
    title: { color: colors.text, fontSize: 18, fontWeight: "700" },
    muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    addressBox: { backgroundColor: colors.background, borderRadius: 12, padding: 14, gap: 4 },
    addressLabel: { color: colors.textSecondary, fontSize: 12 },
    address: { color: colors.text, fontSize: 14, fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
    steps: { gap: 6 },
    stepsTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
    step: { color: colors.text, fontSize: 15, lineHeight: 22 },
    flat: { minHeight: 48, shadowOpacity: 0, elevation: 0 },
  });
