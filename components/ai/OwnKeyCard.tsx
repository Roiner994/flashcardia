import { Button } from "@components/ui/Button";
import { Input } from "@components/ui/Input";
import { Colors } from "@constants/Colors";
import { KeyState, RejectReason } from "@hooks/useAiSettings";
import { useTheme } from "@hooks/useThemeColor";
import { AiKey, AiProvider } from "@lib/aiKey";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const SITES: Record<AiProvider, string> = {
  groq: "https://console.groq.com/keys",
  gemini: "https://aistudio.google.com/apikey",
};
const PROVIDERS: AiProvider[] = ["groq", "gemini"];

interface Props {
  savedKey: AiKey | null;
  keyState: KeyState;
  rejectReason: RejectReason | null;
  onTest: (provider: AiProvider, key: string) => void;
  onRemove: () => void;
}

export function OwnKeyCard({ savedKey, keyState, rejectReason, onTest, onRemove }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [provider, setProvider] = useState<AiProvider>(savedKey?.provider ?? "groq");
  const [value, setValue] = useState("");
  const name = (p: AiProvider) => t(`ai.providers.${p}`);
  const steps = t(`ai.own.steps.${provider}`, { returnObjects: true }) as unknown as string[];
  const hasSaved = !!savedKey && (keyState === "saved" || keyState === "saved_untested");

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{t("ai.own.title")}</Text>
      <Text style={styles.muted}>{t("ai.own.intro")}</Text>

      {hasSaved && savedKey ? (
        <View style={styles.gap} accessibilityLiveRegion="polite">
          <View style={styles.statusRow}>
            <View style={styles.dot} />
            <Text style={styles.status}>{t("ai.own.saved", { provider: name(savedKey.provider) })}</Text>
          </View>
          <Text style={styles.masked}>{`••••${savedKey.key.slice(-4)}`}</Text>
          {keyState === "saved_untested" ? <Text style={styles.muted}>{t("ai.own.savedUntested")}</Text> : null}
          {savedKey.provider === "gemini" ? <Text style={styles.muted}>{t("ai.own.geminiNote")}</Text> : null}
          <Button title={t("ai.own.remove")} variant="outline" style={styles.flat} onPress={onRemove} />
        </View>
      ) : (
        <View style={styles.gap}>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {PROVIDERS.map((p) => (
              <TouchableOpacity
                key={p}
                style={[styles.option, provider === p && styles.optionOn]}
                onPress={() => setProvider(p)}
                accessibilityRole="radio"
                accessibilityState={{ selected: provider === p }}
              >
                <Text style={[styles.optionText, provider === p && styles.optionTextOn]}>{name(p)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.steps}>
            {Array.isArray(steps)
              ? steps.map((step, i) => (
                  <Text key={i} style={styles.step}>{`${i + 1}. ${step}`}</Text>
                ))
              : null}
          </View>
          <Button
            title={t("ai.own.openSite", { provider: name(provider) })}
            variant="ghost"
            icon="open-outline"
            style={styles.flat}
            onPress={() => Linking.openURL(SITES[provider])}
          />
          <Input
            placeholder={t("ai.own.placeholder")}
            value={value}
            onChangeText={setValue}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            error={keyState === "rejected" && rejectReason ? t(`ai.own.errors.${rejectReason}`, { provider: name(provider) }) : undefined}
            accessibilityLabel={t("ai.own.placeholder")}
          />
          <Button
            title={t("ai.own.save")}
            loading={keyState === "checking"}
            disabled={keyState === "checking"}
            style={styles.flat}
            onPress={() => onTest(provider, value)}
          />
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, gap: 14 },
    title: { color: colors.text, fontSize: 18, fontWeight: "700" },
    muted: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    gap: { gap: 12 },
    segment: { flexDirection: "row", backgroundColor: colors.background, borderRadius: 12, padding: 4, gap: 4 },
    option: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 9 },
    // surfaceMuted llega con la identidad nueva; mientras no esté, se usa surface.
    optionOn: { backgroundColor: (colors as { surfaceMuted?: string }).surfaceMuted ?? colors.surface },
    optionText: { color: colors.textSecondary, fontSize: 15 },
    optionTextOn: { color: colors.text, fontWeight: "700" },
    steps: { gap: 6 },
    step: { color: colors.text, fontSize: 15, lineHeight: 22 },
    statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
    status: { color: colors.text, fontSize: 15, fontWeight: "600", flexShrink: 1 },
    masked: { color: colors.textSecondary, fontSize: 15, fontVariant: ["tabular-nums"], letterSpacing: 1 },
    flat: { minHeight: 48, shadowOpacity: 0, elevation: 0 },
  });
