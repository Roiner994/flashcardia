import { Button } from "@components/ui/Button";
import { Input } from "@components/ui/Input";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { parseBook, ParsedBook } from "@lib/books/parseBook";
import { BookParseFailure } from "@lib/books/splitText";
import { ApiError } from "@services/ApiClient";
import { BookLevel, BooksService } from "@services/BooksService";
import { useStore } from "@store/useStore";
import * as DocumentPicker from "expo-document-picker";
import { Stack, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Image, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Phase = "idle" | "reading" | "preview" | "uploading" | "error";
const LEVELS: BookLevel[] = ["A2", "B1", "B2"];

// Código del error → clave de books.upload.errors.*
const errorKey = (error: unknown): string => {
  if (error instanceof BookParseFailure) return error.code;
  if (error instanceof ApiError) {
    if (error.message === "book_limit" || error.message === "too_long" || error.message === "too_large") return error.message;
    if (error.code === "network") return "network";
    if (error.code === "too_large") return "too_large";
  }
  return "unknown";
};

export default function UploadBookScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const session = useStore((s) => s.session);

  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedBook | null>(null);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [level, setLevel] = useState<BookLevel | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/books" as never));
  const goLogin = () => router.push("/(auth)/login");

  const pick = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/epub+zip", "text/plain", "application/pdf"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPhase("reading");
      const book = await parseBook({
        name: asset.name,
        size: asset.size ?? 0,
        bytes: async () => {
          if (Platform.OS === "web" && asset.file) return new Uint8Array(await asset.file.arrayBuffer());
          return new Uint8Array(await (await fetch(asset.uri)).arrayBuffer());
        },
      });
      setParsed(book);
      setTitle(book.title);
      setAuthor(book.author);
      setLevel(null);
      setPhase("preview");
    } catch (e) {
      console.error("Failed to read book file", e);
      setError(errorKey(e));
      setPhase("error");
    }
  };

  const save = async () => {
    if (!parsed || !title.trim() || phase === "uploading") return;
    setPhase("uploading");
    setError(null);
    try {
      const out = await BooksService.upload({ title: title.trim(), author: author.trim(), level, source_format: parsed.format, chapters: parsed.chapters, ...(parsed.cover ? { cover_image: parsed.cover } : {}) });
      router.replace(`/books/${out.id}` as never);
    } catch (e) {
      console.error("Failed to upload book", e);
      if (e instanceof ApiError && e.code === "not_logged_in") return goLogin();
      setError(errorKey(e));
      setPhase("preview");
    }
  };

  const renderBody = () => {
    if (!session) {
      return (
        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("books.upload.loginTitle")}
          </Text>
          <Text style={styles.body}>{t("books.upload.loginBody")}</Text>
          <Button title={t("books.login")} style={styles.flat} onPress={goLogin} />
        </View>
      );
    }
    if (phase === "reading" || phase === "uploading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.body}>{phase === "reading" ? t("books.upload.reading") : t("books.upload.uploading")}</Text>
        </View>
      );
    }
    if (phase === "preview" && parsed) {
      return (
        <View style={styles.block}>
          <Input label={t("books.upload.bookTitle")} value={title} onChangeText={setTitle} maxLength={120} />
          <Input label={t("books.upload.author")} value={author} onChangeText={setAuthor} maxLength={120} />
          <Text style={styles.label}>{t("books.upload.level")}</Text>
          <View style={styles.chips}>
            {LEVELS.map((lv) => (
              <TouchableOpacity
                key={lv}
                style={[styles.chip, level === lv && styles.chipActive]}
                onPress={() => setLevel(level === lv ? null : lv)}
                accessibilityRole="button"
                accessibilityState={{ selected: level === lv }}
                accessibilityLabel={t("books.levelTag", { level: lv })}
              >
                <Text style={[styles.chipText, level === lv && styles.chipTextActive]}>{lv}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {parsed.cover ? (
            <Image
              source={{ uri: `data:image/${parsed.cover.startsWith("iVBOR") ? "png" : "jpeg"};base64,${parsed.cover}` }}
              style={styles.coverPreview}
              resizeMode="cover"
              accessibilityLabel={t("books.upload.coverFound")}
            />
          ) : null}
          <Text style={styles.heading}>{t("books.chapters", { count: parsed.chapters.length })}</Text>
          <View style={styles.list}>
            {parsed.chapters.slice(0, 5).map((c, i) => (
              <Text key={i} style={styles.chapterLine} numberOfLines={1}>
                {i + 1}. {c.title}
              </Text>
            ))}
            {parsed.chapters.length > 5 ? <Text style={styles.chapterLine}>…</Text> : null}
          </View>
          {error ? <Text style={styles.errorText}>{t(`books.upload.errors.${error}`)}</Text> : null}
          <Button title={t("books.upload.save")} disabled={!title.trim()} style={styles.flat} onPress={save} />
          <Button title={t("books.upload.pickAnother")} variant="outline" style={styles.flat} onPress={pick} />
        </View>
      );
    }
    return (
      <View style={styles.block}>
        <Text style={styles.body}>{t("books.upload.intro")}</Text>
        {phase === "error" && error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="assertive">
            <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
            <Text style={styles.errorBoxText}>{t(`books.upload.errors.${error}`)}</Text>
          </View>
        ) : null}
        <Button title={phase === "error" ? t("books.upload.pickAnother") : t("books.upload.pick")} icon="document-outline" style={styles.flat} onPress={pick} />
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
          {t("books.upload.title")}
        </Text>
        <View style={styles.iconButton} />
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.column}>{renderBody()}</View>
      </ScrollView>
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
    block: { gap: 14, paddingTop: 12 },
    center: { alignItems: "center", gap: 12, paddingVertical: 60 },
    heading: { color: colors.text, fontSize: 20, fontWeight: "800" },
    body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    label: { color: colors.textSecondary, fontSize: 13, fontWeight: "700" },
    chips: { flexDirection: "row", gap: 8 },
    chip: { minHeight: 44, minWidth: 64, borderRadius: 22, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
    chipActive: { backgroundColor: colors.primary },
    chipText: { color: colors.text, fontSize: 15, fontWeight: "700" },
    chipTextActive: { color: colors.white },
    list: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, gap: 6 },
    chapterLine: { color: colors.text, fontSize: 14 },
    coverPreview: { width: 88, height: 132, borderRadius: 12, alignSelf: "flex-start" },
    errorText: { color: colors.error, fontSize: 14 },
    errorBox: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: colors.surface, borderRadius: 14, padding: 14 },
    errorBoxText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
    flat: { shadowOpacity: 0, elevation: 0 },
  });
