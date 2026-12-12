import { ConnectorCard } from "@components/ai/ConnectorCard";
import { OwnKeyCard } from "@components/ai/OwnKeyCard";
import { UsageCard } from "@components/ai/UsageCard";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useAiSettings } from "@hooks/useAiSettings";
import { useTheme } from "@hooks/useThemeColor";
import { Stack, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AiUsageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const s = useAiSettings();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/settings"));

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <View style={styles.top}>
            <TouchableOpacity style={styles.back} onPress={goBack} accessibilityRole="button" accessibilityLabel={t("ai.back")}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.heading} accessibilityRole="header">{t("ai.title")}</Text>
          </View>
          <UsageCard
            state={s.usageState}
            status={s.status}
            keyProvider={s.savedKey ? t(`ai.providers.${s.savedKey.provider}`) : null}
            onRetry={s.refresh}
          />
          <OwnKeyCard
            savedKey={s.savedKey}
            keyState={s.keyState}
            rejectReason={s.rejectReason}
            onTest={s.testAndSave}
            onRemove={s.removeKey}
          />
          <ConnectorCard url={s.connectorUrl} copied={s.copied} onCopy={s.copyConnector} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scrollContent: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingVertical: 16 },
    column: { width: "100%", maxWidth: 560, gap: 20 },
    top: { flexDirection: "row", alignItems: "center", gap: 8 },
    back: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: -10 },
    heading: { color: colors.text, fontSize: 24, fontWeight: "700", flexShrink: 1 },
  });
