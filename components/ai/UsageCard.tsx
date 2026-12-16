import { STORE_BUILD } from "@constants/AppConstants";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { UsageState } from "@hooks/useAiSettings";
import { AI_KINDS, AiStatus } from "@services/AiService";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

interface Props {
  state: UsageState;
  status: AiStatus | null;
  keyProvider: string | null;
  onRetry: () => void;
}

export function UsageCard({ state, status, keyProvider, onRetry }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const renderBody = () => {
    switch (state) {
      case "loading":
        return (
          <View style={styles.center} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.muted}>{t("ai.usage.loading")}</Text>
          </View>
        );
      case "offline":
        return (
          <View style={styles.gap} accessibilityLiveRegion="polite">
            <Text style={styles.muted}>{t("ai.usage.offline")}</Text>
            <Button title={t("ai.usage.retry")} variant="outline" icon="refresh" style={styles.flat} onPress={onRetry} />
          </View>
        );
      case "unavailable":
        return <Text style={styles.muted}>{t("ai.usage.unavailable")}</Text>;
      case "no_session":
        return <Text style={styles.muted}>{t("ai.usage.noSession")}</Text>;
      case "ready":
        if (!status) return null;
        return (
          <View style={styles.gap}>
            {keyProvider ? <Text style={styles.muted}>{t("ai.usage.withKey", { provider: keyProvider })}</Text> : null}
            {AI_KINDS.map((kind) => {
              const row = status.usage[kind];
              if (!row) return null;
              const exhausted = row.used >= row.limit;
              return (
                <View key={kind} style={styles.row}>
                  <Text style={styles.label}>{t(`ai.usage.kinds.${kind}`)}</Text>
                  <View style={styles.value}>
                    {exhausted ? <View style={styles.dot} /> : null}
                    {exhausted ? <Text style={styles.exhausted}>{t("ai.usage.exhausted")}</Text> : null}
                    <Text style={styles.count} accessibilityLabel={t("ai.usage.of", { used: row.used, limit: row.limit })}>
                      {`${row.used} / ${row.limit}`}
                    </Text>
                  </View>
                </View>
              );
            })}
            <View style={styles.row}>
              <Text style={styles.label}>{t("ai.credits.label")}</Text>
              <Text style={styles.count}>{status.credits}</Text>
            </View>
            <Text style={styles.note}>{t("ai.usage.resets")} {(STORE_BUILD ? t("ai.credits.noteStore") : t("ai.credits.note"))}</Text>
          </View>
        );
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{t("ai.usage.title")}</Text>
      {renderBody()}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 14 },
    title: { color: colors.text, fontSize: 18, fontWeight: "700" },
    center: { flexDirection: "row", alignItems: "center", gap: 12 },
    gap: { gap: 12 },
    muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 },
    label: { color: colors.text, fontSize: 15 },
    value: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warning },
    exhausted: { color: colors.warning, fontSize: 13, fontWeight: "600" },
    count: { color: colors.text, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
    note: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
    flat: { minHeight: 48, shadowOpacity: 0, elevation: 0 },
  });
