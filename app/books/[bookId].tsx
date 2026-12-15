import { BookCover } from "@components/books/BookCover";
import { DeckPickerSheet, ReportSheet, ShareSheet } from "@components/books/BookSheets";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { ApiError } from "@services/ApiClient";
import { BookDetail, BooksService, bookCoverUrl, readingMinutes, ReportReason } from "@services/BooksService";
import { DataService } from "@services/DataService";
import { useStore } from "@store/useStore";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Load = "loading" | "ready" | "not_found" | "error";

export default function BookScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const session = useStore((s) => s.session);
  const decks = useStore((s) => s.decks);
  const loadDecks = useStore((s) => s.loadDecks);

  const [load, setLoad] = useState<Load>("loading");
  const [book, setBook] = useState<BookDetail | null>(null);
  const [deckSheet, setDeckSheet] = useState(false);
  const [deckBusy, setDeckBusy] = useState(false);
  const [deckError, setDeckError] = useState(false);
  const [shareSheet, setShareSheet] = useState(false);
  const [reportSheet, setReportSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [reported, setReported] = useState(false);

  const fetchBook = useCallback(async () => {
    try {
      setBook(await BooksService.get(bookId));
      setLoad("ready");
    } catch (e) {
      setLoad(e instanceof ApiError && e.code === "not_found" ? "not_found" : "error");
    }
  }, [bookId]);

  // Al volver del lector, el progreso se refresca.
  useFocusEffect(
    useCallback(() => {
      fetchBook();
      if (session) loadDecks().catch(() => undefined);
    }, [fetchBook, loadDecks, session]),
  );

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/books" as never));
  const goLogin = () => router.push("/(auth)/login");
  const openChapter = (n: number) => router.push(`/books/read/${bookId}/${n}` as never);

  const act = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError && e.code === "not_logged_in") goLogin();
      else setError(true);
    } finally {
      setBusy(false);
    }
  };

  const pickDeck = async (id: string | null) => {
    if (!book) return;
    setDeckBusy(true);
    setDeckError(false);
    try {
      const target = id ?? (await newDeckId(book.title));
      const out = await BooksService.setDeck(book.id, target);
      setBook({ ...book, deck: out.deck });
      loadDecks().catch(() => undefined);
      setDeckSheet(false);
    } catch (e) {
      console.error("Failed to set book deck", e);
      setDeckError(true);
    } finally {
      setDeckBusy(false);
    }
  };
  const newDeckId = async (title: string) => {
    const name = `Libro: ${title}`.slice(0, 80);
    const existing = useStore.getState().decks.find((d) => d.title === name);
    return (existing ?? (await DataService.createDeck(name))).id;
  };

  const renderMessage = (title: string, body: string, retry?: boolean) => (
    <View style={styles.message}>
      <Text style={styles.messageTitle} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.body}>{body}</Text>
      {retry ? <Button title={t("books.retry")} style={styles.flat} onPress={fetchBook} /> : null}
      <Button title={t("books.back")} variant="outline" style={styles.flat} onPress={goBack} />
    </View>
  );

  const renderActions = (b: BookDetail) => {
    const community = b.origin === "user" && !b.is_owner;
    return (
      <View style={styles.actions}>
        {!session ? (
          <Button title={t("books.loginToRead")} icon="log-in-outline" style={styles.flat} onPress={goLogin} />
        ) : (
          <Button
            title={b.progress ? t("books.continue", { n: b.progress.chapter_idx + 1 }) : t("books.start")}
            icon="book-outline"
            style={styles.flat}
            onPress={() => openChapter(b.progress?.chapter_idx ?? 0)}
          />
        )}

        {community ? (
          <View style={styles.rowButtons}>
            <Button
              title={b.liked ? t("books.community.liked") : t("books.community.like")}
              icon={b.liked ? "heart" : "heart-outline"}
              variant="outline"
              size="sm"
              style={styles.smallButton}
              disabled={busy}
              onPress={() => (session ? act(async () => { const r = await BooksService.toggleLike(b.id); setBook((cur) => (cur ? { ...cur, liked: r.liked, likes_count: Math.max(0, cur.likes_count + (r.liked ? 1 : -1)) } : cur)); }) : goLogin())}
            />
            <Button
              title={b.in_library ? t("books.community.remove") : t("books.community.add")}
              icon={b.in_library ? "checkmark-circle-outline" : "add-circle-outline"}
              variant="outline"
              size="sm"
              style={styles.smallButton}
              disabled={busy}
              onPress={() => (session ? act(async () => { const r = b.in_library ? await BooksService.removeFromLibrary(b.id) : await BooksService.addToLibrary(b.id); setBook((cur) => (cur ? { ...cur, in_library: r.in_library } : cur)); }) : goLogin())}
            />
            <Button title={t("books.community.report")} icon="flag-outline" variant="ghost" size="sm" style={styles.smallButton} onPress={() => (session ? setReportSheet(true) : goLogin())} />
          </View>
        ) : null}

        {b.is_owner && b.origin === "user" ? (
          <View style={styles.block}>
            <Text style={styles.statusLine}>
              {b.status === "pending_review" ? t("books.share.pending") : b.status === "approved" ? t("books.share.published") : t(`books.status.${b.status}`)}
            </Text>
            {b.status === "rejected" && b.review_note ? <Text style={styles.body}>{b.review_note}</Text> : null}
            {b.status === "private" || b.status === "rejected" ? (
              <Button title={t("books.share.button")} icon="share-social-outline" variant="outline" style={styles.flat} onPress={() => setShareSheet(true)} />
            ) : b.status === "pending_review" || b.status === "approved" ? (
              <Button
                title={t("books.share.unshare")}
                variant="outline"
                style={styles.flat}
                disabled={busy}
                onPress={() => act(async () => { await BooksService.unshare(b.id); await fetchBook(); })}
              />
            ) : null}
          </View>
        ) : null}
        {error ? <Text style={styles.errorText}>{t("books.community.actionError")}</Text> : null}
        {reported ? <Text style={styles.statusLine}>{t("books.report.thanks")}</Text> : null}
      </View>
    );
  };

  const renderBook = (b: BookDetail) => {
    const meta = [
      b.level ? t("books.levelTag", { level: b.level }) : null,
      t("books.chapters", { count: b.chapter_count }),
      t("books.minutes", { n: readingMinutes(b.char_count) }),
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <View style={styles.article}>
        <View style={styles.hero}>
          <BookCover title={b.title} tone={b.cover} level={b.level} size="lg" imageUrl={bookCoverUrl(b)} />
          <View style={styles.heroInfo}>
            <Text style={styles.title} accessibilityRole="header">
              {b.title}
            </Text>
            {b.author ? <Text style={styles.author}>{b.author}</Text> : null}
            {b.owner ? <Text style={styles.meta}>{t("books.byOwner", { name: b.owner.full_name ?? t("books.anonymous") })}</Text> : null}
            <Text style={styles.meta}>{meta}</Text>
          </View>
        </View>

        {b.description ? <Text style={styles.body}>{b.description}</Text> : null}
        {renderActions(b)}

        {session ? (
          <View style={styles.deckRow}>
            <Ionicons name="albums-outline" size={20} color={colors.textSecondary} />
            <View style={styles.deckInfo}>
              <Text style={styles.label}>{t("books.deck.label")}</Text>
              <Text style={styles.deckName} numberOfLines={1}>
                {b.deck?.title ?? t("books.deck.none")}
              </Text>
            </View>
            {b.deck ? (
              <TouchableOpacity onPress={() => setDeckSheet(true)} accessibilityRole="button" accessibilityLabel={t("books.deck.change")} style={styles.changeButton}>
                <Text style={styles.changeText}>{t("books.deck.change")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>{t("books.chapters", { count: b.chapter_count })}</Text>
        <View style={styles.chapterList}>
          {b.chapters.map((c) => {
            const current = b.progress?.chapter_idx === c.idx;
            return (
              <TouchableOpacity
                key={c.idx}
                style={styles.chapterRow}
                onPress={() => (session ? openChapter(c.idx) : goLogin())}
                accessibilityRole="button"
                accessibilityLabel={`${t("books.chapterN", { n: c.idx + 1 })}: ${c.title}`}
              >
                <Text style={styles.chapterNum}>{c.idx + 1}</Text>
                <Text style={styles.chapterTitle} numberOfLines={2}>
                  {c.title}
                </Text>
                {current ? <View style={styles.dot} accessibilityLabel={t("books.continue", { n: c.idx + 1 })} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={goBack} accessibilityRole="button" accessibilityLabel={t("books.back")}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {book?.title ?? t("books.title")}
        </Text>
        <View style={styles.iconButton} />
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          {load === "loading" ? (
            <View style={styles.center} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.body}>{t("books.loading")}</Text>
            </View>
          ) : load === "not_found" ? (
            renderMessage(t("books.notFoundTitle"), t("books.notFoundBody"))
          ) : load === "error" || !book ? (
            renderMessage(t("books.loadErrorTitle"), t("books.loadErrorBody"), true)
          ) : (
            renderBook(book)
          )}
        </View>
      </ScrollView>

      <DeckPickerSheet
        visible={deckSheet}
        onClose={() => setDeckSheet(false)}
        decks={decks}
        currentId={book?.deck?.id ?? null}
        bookTitle={book?.title ?? ""}
        busy={deckBusy}
        error={deckError}
        onPick={(id) => pickDeck(id)}
        onPickNew={() => pickDeck(null)}
      />
      <ShareSheet
        visible={shareSheet}
        onClose={() => setShareSheet(false)}
        busy={busy}
        error={error}
        onConfirm={() =>
          act(async () => {
            await BooksService.share(bookId);
            setShareSheet(false);
            await fetchBook();
          })
        }
      />
      <ReportSheet
        visible={reportSheet}
        onClose={() => setReportSheet(false)}
        busy={busy}
        error={error}
        onSend={(reason: ReportReason, note: string) =>
          act(async () => {
            await BooksService.report(bookId, reason, note);
            setReportSheet(false);
            setReported(true);
            setTimeout(goBack, 1200);
          })
        }
      />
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
    article: { gap: 18, paddingTop: 8 },
    hero: { flexDirection: "row", gap: 18, alignItems: "flex-end", flexWrap: "wrap" },
    heroInfo: { flex: 1, minWidth: 180, gap: 6 },
    title: { color: colors.text, fontSize: 28, fontWeight: "800", lineHeight: 34 },
    author: { color: colors.textSecondary, fontSize: 16 },
    meta: { color: colors.textSecondary, fontSize: 14 },
    body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    actions: { gap: 12 },
    block: { gap: 10 },
    rowButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    smallButton: { height: 44, shadowOpacity: 0, elevation: 0 },
    statusLine: { color: colors.text, fontSize: 15, fontWeight: "600" },
    errorText: { color: colors.error, fontSize: 14 },
    flat: { shadowOpacity: 0, elevation: 0 },
    deckRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderRadius: 14, padding: 14 },
    deckInfo: { flex: 1, gap: 2 },
    label: { color: colors.textSecondary, fontSize: 12, fontWeight: "700" },
    deckName: { color: colors.text, fontSize: 15, fontWeight: "600" },
    changeButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
    changeText: { color: colors.primary, fontSize: 15, fontWeight: "700" },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: 4 },
    chapterList: { backgroundColor: colors.surface, borderRadius: 14, overflow: "hidden" },
    chapterRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14, minHeight: 52, paddingVertical: 8 },
    chapterNum: { color: colors.textSecondary, fontSize: 14, fontWeight: "700", width: 24, textAlign: "right" },
    chapterTitle: { flex: 1, color: colors.text, fontSize: 15 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
    center: { alignItems: "center", gap: 12, paddingVertical: 40 },
    message: { gap: 12, paddingTop: 40 },
    messageTitle: { color: colors.text, fontSize: 24, fontWeight: "800" },
  });
