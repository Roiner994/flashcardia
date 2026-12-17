import { StatsDashboard } from "@components/home/StatsDashboard";
import { MenuGroup, MenuRow } from "@components/menu/MenuRow";
import { Button } from "@components/ui/Button";
import { CARD_STATUS, CENTERED_COLUMN, HIDE_YOUTUBE } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { selectDueCards } from "@store/slices/createCardsSlice";
import { useStore } from "@store/useStore";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const RESUME_ICON = { reading: "book-outline", video: "logo-youtube", book: "library-outline" } as const;
const RESUME_LABEL = { reading: "menu.today.resumeReading", video: "menu.today.resumeVideo", book: "menu.today.resumeBook" } as const;

/** Hoy: qué hacer ahora. Una acción principal, seguir donde quedaste y lo último agregado. */
export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { decks, allCards, loadDecks, loadAllCards, dailyNewLimit, session, profile, loadProfile, lastOpened, isDecksLoading } = useStore();

  useEffect(() => {
    loadDecks();
    loadAllCards();
  }, []);
  useEffect(() => {
    if (session?.user?.id) loadProfile(session.user.id);
  }, [session]);

  const { dueToday, learned } = useMemo(() => {
    let due = 0;
    decks.forEach((deck) => {
      due += selectDueCards(allCards.filter((c) => c.deck_id === deck.id), deck.daily_new_limit ?? dailyNewLimit).length;
    });
    return { dueToday: due, learned: allCards.filter((c) => c.status !== CARD_STATUS.NEW).length };
  }, [decks, allCards, dailyNewLimit]);

  const recent = useMemo(
    () => [...allCards].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")).slice(0, 5),
    [allCards],
  );

  const avatarUrl = session?.user?.user_metadata?.avatar_url as string | undefined;

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isDecksLoading} onRefresh={() => { loadDecks(); loadAllCards(); }} tintColor={colors.primary} />
        }
      >
        <View style={styles.column}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <Image source={require("@assets/images/only-icon.png")} style={styles.brandMark} contentFit="contain" />
              <Text style={styles.brandText}>{t("home.brandPart1")}{t("home.brandPart2")}</Text>
            </View>
            <View style={styles.headerRight}>
              {profile ? (
                <View style={styles.streak} accessibilityLabel={`${profile.current_streak}`} testID="today-streak">
                  <Ionicons name="flame" size={18} color={colors.streak} />
                  <Text style={[styles.streakText, { color: colors.streak }]}>{profile.current_streak}</Text>
                </View>
              ) : null}
              <TouchableOpacity
                style={styles.avatar}
                onPress={() => router.navigate("/(tabs)/profile")}
                accessibilityRole="button"
                accessibilityLabel={t("tabs.profile")}
                testID="today-avatar"
              >
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
                ) : (
                  <Ionicons name="person" size={22} color={colors.textSecondary} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <StatsDashboard dueToday={dueToday} learnedWords={learned} />

          {dueToday > 0 ? (
            <Button
              title={t("menu.today.practiceToday")}
              size="lg"
              icon="play"
              onPress={() => router.push("/review/all" as never)}
              testID="today-practice"
              style={styles.primary}
            />
          ) : (
            <View style={styles.empty} testID="today-nothing-due">
              <Text style={styles.emptyText}>{t("menu.today.nothingDue")}</Text>
              <Button title={t("menu.today.capture")} variant="outline" icon="add" onPress={() => router.navigate("/(tabs)/add")} testID="today-capture-cta" />
            </View>
          )}

          {lastOpened && !(HIDE_YOUTUBE && lastOpened.kind === "video") ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t("menu.today.resume")}</Text>
              <MenuGroup>
                <MenuRow
                  icon={RESUME_ICON[lastOpened.kind]}
                  title={lastOpened.title}
                  body={t(RESUME_LABEL[lastOpened.kind])}
                  onPress={() => router.push(lastOpened.href as never)}
                  testID="today-resume"
                />
              </MenuGroup>
            </View>
          ) : null}

          {dueToday > 0 ? (
            <View style={styles.section}>
              <MenuGroup>
                <MenuRow icon="add-circle-outline" title={t("menu.today.captureNew")} onPress={() => router.navigate("/(tabs)/add")} testID="today-capture" />
              </MenuGroup>
            </View>
          ) : null}

          {recent.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t("menu.today.recentWords")}</Text>
              <View style={styles.chips}>
                {recent.map((card) => (
                  <TouchableOpacity
                    key={card.id}
                    style={styles.chip}
                    onPress={() => router.push(`/deck/${card.deck_id}` as never)}
                    accessibilityRole="button"
                    testID="today-recent-word"
                  >
                    <Text style={styles.chipText} numberOfLines={1}>{card.front_word}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: 20, paddingBottom: 40 },
    column: { ...CENTERED_COLUMN },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
    brand: { flexDirection: "row", alignItems: "center", gap: 8 },
    brandMark: { width: 30, height: 30 },
    brandText: { color: colors.text, fontSize: 26, fontWeight: "800", textTransform: "lowercase", letterSpacing: -0.6 },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 14 },
    streak: { flexDirection: "row", alignItems: "center", gap: 4 },
    streakText: { fontSize: 18, fontWeight: "800" },
    avatar: { width: 40, height: 40, borderRadius: 20, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    avatarImage: { width: "100%", height: "100%" },
    primary: { marginBottom: 8 },
    empty: { gap: 12, alignItems: "flex-start", marginBottom: 8 },
    emptyText: { color: colors.textSecondary, fontSize: 16 },
    section: { marginTop: 24 },
    sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700", marginBottom: 12 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { maxWidth: "100%", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.surfaceMuted },
    chipText: { color: colors.text, fontSize: 15, fontWeight: "600" },
  });
