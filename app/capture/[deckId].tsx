import { CapturedText } from "@components/capture/CapturedText";
import { SuggestionRow } from "@components/capture/SuggestionRow";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { CaptureErrorCode, usePhotoCapture } from "@hooks/usePhotoCapture";
import { useTheme } from "@hooks/useThemeColor";
import { useGoLogin } from "@hooks/useGoLogin";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ERROR_KEYS: Record<CaptureErrorCode, string> = {
  no_text: "noText",
  too_large: "tooLarge",
  network: "network",
  daily_limit: "dailyLimit",
  user_key_failed: "unknown",
  not_logged_in: "notLoggedIn",
  unknown: "unknown",
};

export default function CaptureScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const s = usePhotoCapture(deckId);

  const goBack = () => router.back();
  const goLogin = useGoLogin();
  const goDeck = () => (router.canGoBack() ? router.back() : router.replace(`/deck/${deckId}` as never));
  const readText = async () => {
    const id = await s.saveReading();
    if (id) router.push(`/reading/view/${id}` as never);
  };

  const renderMessage = (
    title: string,
    body: string,
    actions: { label: string; onPress: () => void; outline?: boolean; icon?: keyof typeof Ionicons.glyphMap }[]
  ) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.messageBody}>{body}</Text>
      <View style={styles.messageActions}>
        {actions.map((a) => (
          <Button
            key={a.label}
            title={a.label}
            icon={a.icon}
            variant={a.outline ? "outline" : "primary"}
            style={styles.flatButton}
            onPress={a.onPress}
          />
        ))}
      </View>
    </View>
  );

  const readTextButton = (outline: boolean) => (
    <Button
      title={s.savingReading ? t("capture.savingReading") : t("capture.readText")}
      icon="book-outline"
      variant={outline ? "outline" : "primary"}
      style={styles.flatButton}
      loading={s.savingReading}
      disabled={s.savingReading}
      onPress={readText}
    />
  );

  const renderBody = () => {
    if (!s.hasSession) {
      return renderMessage(t("capture.noSessionTitle"), t("capture.noSessionBody"), [
        { label: t("capture.goLogin"), onPress: goLogin },
        { label: t("capture.back"), onPress: goBack, outline: true },
      ]);
    }

    if (s.stage === "analyzing") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.centerText}>{t("capture.analyzing")}</Text>
        </View>
      );
    }

    if (s.stage === "error" && s.errorCode) {
      const key = ERROR_KEYS[s.errorCode];
      const actions: { label: string; onPress: () => void; outline?: boolean; icon?: keyof typeof Ionicons.glyphMap }[] = [];
      if (s.errorCode === "not_logged_in") {
        actions.push({ label: t("capture.goLogin"), onPress: goLogin });
      } else if (s.errorCode === "network" && s.photo) {
        actions.push({ label: t("capture.retry"), icon: "refresh", onPress: s.retrySame });
      }
      if (s.errorCode === "daily_limit" || s.errorCode === "user_key_failed") {
        actions.push({
          label: t(s.errorCode === "daily_limit" ? "ai.limit.cta" : "ai.keyFailed.cta"),
          onPress: () => router.push("/ai-usage" as never),
        });
      }
      if (s.errorCode !== "daily_limit" && s.errorCode !== "not_logged_in" && s.errorCode !== "user_key_failed") {
        actions.push({
          label: t("capture.chooseAnother"),
          icon: "image-outline",
          onPress: s.pickFromLibrary,
          outline: actions.length > 0,
        });
      }
      actions.push({ label: t("capture.back"), onPress: goBack, outline: true });
      return (
        <View accessibilityLiveRegion="assertive">
          {s.errorCode === "user_key_failed"
            ? renderMessage(t("ai.keyFailed.title"), t("ai.keyFailed.body"), actions)
            : renderMessage(
                t(`capture.errors.${key}.title`),
                s.errorCode === "daily_limit"
                  ? `${t(`capture.errors.${key}.body`)}\n${t("ai.limit.hint")}`
                  : t(`capture.errors.${key}.body`),
                actions
              )}
        </View>
      );
    }

    if (s.stage === "result") {
      return (
        <View style={styles.stack}>
          <CapturedText photoUri={s.photo?.uri ?? null} text={s.text} />
          {s.suggestions.length === 0 ? (
            <View style={styles.emptyBox} accessibilityLiveRegion="polite">
              <Text style={styles.emptyTitle} accessibilityRole="header">{t("capture.noNewWordsTitle")}</Text>
              <Text style={styles.messageBody}>{t("capture.noNewWordsBody")}</Text>
            </View>
          ) : (
            <View style={styles.listBlock}>
              <Text style={styles.sectionTitle} accessibilityRole="header">{t("capture.suggestionsTitle")}</Text>
              <View style={styles.hintRow}>
                <Text style={styles.hint}>{t("capture.suggestionsHint")}</Text>
                <TouchableOpacity
                  style={styles.allToggle}
                  onPress={() => s.setAll(s.selectedCount === 0)}
                  accessibilityRole="button"
                >
                  <Text style={styles.allToggleText}>
                    {s.selectedCount === 0 ? t("capture.checkAll") : t("capture.uncheckAll")}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.list}>
                {s.suggestions.map((item, i) => (
                  <View key={item.word} style={i > 0 ? styles.divider : undefined}>
                    <SuggestionRow
                      word={item.word}
                      meaning={item.spanish_meaning}
                      sentence={item.sentence}
                      checked={item.checked}
                      onToggle={() => s.toggle(item.word)}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}
          <View style={styles.actions}>
            {s.suggestions.length > 0 ? (
              <Button
                title={t("capture.addN", { count: s.selectedCount })}
                icon="add"
                style={styles.flatButton}
                disabled={s.selectedCount === 0}
                onPress={s.addSelected}
              />
            ) : null}
            {s.text.trim() ? readTextButton(true) : null}
            {s.readingError ? (
              <Text style={styles.errorText} accessibilityLiveRegion="polite">{t("capture.readingError")}</Text>
            ) : null}
            <Button title={t("capture.anotherPhoto")} icon="image-outline" variant="ghost" onPress={s.reset} />
          </View>
        </View>
      );
    }

    if (s.stage === "adding") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.centerText}>
            {t("capture.adding", { done: Math.min(s.progress.done + 1, s.progress.total), total: s.progress.total })}
          </Text>
        </View>
      );
    }

    if (s.stage === "done") {
      const count = s.addedWords.length;
      return (
        <View style={styles.stack}>
          <View style={styles.doneHeader} accessibilityLiveRegion="polite">
            <Ionicons
              name={count > 0 ? "checkmark-circle-outline" : "alert-circle-outline"}
              size={44}
              color={count > 0 ? colors.success : colors.error}
            />
            <Text style={styles.messageTitle} accessibilityRole="header">
              {count > 0 ? t("capture.doneTitle", { count, deck: s.deckTitle }) : t("capture.doneNone")}
            </Text>
          </View>
          {s.failedWords.length > 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.sectionTitle}>{t("capture.failedTitle", { count: s.failedWords.length })}</Text>
              <Text style={styles.messageBody}>{s.failedWords.map((w) => w.word).join(", ")}</Text>
              <Button
                title={t("capture.retryFailed")}
                icon="refresh"
                style={styles.flatButton}
                onPress={s.retryFailed}
              />
            </View>
          ) : null}
          <View style={styles.actions}>
            <Button title={t("capture.viewDeck")} icon="albums-outline" style={styles.flatButton} onPress={goDeck} />
            <Button
              title={t("capture.anotherPhoto")}
              icon="image-outline"
              variant="outline"
              style={styles.flatButton}
              onPress={s.reset}
            />
            {s.text.trim() ? readTextButton(true) : null}
            {s.readingError ? (
              <Text style={styles.errorText} accessibilityLiveRegion="polite">{t("capture.readingError")}</Text>
            ) : null}
          </View>
        </View>
      );
    }

    // idle
    return (
      <View style={styles.message}>
        <View style={styles.heroIcon}>
          <Ionicons name="camera-outline" size={36} color={colors.primary} />
        </View>
        <Text style={styles.messageTitle} accessibilityRole="header">{t("capture.title")}</Text>
        <Text style={styles.messageBody}>{t("capture.intro")}</Text>
        {s.cameraDenied ? (
          <View style={styles.emptyBox} accessibilityLiveRegion="polite">
            <Text style={styles.sectionTitle}>{t("capture.cameraDeniedTitle")}</Text>
            <Text style={styles.messageBody}>{t("capture.cameraDeniedBody")}</Text>
          </View>
        ) : null}
        <View style={styles.messageActions}>
          <Button
            title={t("capture.pickPhoto")}
            icon="image-outline"
            style={styles.flatButton}
            onPress={s.pickFromLibrary}
          />
          {Platform.OS !== "web" ? (
            <Button
              title={t("capture.takePhoto")}
              icon="camera-outline"
              variant="outline"
              style={styles.flatButton}
              onPress={s.takePhoto}
            />
          ) : null}
        </View>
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
          accessibilityLabel={t("capture.close")}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t("capture.title")}
        </Text>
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
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    headerTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
      textAlign: "center",
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 40,
    },
    column: { width: "100%", maxWidth: 560 },
    stack: { gap: 20 },
    center: {
      alignItems: "center",
      justifyContent: "center",
      gap: 14,
      paddingVertical: 60,
    },
    centerText: { color: colors.textSecondary, fontSize: 16 },
    message: { gap: 12, paddingTop: 40 },
    messageTitle: { color: colors.text, fontSize: 24, fontWeight: "800" },
    messageBody: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    messageActions: { gap: 12, marginTop: 12 },
    heroIcon: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    flatButton: { shadowOpacity: 0, elevation: 0 },
    actions: { gap: 12 },
    listBlock: { gap: 6 },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
    hintRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 6 },
    hint: { color: colors.textSecondary, fontSize: 14, flexShrink: 1 },
    allToggle: { minHeight: 44, justifyContent: "center" },
    allToggleText: { color: colors.primary, fontSize: 14, fontWeight: "600" },
    list: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
    emptyBox: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 10,
    },
    emptyTitle: { color: colors.text, fontSize: 18, fontWeight: "700" },
    doneHeader: { alignItems: "flex-start", gap: 10, paddingTop: 32 },
    errorText: { color: colors.error, fontSize: 14 },
  });
