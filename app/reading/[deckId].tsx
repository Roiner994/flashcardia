import { LimitReachedActions } from "@components/ai/LimitReachedActions";
import { NewReadingPanel } from "@components/reading/NewReadingPanel";
import { PasteTextPanel } from "@components/reading/PasteTextPanel";
import { ReadingListItem } from "@components/reading/ReadingListItem";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { CreateErrorCode, useReadingList } from "@hooks/useReadingList";
import { useTheme } from "@hooks/useThemeColor";
import { useGoLogin } from "@hooks/useGoLogin";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ERROR_KEYS: Record<CreateErrorCode, string> = {
  daily_limit: "dailyLimit",
  user_key_failed: "unknown",
  network: "network",
  not_logged_in: "notLoggedIn",
  unknown: "unknown",
};

type Panel = "new" | "paste" | null;

export default function ReadingListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const s = useReadingList(deckId);
  const [panel, setPanel] = useState<Panel>(null);

  const goBack = () => router.back();
  const goLogin = useGoLogin();
  const openReading = (id: string) => router.push(`/reading/view/${id}` as never);

  const togglePanel = (next: Exclude<Panel, null>) => {
    s.dismissError();
    setPanel((current) => (current === next ? null : next));
  };

  const renderMessage = (
    title: string,
    body: string,
    actions: { label: string; onPress: () => void; outline?: boolean }[]
  ) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.messageBody}>{body}</Text>
      <View style={styles.messageActions}>
        {actions.map((a) => (
          <Button
            key={a.label}
            title={a.label}
            variant={a.outline ? "outline" : "primary"}
            style={styles.flat}
            onPress={a.onPress}
          />
        ))}
      </View>
    </View>
  );

  const renderCreateStatus = () => {
    if (s.phase === "creating") {
      return (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>
              {panel === "paste" ? t("reading.pasteSave") + "…" : t("reading.creating")}
            </Text>
            {panel !== "paste" ? <Text style={styles.statusHint}>{t("reading.creatingHint")}</Text> : null}
          </View>
        </View>
      );
    }
    if (s.phase === "error") {
      const keyFailed = s.errorCode === "user_key_failed";
      const key = s.errorCode ? ERROR_KEYS[s.errorCode] : null;
      const title = keyFailed ? t("ai.keyFailed.title") : key ? t(`reading.errors.${key}.title`) : t("reading.errors.unknown.title");
      const body = keyFailed ? t("ai.keyFailed.body") : key ? t(`reading.errors.${key}.body`) : t("reading.saveError");
      return (
        <View style={styles.errorBox} accessibilityLiveRegion="assertive">
          <View style={styles.errorHeader}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
            <Text style={styles.errorTitle}>{title}</Text>
          </View>
          <Text style={styles.errorBody}>{body}</Text>
          {s.errorCode === "not_logged_in" ? (
            <Button title={t("reading.goLogin")} style={styles.flat} onPress={goLogin} />
          ) : keyFailed ? (
            <LimitReachedActions kind="key" />
          ) : s.errorCode !== "daily_limit" ? (
            <Button title={t("reading.retry")} icon="refresh" style={styles.flat} onPress={s.retryCreate} />
          ) : (
            <LimitReachedActions kind="limit" />
          )}
        </View>
      );
    }
    return null;
  };

  const renderList = () => {
    if (s.readings.length === 0) {
      return (
        <View style={styles.empty}>
          <Ionicons name="book-outline" size={36} color={colors.textSecondary} />
          <Text style={styles.emptyTitle} accessibilityRole="header">
            {t("reading.emptyTitle")}
          </Text>
          <Text style={styles.emptyBody}>{t("reading.emptyBody")}</Text>
        </View>
      );
    }
    return (
      <View style={styles.list}>
        {s.readings.map((reading) => (
          <ReadingListItem
            key={reading.id}
            reading={reading}
            confirming={s.pendingDelete === reading.id}
            deleteFailed={s.pendingDelete === reading.id && s.deleteFailed}
            onOpen={() => openReading(reading.id)}
            onAskDelete={() => s.askDelete(reading.id)}
            onCancelDelete={() => s.askDelete(null)}
            onConfirmDelete={s.confirmDelete}
          />
        ))}
      </View>
    );
  };

  const renderBody = () => {
    if (s.loadState === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("reading.loading")}</Text>
        </View>
      );
    }
    if (s.loadState === "no_session") {
      return renderMessage(t("reading.noSessionTitle"), t("reading.noSessionBody"), [
        { label: t("reading.goLogin"), onPress: goLogin },
        { label: t("reading.back"), onPress: goBack, outline: true },
      ]);
    }
    if (s.loadState === "error") {
      return renderMessage(t("reading.loadErrorTitle"), t("reading.loadErrorBody"), [
        { label: t("reading.retry"), onPress: s.reload },
        { label: t("reading.back"), onPress: goBack, outline: true },
      ]);
    }

    const creating = s.phase === "creating";
    return (
      <View style={styles.stack}>
        <View style={styles.actionsRow}>
          <Button
            title={t("reading.newReading")}
            icon="sparkles-outline"
            variant={panel === "new" ? "secondary" : "primary"}
            style={[styles.flat, styles.actionButton]}
            disabled={creating}
            onPress={() => togglePanel("new")}
            accessibilityState={{ expanded: panel === "new" }}
          />
          <Button
            title={t("reading.pasteText")}
            icon="clipboard-outline"
            variant={panel === "paste" ? "secondary" : "outline"}
            style={[styles.flat, styles.actionButton]}
            disabled={creating}
            onPress={() => togglePanel("paste")}
            accessibilityState={{ expanded: panel === "paste" }}
          />
        </View>

        {panel === "new" ? (
          <NewReadingPanel
            level={s.level}
            onLevel={s.setLevel}
            cardCount={s.cardCount}
            wordsToUse={s.wordsToUse}
            creating={creating}
            onCreate={(topic) => s.generate(topic, openReading)}
          />
        ) : null}
        {panel === "paste" ? (
          <PasteTextPanel saving={creating} onSave={(title, body) => s.paste(title, body, openReading)} />
        ) : null}
        {renderCreateStatus()}

        {renderList()}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel={t("reading.back")}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {t("reading.title")}
          </Text>
          {s.deckTitle ? (
            <Text style={styles.headerSub} numberOfLines={1}>
              {s.deckTitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.iconButton} />
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>{renderBody()}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    headerText: {
      flex: 1,
      alignItems: "center",
    },
    headerTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    headerSub: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 40,
    },
    column: {
      width: "100%",
      maxWidth: 640,
    },
    stack: {
      gap: 16,
    },
    actionsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    actionButton: {
      flexGrow: 1,
      flexBasis: 160,
    },
    flat: {
      shadowOpacity: 0,
      elevation: 0,
    },
    center: {
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      paddingVertical: 40,
    },
    centerText: {
      color: colors.textSecondary,
      fontSize: 15,
    },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
    },
    statusText: {
      flex: 1,
      gap: 2,
    },
    statusTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "700",
    },
    statusHint: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    errorBox: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    errorHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    errorTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
    },
    errorBody: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
    },
    list: {
      gap: 12,
    },
    empty: {
      alignItems: "center",
      gap: 8,
      paddingVertical: 32,
      paddingHorizontal: 12,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "700",
      textAlign: "center",
    },
    emptyBody: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
      textAlign: "center",
    },
    message: {
      gap: 12,
      paddingTop: 40,
    },
    messageTitle: {
      color: colors.text,
      fontSize: 24,
      fontWeight: "800",
    },
    messageBody: {
      color: colors.textSecondary,
      fontSize: 16,
      lineHeight: 24,
    },
    messageActions: {
      gap: 12,
      marginTop: 12,
    },
  });
