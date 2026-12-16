import { ReadingQuiz } from "@components/reading/ReadingQuiz";
import { ReadingText } from "@components/reading/ReadingText";
import { WordSheet } from "@components/reading/WordSheet";
import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useReader } from "@hooks/useReader";
import { useTheme } from "@hooks/useThemeColor";
import { useGoLogin } from "@hooks/useGoLogin";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useStore } from "@store/useStore";
import React, { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { readingId } = useLocalSearchParams<{ readingId: string }>();
  const r = useReader(readingId);
  const setLastOpened = useStore((st) => st.setLastOpened);
  const readingTitle = r.reading?.title;

  useEffect(() => {
    if (!readingTitle) return;
    setLastOpened({
      kind: "reading",
      title: readingTitle,
      href: `/reading/view/${readingId}`,
      at: new Date().toISOString(),
    });
  }, [readingTitle, readingId, setLastOpened]);

  const goBack = () => router.back();
  const goLogin = useGoLogin();

  const renderMessage = (title: string, body: string, actions: { label: string; onPress: () => void; outline?: boolean }[]) => (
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

  const renderBody = () => {
    if (r.loadState === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("reading.reader.loading")}</Text>
        </View>
      );
    }
    if (r.loadState === "error") {
      return renderMessage(t("reading.loadErrorTitle"), t("reading.loadErrorBody"), [
        { label: t("reading.retry"), onPress: r.reload },
        { label: t("reading.back"), onPress: goBack, outline: true },
      ]);
    }
    if (r.loadState === "not_found" || !r.reading) {
      return renderMessage(t("reading.reader.notFoundTitle"), t("reading.reader.notFoundBody"), [
        { label: t("reading.back"), onPress: goBack },
      ]);
    }

    const reading = r.reading;
    const meta = [
      t(`reading.source.${reading.source}`),
      reading.level ? t("reading.levelTag", { level: reading.level }) : null,
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <View style={styles.article}>
        <View style={styles.titleBlock}>
          <Text style={styles.title} accessibilityRole="header">
            {reading.title}
          </Text>
          <Text style={styles.meta}>{meta}</Text>
        </View>

        <View style={styles.toolbar}>
          <Button
            title={r.listening ? t("reading.reader.stop") : t("reading.reader.listen")}
            icon={r.listening ? "stop-circle-outline" : "volume-high-outline"}
            variant={r.listening ? "secondary" : "outline"}
            size="sm"
            style={styles.toolButton}
            onPress={r.toggleListen}
            accessibilityLabel={r.listening ? t("reading.reader.stopLabel") : t("reading.reader.listenLabel")}
          />
          <Button
            title={t("reading.reader.slow")}
            icon="speedometer-outline"
            variant={r.slow ? "secondary" : "ghost"}
            size="sm"
            style={styles.toolButton}
            onPress={r.toggleSlow}
            accessibilityLabel={r.slow ? t("reading.reader.slowOn") : t("reading.reader.slowLabel")}
            accessibilityState={{ selected: r.slow }}
          />
        </View>
        <Text style={styles.hint}>
          {t("reading.reader.hint")} {t("reading.reader.legend")}
        </Text>

        <ReadingText
          paragraphs={r.paragraphs}
          selectedKey={r.selection?.key ?? null}
          isHighlighted={r.isHighlighted}
          phrases={r.highlightPhrases}
          isReadingWord={r.isReadingWord}
          onSelect={r.selectWord}
        />

        {reading.questions.length > 0 ? <ReadingQuiz questions={reading.questions} /> : null}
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
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t("reading.reader.title")}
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

      <AnimatedBottomSheet visible={!!r.selection} onClose={r.closeSheet}>
        {() =>
          r.selection ? (
            <WordSheet
              word={r.selection.word}
              phase={r.lookupPhase}
              definition={r.definition}
              errorCode={r.lookupError}
              inDeck={r.inDeck}
              addState={r.addState}
              needsDeckPick={r.needsDeckPick}
              decks={r.decks}
              deckId={r.deckId}
              onPickDeck={r.pickDeck}
              onListen={() => r.speakWord(r.definition?.word ?? r.selection?.word ?? "")}
              onAdd={r.addToDeck}
              onRetry={r.retryLookup}
              onLogin={goLogin}
              onOpenAi={() => {
                r.closeSheet();
                router.push("/ai-usage" as never);
              }}
              onClose={r.closeSheet}
            />
          ) : (
            <View />
          )
        }
      </AnimatedBottomSheet>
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
    scrollContent: {
      flexGrow: 1,
      alignItems: "center",
      paddingHorizontal: 20,
      paddingBottom: 60,
    },
    column: {
      width: "100%",
      maxWidth: 680,
    },
    article: {
      gap: 16,
      paddingTop: 8,
    },
    titleBlock: {
      gap: 6,
    },
    title: {
      color: colors.text,
      fontSize: 28,
      fontWeight: "800",
      lineHeight: 34,
    },
    meta: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    toolbar: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    toolButton: {
      height: 44,
      shadowOpacity: 0,
      elevation: 0,
    },
    hint: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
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
