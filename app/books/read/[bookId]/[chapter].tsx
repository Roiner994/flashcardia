import { ReadingText } from "@components/reading/ReadingText";
import { WordSheet } from "@components/reading/WordSheet";
import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useBookReader } from "@hooks/useBookReader";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function BookReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { bookId, chapter } = useLocalSearchParams<{ bookId: string; chapter: string }>();
  const chapterIdx = Math.max(0, parseInt(chapter ?? "0", 10) || 0);
  const r = useBookReader(bookId, chapterIdx);

  // Hoy › «Seguir donde quedaste»: el libro en curso, en este capítulo.
  const setLastOpened = useStore((st) => st.setLastOpened);
  const bookTitle = r.book?.title;
  useEffect(() => {
    if (!bookTitle) return;
    setLastOpened({ kind: "book", title: bookTitle, href: `/books/read/${bookId}/${chapterIdx}`, at: new Date().toISOString() });
  }, [bookTitle, bookId, chapterIdx, setLastOpened]);

  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>(null);
  const viewHeight = useRef(0);
  const contentHeight = useRef(0);
  const restored = useRef<string | null>(null);

  const toBook = () => router.replace(`/books/${bookId}` as never);
  const goBack = () => (router.canGoBack() ? router.back() : toBook());
  const goLogin = () => router.push("/(auth)/login");
  const goChapter = (n: number) => router.replace(`/books/read/${bookId}/${n}` as never);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      r.reportScroll(e.nativeEvent.contentOffset.y, e.nativeEvent.contentSize.height, e.nativeEvent.layoutMeasurement.height);
    },
    [r],
  );

  // Vuelve a la posición donde lo dejaste, una sola vez por capítulo.
  const onContentSizeChange = (_w: number, h: number) => {
    contentHeight.current = h;
    const key = `${bookId}:${chapterIdx}`;
    if (r.loadState === "ready" && restored.current !== key && h > viewHeight.current + 50) {
      restored.current = key;
      if (r.initialPosition > 0) scrollRef.current?.scrollTo({ y: r.initialPosition * (h - viewHeight.current), animated: false });
    }
  };

  const renderMessage = (title: string, body: string, actions: { label: string; onPress: () => void; outline?: boolean }[]) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.messageBody}>{body}</Text>
      <View style={styles.messageActions}>
        {actions.map((a) => (
          <Button key={a.label} title={a.label} variant={a.outline ? "outline" : "primary"} style={styles.flat} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );

  const renderBody = () => {
    if (r.loadState === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("books.reader.loading")}</Text>
        </View>
      );
    }
    if (r.loadState === "not_logged_in") {
      return renderMessage(t("books.reader.loginTitle"), t("books.reader.loginBody"), [
        { label: t("books.login"), onPress: goLogin },
        { label: t("books.back"), onPress: goBack, outline: true },
      ]);
    }
    if (r.loadState === "error") {
      return renderMessage(t("books.loadErrorTitle"), t("books.loadErrorBody"), [
        { label: t("books.retry"), onPress: r.reload },
        { label: t("books.back"), onPress: goBack, outline: true },
      ]);
    }
    if (r.loadState === "not_found" || !r.book || !r.chapter) {
      return renderMessage(t("books.notFoundTitle"), t("books.notFoundBody"), [{ label: t("books.back"), onPress: goBack }]);
    }
    const total = r.book.chapter_count;
    const last = chapterIdx >= total - 1;
    return (
      <View style={styles.article}>
        <View style={styles.titleBlock}>
          <Text style={styles.meta}>
            {r.book.title} · {t("books.reader.chapterOf", { n: chapterIdx + 1, total })}
          </Text>
          <Text style={styles.title} accessibilityRole="header">
            {r.chapter.title}
          </Text>
        </View>

        <View style={styles.toolbar}>
          <Button
            title={r.listening ? t("books.reader.stop") : t("books.reader.listen")}
            icon={r.listening ? "stop-circle-outline" : "volume-high-outline"}
            variant={r.listening ? "secondary" : "outline"}
            size="sm"
            style={styles.toolButton}
            onPress={r.toggleListen}
            accessibilityLabel={r.listening ? t("books.reader.stopLabel") : t("books.reader.listenLabel")}
          />
          <Button
            title={t("books.reader.slow")}
            icon="speedometer-outline"
            variant={r.slow ? "secondary" : "ghost"}
            size="sm"
            style={styles.toolButton}
            onPress={r.toggleSlow}
            accessibilityLabel={r.slow ? t("books.reader.slowOn") : t("books.reader.slowLabel")}
            accessibilityState={{ selected: r.slow }}
          />
        </View>
        <Text style={styles.hint}>{t("books.reader.hint")}</Text>

        <ReadingText
          paragraphs={r.paragraphs}
          selectedKey={r.selection?.key ?? null}
          isHighlighted={r.isHighlighted}
          phrases={r.highlightPhrases}
          isReadingWord={r.isReadingWord}
          onSelect={r.selectWord}
        />

        {last ? (
          <View style={styles.finished}>
            <Ionicons name="checkmark-circle-outline" size={28} color={colors.success} />
            <Text style={styles.finishedTitle}>{t("books.reader.finished")}</Text>
            <Text style={styles.messageBody}>{t("books.reader.finishedBody")}</Text>
          </View>
        ) : null}

        <View style={styles.pager}>
          <Button
            title={t("books.reader.prev")}
            icon="chevron-back"
            variant="outline"
            style={[styles.flat, styles.pagerButton, chapterIdx === 0 && styles.hidden]}
            disabled={chapterIdx === 0}
            onPress={() => goChapter(chapterIdx - 1)}
          />
          {last ? (
            <Button title={t("books.reader.toBook")} style={[styles.flat, styles.pagerButton]} onPress={toBook} />
          ) : (
            <Button
              title={t("books.reader.next")}
              icon="chevron-forward"
              iconPosition="right"
              style={[styles.flat, styles.pagerButton]}
              onPress={() => goChapter(chapterIdx + 1)}
            />
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={toBook} accessibilityRole="button" accessibilityLabel={t("books.back")}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {r.book?.title ?? t("books.title")}
        </Text>
        <View style={styles.iconButton} />
      </View>
      <ScrollView
        ref={scrollRef as never}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={200}
        onScroll={onScroll}
        onLayout={(e) => {
          viewHeight.current = e.nativeEvent.layout.height;
        }}
        onContentSizeChange={onContentSizeChange}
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
              newDeckLabel={t("books.deck.newDeck", { title: r.book?.title ?? "" })}
              onPickNewDeck={r.pickNewDeck}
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
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8 },
    iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    headerTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "700", textAlign: "center" },
    scrollContent: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingBottom: 60 },
    column: { width: "100%", maxWidth: 680 },
    article: { gap: 16, paddingTop: 8 },
    titleBlock: { gap: 6 },
    title: { color: colors.text, fontSize: 28, fontWeight: "800", lineHeight: 34 },
    meta: { color: colors.textSecondary, fontSize: 14 },
    toolbar: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    toolButton: { height: 44, shadowOpacity: 0, elevation: 0 },
    hint: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    flat: { shadowOpacity: 0, elevation: 0 },
    center: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 40 },
    centerText: { color: colors.textSecondary, fontSize: 15 },
    message: { gap: 12, paddingTop: 40 },
    messageTitle: { color: colors.text, fontSize: 24, fontWeight: "800" },
    messageBody: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    messageActions: { gap: 12, marginTop: 12 },
    finished: { alignItems: "center", gap: 6, paddingVertical: 20 },
    finishedTitle: { color: colors.text, fontSize: 20, fontWeight: "800" },
    pager: { flexDirection: "row", gap: 12, marginTop: 8 },
    pagerButton: { flex: 1 },
    hidden: { opacity: 0 },
  });
