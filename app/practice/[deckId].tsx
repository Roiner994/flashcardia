import { PracticeItem } from "@components/practice/PracticeItem";
import { PracticeSummary } from "@components/practice/PracticeSummary";
import { RecordButton } from "@components/practice/RecordButton";
import { WordResult } from "@components/practice/WordResult";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { MAX_RECORD_MS, PracticeErrorCode, usePronunciationSession } from "@hooks/usePronunciationSession";
import { useTheme } from "@hooks/useThemeColor";
import { useGoLogin } from "@hooks/useGoLogin";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ERROR_KEYS: Record<PracticeErrorCode, string> = {
  permission: "permission",
  recorder: "recorder",
  no_speech: "noSpeech",
  network: "network",
  daily_limit: "dailyLimit",
  user_key_failed: "unknown",
  too_long: "tooLong",
  not_logged_in: "notLoggedIn",
  unknown: "unknown",
};

export default function PracticeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { deckId, cardId } = useLocalSearchParams<{ deckId: string; cardId?: string }>();

  const s = usePronunciationSession(deckId, cardId);

  const goBack = () => router.back();
  const goLogin = useGoLogin();

  const renderMessage = (
    title: string,
    body: string,
    actions: { label: string; onPress: () => void; outline?: boolean }[]
  ) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.messageBody}>{body}</Text>
      <View style={styles.messageActions}>
        {actions.map((a) => (
          <Button
            key={a.label}
            title={a.label}
            variant={a.outline ? "outline" : "primary"}
            style={styles.flatButton}
            onPress={a.onPress}
          />
        ))}
      </View>
    </View>
  );

  const renderBody = () => {
    if (s.loadState === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("practice.loading")}</Text>
        </View>
      );
    }
    if (s.loadState === "no_session") {
      return renderMessage(t("practice.noSessionTitle"), t("practice.noSessionBody"), [
        { label: t("practice.goLogin"), onPress: goLogin },
        { label: t("practice.back"), onPress: goBack, outline: true },
      ]);
    }
    if (s.loadState === "empty" || !s.item) {
      return renderMessage(t("practice.emptyTitle"), t("practice.emptyBody"), [
        { label: t("practice.back"), onPress: goBack },
      ]);
    }
    if (s.finished) {
      return (
        <PracticeSummary
          summary={s.summary}
          onPracticeAgain={s.practiceAgain}
          onDone={goBack}
        />
      );
    }

    const busy = s.phase === "recording" || s.phase === "evaluating";
    const errKey = s.errorCode ? ERROR_KEYS[s.errorCode] : null;

    return (
      <View style={styles.stack}>
        <PracticeItem
          text={s.item.text}
          phonetic={s.item.phonetic}
          isWord={s.item.isWord}
          onListen={() => s.listen(false)}
          onListenSlow={() => s.listen(true)}
          disabled={busy}
        />

        {s.phase === "evaluating" ? (
          <View style={styles.center} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.centerText}>{t("practice.evaluating")}</Text>
          </View>
        ) : null}

        {s.phase === "result" && s.result ? (
          <>
            <WordResult result={s.result} />
            <View style={styles.actionsRow}>
              <Button
                title={t("practice.retry")}
                icon="refresh"
                variant="outline"
                style={[styles.flatButton, styles.actionButton]}
                onPress={s.retry}
              />
              <Button
                title={s.isLast ? t("practice.seeSummary") : t("practice.next")}
                icon="arrow-forward"
                iconPosition="right"
                style={[styles.flatButton, styles.actionButton]}
                onPress={s.next}
              />
            </View>
          </>
        ) : null}

        {s.phase === "error" && errKey ? (
          <View style={styles.errorBox} accessibilityLiveRegion="assertive">
            <View style={styles.errorHeader}>
              <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
              <Text style={styles.errorTitle}>{s.errorCode === "user_key_failed" ? t("ai.keyFailed.title") : t(`practice.errors.${errKey}.title`)}</Text>
            </View>
            <Text style={styles.errorBody}>{s.errorCode === "user_key_failed" ? t("ai.keyFailed.body") : t(`practice.errors.${errKey}.body`)}</Text>
            <View style={styles.actionsRow}>
              {s.errorCode === "not_logged_in" ? (
                <Button
                  title={t("practice.goLogin")}
                  style={[styles.flatButton, styles.actionButton]}
                  onPress={goLogin}
                />
              ) : s.canResend ? (
                <Button
                  title={t("practice.resend")}
                  icon="refresh"
                  style={[styles.flatButton, styles.actionButton]}
                  onPress={s.resend}
                />
              ) : s.errorCode === "daily_limit" || s.errorCode === "user_key_failed" ? (
                <Button
                  title={t(s.errorCode === "daily_limit" ? "ai.limit.cta" : "ai.keyFailed.cta")}
                  style={[styles.flatButton, styles.actionButton]}
                  onPress={() => router.push("/ai-usage" as never)}
                />
              ) : (
                <Button
                  title={t("practice.tryAgain")}
                  icon="mic"
                  style={[styles.flatButton, styles.actionButton]}
                  onPress={s.retry}
                />
              )}
              <Button
                title={s.isLast ? t("practice.seeSummary") : t("practice.skip")}
                variant="outline"
                style={[styles.flatButton, styles.actionButton]}
                onPress={s.next}
              />
            </View>
          </View>
        ) : null}

        {s.phase === "idle" || s.phase === "recording" ? (
          <View style={styles.recordArea}>
            <RecordButton
              recording={s.phase === "recording"}
              elapsedMs={s.elapsedMs}
              maxMs={MAX_RECORD_MS}
              onStart={s.startRecording}
              onStop={s.stopRecording}
            />
            {s.phase === "idle" ? (
              <Button
                title={s.isLast ? t("practice.seeSummary") : t("practice.skip")}
                variant="ghost"
                size="sm"
                onPress={s.next}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const showProgress = s.loadState === "ready" && !s.finished && s.item;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel={t("practice.close")}
        >
          <Ionicons name="close" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t("practice.title")}
        </Text>
        <Text style={styles.progress}>
          {showProgress ? t("practice.progress", { current: s.index + 1, total: s.total }) : ""}
        </Text>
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
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: "700",
      textAlign: "center",
    },
    progress: {
      minWidth: 44,
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: "600",
      textAlign: "right",
      paddingRight: 8,
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 40,
    },
    column: {
      width: "100%",
      maxWidth: 560,
    },
    stack: {
      gap: 20,
      alignItems: "center",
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
    recordArea: {
      alignItems: "center",
      gap: 8,
      paddingTop: 12,
    },
    actionsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      width: "100%",
    },
    actionButton: {
      flexGrow: 1,
      flexBasis: 140,
    },
    flatButton: {
      shadowOpacity: 0,
      elevation: 0,
    },
    errorBox: {
      width: "100%",
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 12,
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
