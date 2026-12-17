import { BookListItem } from "@components/books/BookListItem";
import { Button } from "@components/ui/Button";
import { CENTERED_COLUMN } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { ApiError } from "@services/ApiClient";
import { BookSummary, BooksService, CommunityBook, MyBooks, ReviewBook } from "@services/BooksService";
import { useStore } from "@store/useStore";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Section = "catalog" | "community" | "mine" | "review";
type Load = "loading" | "ready" | "error";

export default function BooksScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const session = useStore((s) => s.session);

  const [section, setSection] = useState<Section>("catalog");
  const [load, setLoad] = useState<Load>("loading");
  const [catalog, setCatalog] = useState<BookSummary[]>([]);
  const [community, setCommunity] = useState<CommunityBook[]>([]);
  const [mine, setMine] = useState<MyBooks | null>(null);
  const [queue, setQueue] = useState<ReviewBook[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const loggedIn = !!session;
  const goLogin = () => router.push("/(auth)/login");
  const openBook = (id: string) => router.push(`/books/${id}` as never);

  const fetchAll = useCallback(async () => {
    try {
      const [cat, com] = await Promise.all([BooksService.catalog(), BooksService.community()]);
      setCatalog(cat);
      setCommunity(com);
      if (loggedIn) {
        const [my, me] = await Promise.all([BooksService.mine(), BooksService.me()]);
        setMine(my);
        setIsAdmin(me.is_admin);
        setQueue(me.is_admin ? await BooksService.reviewQueue() : []);
      } else {
        setMine(null);
        setIsAdmin(false);
        setQueue([]);
      }
      setLoad("ready");
    } catch (error) {
      console.error("Failed to load books", error);
      setLoad("error");
    }
  }, [loggedIn]);

  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, [fetchAll]),
  );

  const sections: { key: Section; label: string }[] = [
    { key: "catalog", label: t("books.sections.catalog") },
    { key: "community", label: t("books.sections.community") },
    { key: "mine", label: t("books.sections.mine") },
    ...(isAdmin ? [{ key: "review" as Section, label: `${t("books.sections.review")}${queue.length ? ` (${queue.length})` : ""}` }] : []),
  ];

  const run = async (id: string, fn: () => Promise<void>) => {
    if (busyId) return;
    setBusyId(id);
    setRowError(null);
    try {
      await fn();
    } catch (error) {
      if (error instanceof ApiError && error.code === "not_logged_in") goLogin();
      else setRowError(id);
    } finally {
      setBusyId(null);
    }
  };

  const toggleLike = (book: CommunityBook) =>
    loggedIn
      ? run(book.id, async () => {
          const out = await BooksService.toggleLike(book.id);
          setCommunity((list) => list.map((b) => (b.id === book.id ? { ...b, liked: out.liked, likes_count: Math.max(0, b.likes_count + (out.liked ? 1 : -1)) } : b)));
        })
      : goLogin();

  const toggleLibrary = (book: CommunityBook) =>
    loggedIn
      ? run(book.id, async () => {
          const out = book.in_library ? await BooksService.removeFromLibrary(book.id) : await BooksService.addToLibrary(book.id);
          setCommunity((list) => list.map((b) => (b.id === book.id ? { ...b, in_library: out.in_library } : b)));
          setMine(await BooksService.mine());
        })
      : goLogin();

  const decide = (book: ReviewBook, decision: "approve" | "reject") =>
    run(book.id, async () => {
      await BooksService.review(book.id, decision, decision === "reject" ? rejectNote : "");
      setQueue((list) => list.filter((b) => b.id !== book.id));
      setRejecting(null);
      setRejectNote("");
      BooksService.community().then(setCommunity).catch(() => undefined);
    });

  const removeBook = (book: BookSummary) =>
    run(book.id, async () => {
      await BooksService.remove(book.id);
      setConfirmDelete(null);
      setMine(await BooksService.mine());
    });

  const statusLine = (status: string, note?: string | null) => (
    <View style={styles.statusRow}>
      <View style={styles.statusDot} />
      <Text style={styles.statusText}>{t(`books.status.${status}`)}</Text>
      {note ? (
        <Text style={styles.statusNote} numberOfLines={2}>
          · {note}
        </Text>
      ) : null}
    </View>
  );

  const group = (title: string, books: React.ReactNode[]) =>
    books.length ? (
      <View style={styles.group}>
        <Text style={styles.groupTitle}>{title}</Text>
        {books}
      </View>
    ) : null;

  const empty = (text: string, action?: { label: string; onPress: () => void }) => (
    <View style={styles.empty}>
      <Ionicons name="book-outline" size={36} color={colors.textSecondary} />
      <Text style={styles.emptyText}>{text}</Text>
      {action ? <Button title={action.label} variant="outline" style={styles.flat} onPress={action.onPress} /> : null}
    </View>
  );

  const renderCatalog = () => (catalog.length ? <View style={styles.list}>{catalog.map((b) => <BookListItem key={b.id} book={b} onPress={() => openBook(b.id)} />)}</View> : empty(t("books.empty.catalog")));

  const renderCommunity = () =>
    community.length ? (
      <View style={styles.list}>
        {community.map((b) => (
          <BookListItem
            key={b.id}
            book={b}
            onPress={() => openBook(b.id)}
            extra={<Text style={styles.owner}>{t("books.byOwner", { name: b.owner?.full_name ?? t("books.anonymous") })} · ♥ {b.likes_count}</Text>}
            footer={
              <View style={styles.rowButtons}>
                <Button
                  title={b.liked ? t("books.community.liked") : t("books.community.like")}
                  icon={b.liked ? "heart" : "heart-outline"}
                  variant="outline"
                  size="sm"
                  style={styles.smallButton}
                  disabled={busyId === b.id}
                  onPress={() => toggleLike(b)}
                />
                {!b.is_owner ? (
                  <Button
                    title={b.in_library ? t("books.community.added") : t("books.community.add")}
                    icon={b.in_library ? "checkmark-circle-outline" : "add-circle-outline"}
                    variant="outline"
                    size="sm"
                    style={styles.smallButton}
                    disabled={busyId === b.id}
                    onPress={() => toggleLibrary(b)}
                  />
                ) : null}
                {rowError === b.id ? <Text style={styles.errorText}>{t("books.community.actionError")}</Text> : null}
              </View>
            }
          />
        ))}
      </View>
    ) : (
      empty(t("books.empty.community"))
    );

  const renderMine = () => {
    if (!loggedIn || !mine) {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("books.mine.loginTitle")}</Text>
          <Text style={styles.emptyText}>{t("books.mine.loginBody")}</Text>
          <Button title={t("books.login")} style={styles.flat} onPress={goLogin} />
        </View>
      );
    }
    const uploaded = mine.uploaded.map((b) => (
      <BookListItem
        key={b.id}
        book={b}
        onPress={() => openBook(b.id)}
        extra={statusLine(b.status, b.status === "rejected" ? b.review_note : null)}
        footer={
          confirmDelete === b.id ? (
            <View style={styles.confirm} accessibilityLiveRegion="polite">
              <Text style={styles.confirmText}>{rowError === b.id ? t("books.delete.error") : t("books.delete.confirm")}</Text>
              <View style={styles.rowButtons}>
                <Button title={t("books.delete.yes")} variant="danger" size="sm" style={styles.smallButton} disabled={busyId === b.id} onPress={() => removeBook(b)} />
                <Button title={t("books.cancel")} variant="ghost" size="sm" style={styles.smallButton} onPress={() => setConfirmDelete(null)} />
              </View>
            </View>
          ) : (
            <View style={styles.rowButtons}>
              <Button title={t("books.delete.yes")} icon="trash-outline" variant="ghost" size="sm" style={styles.smallButton} accessibilityLabel={t("books.delete.label", { title: b.title })} onPress={() => setConfirmDelete(b.id)} />
            </View>
          )
        }
      />
    ));
    const library = mine.library.map((b) => (
      <BookListItem
        key={b.id}
        book={b}
        onPress={() => (b.available ? openBook(b.id) : undefined)}
        extra={<Text style={styles.owner}>{b.available ? t("books.byOwner", { name: b.owner?.full_name ?? t("books.anonymous") }) : t("books.mine.unavailable")}</Text>}
      />
    ));
    const reading = mine.reading.map((b) => <BookListItem key={b.id} book={b} onPress={() => openBook(b.id)} />);
    return (
      <View style={styles.list}>
        <Button title={t("books.mine.upload")} icon="cloud-upload-outline" style={styles.flat} onPress={() => router.push("/books/upload" as never)} />
        {group(t("books.mine.reading"), reading)}
        {group(t("books.mine.uploaded"), uploaded)}
        {group(t("books.mine.library"), library)}
        {!reading.length && !uploaded.length && !library.length ? empty(t("books.mine.emptyBody"), { label: t("books.mine.goCatalog"), onPress: () => setSection("catalog") }) : null}
      </View>
    );
  };

  const renderReview = () =>
    queue.length ? (
      <View style={styles.list}>
        {queue.map((b) => (
          <BookListItem
            key={b.id}
            book={b}
            onPress={() => openBook(b.id)}
            extra={
              <View style={styles.reviewInfo}>
                {statusLine(b.status)}
                <Text style={styles.owner}>{t("books.review.owner", { email: b.owner.email ?? "—" })}</Text>
                {b.rights_declared_at ? <Text style={styles.owner}>{t("books.review.rights", { date: new Date(b.rights_declared_at).toLocaleDateString(i18n.language) })}</Text> : null}
                {b.reports.length ? (
                  <Text style={styles.owner}>
                    {t("books.review.reports")}: {b.reports.map((r) => t(`books.report.reasons.${r.reason}`) + (r.note ? ` (${r.note})` : "")).join("; ")}
                  </Text>
                ) : null}
              </View>
            }
            footer={
              <View style={styles.reviewActions}>
                {rejecting === b.id ? (
                  <TextInput
                    style={styles.input}
                    value={rejectNote}
                    onChangeText={setRejectNote}
                    placeholder={t("books.review.rejectNote")}
                    placeholderTextColor={colors.textSecondary}
                    maxLength={300}
                    accessibilityLabel={t("books.review.rejectNote")}
                  />
                ) : null}
                <View style={styles.rowButtons}>
                  <Button title={t("books.review.read")} icon="book-outline" variant="outline" size="sm" style={styles.smallButton} onPress={() => openBook(b.id)} />
                  <Button title={t("books.review.approve")} icon="checkmark" size="sm" style={styles.smallButton} disabled={busyId === b.id} onPress={() => decide(b, "approve")} />
                  <Button
                    title={t("books.review.reject")}
                    icon="close"
                    variant={rejecting === b.id ? "danger" : "outline"}
                    size="sm"
                    style={styles.smallButton}
                    disabled={busyId === b.id}
                    onPress={() => (rejecting === b.id ? decide(b, "reject") : (setRejecting(b.id), setRejectNote("")))}
                  />
                </View>
                {rowError === b.id ? <Text style={styles.errorText}>{t("books.review.error")}</Text> : null}
              </View>
            }
          />
        ))}
      </View>
    ) : (
      empty(t("books.empty.review"))
    );

  const renderBody = () => {
    if (load === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.emptyText}>{t("books.loading")}</Text>
        </View>
      );
    }
    if (load === "error") {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("books.loadErrorTitle")}</Text>
          <Text style={styles.emptyText}>{t("books.loadErrorBody")}</Text>
          <Button title={t("books.retry")} style={styles.flat} onPress={() => (setLoad("loading"), fetchAll())} />
        </View>
      );
    }
    return section === "catalog" ? renderCatalog() : section === "community" ? renderCommunity() : section === "mine" ? renderMine() : renderReview();
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/add"))}
              accessibilityRole="button"
              accessibilityLabel={t("books.back")}
              testID="books-back"
            >
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.heroTitle} accessibilityRole="header">
              {t("tabs.books")}
            </Text>
            <Text style={styles.heroSubtitle}>{t("books.subtitle")}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segments} accessibilityRole="tablist">
            {sections.map((s) => (
              <TouchableOpacity
                key={s.key}
                style={[styles.segment, section === s.key && styles.segmentActive]}
                onPress={() => setSection(s.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: section === s.key }}
              >
                <Text style={[styles.segmentText, section === s.key && styles.segmentTextActive]}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {renderBody()}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingHorizontal: 20, paddingBottom: 40 },
    column: { ...CENTERED_COLUMN, gap: 16 },
    header: { gap: 6, paddingTop: 8 },
    backButton: { width: 40, height: 40, marginLeft: -8, alignItems: "center", justifyContent: "center" },
    heroTitle: { color: colors.text, fontSize: 30, fontWeight: "800" },
    heroSubtitle: { color: colors.textSecondary, fontSize: 15, lineHeight: 21 },
    segments: { gap: 8, paddingVertical: 4 },
    segment: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center" },
    segmentActive: { backgroundColor: colors.primary },
    segmentText: { color: colors.text, fontSize: 15, fontWeight: "700" },
    segmentTextActive: { color: colors.white },
    list: { gap: 12 },
    group: { gap: 10, marginTop: 8 },
    groupTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
    owner: { color: colors.textSecondary, fontSize: 13 },
    rowButtons: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
    smallButton: { height: 44, shadowOpacity: 0, elevation: 0 },
    flat: { shadowOpacity: 0, elevation: 0 },
    errorText: { color: colors.error, fontSize: 13 },
    statusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2, flexWrap: "wrap" },
    statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textSecondary },
    statusText: { color: colors.text, fontSize: 13, fontWeight: "700" },
    statusNote: { color: colors.textSecondary, fontSize: 13, flexShrink: 1 },
    confirm: { gap: 8 },
    confirmText: { color: colors.text, fontSize: 14 },
    reviewInfo: { gap: 2 },
    reviewActions: { gap: 8 },
    input: { minHeight: 44, borderRadius: 12, backgroundColor: colors.surfaceMuted, color: colors.text, paddingHorizontal: 12, fontSize: 15 },
    center: { alignItems: "center", gap: 12, paddingVertical: 40 },
    empty: { alignItems: "center", gap: 12, paddingVertical: 40, paddingHorizontal: 12 },
    emptyTitle: { color: colors.text, fontSize: 20, fontWeight: "800", textAlign: "center" },
    emptyText: { color: colors.textSecondary, fontSize: 15, lineHeight: 22, textAlign: "center" },
  });
