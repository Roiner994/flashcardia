import { GameMessage } from "@components/games/GameMessage";
import { formatTime, GAME_IDS, GameId } from "@components/games/gameLogic";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useGameList } from "@hooks/useGameList";
import { useTheme } from "@hooks/useThemeColor";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const GAME_ICONS: Record<GameId, keyof typeof Ionicons.glyphMap> = {
  pairs: "git-compare-outline",
  fill: "create-outline",
  listen: "headset-outline",
  order: "swap-horizontal-outline",
};

export default function GamesListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const list = useGameList(deckId);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/decks" as never));
  const play = (game: GameId) => router.push(`/games/${deckId}/${game}` as never);

  const renderBody = () => {
    if (list.state === "loading") {
      return (
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.centerText}>{t("games.loading")}</Text>
        </View>
      );
    }
    if (list.state === "not_enough") {
      return (
        <GameMessage
          title={t("games.notEnoughTitle")}
          body={t("games.notEnoughBody", { count: list.cardCount })}
          actions={[{ label: t("games.backToDeck"), onPress: goBack }]}
        />
      );
    }
    if (list.state === "error" || !list.availability) {
      return (
        <GameMessage
          title={t("games.errorTitle")}
          body={t("games.errorBody")}
          actions={[{ label: t("games.backToDeck"), onPress: goBack }]}
        />
      );
    }
    const availability = list.availability;
    return (
      <View style={styles.list}>
        {GAME_IDS.map((game) => {
          const a = availability[game];
          const best = list.best[game];
          const name = t(`games.${game}.name`);
          const bestText = best
            ? t("games.bestLabel", { score: best.score, total: best.total, time: formatTime(best.duration_ms) })
            : t("games.noBest");
          return (
            <TouchableOpacity
              key={game}
              style={[styles.row, !a.ok && styles.rowDisabled]}
              onPress={() => play(game)}
              disabled={!a.ok}
              accessibilityRole="button"
              accessibilityLabel={`${t("games.play", { game: name })}. ${a.ok ? bestText : t(`games.unavailable.${a.reason}`)}`}
              accessibilityState={{ disabled: !a.ok }}
            >
              <View style={styles.iconBox}>
                <Ionicons name={GAME_ICONS[game]} size={24} color={colors.text} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.gameName}>{name}</Text>
                <Text style={styles.gameDesc}>{t(`games.${game}.desc`)}</Text>
                {a.ok ? (
                  <Text style={styles.gameMeta}>{`${bestText} · ${t("games.duration")}`}</Text>
                ) : (
                  <Text style={styles.gameMeta}>{t(`games.unavailable.${a.reason}`)}</Text>
                )}
              </View>
              {a.ok ? <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} /> : null}
            </TouchableOpacity>
          );
        })}
        {!list.loggedIn ? <Text style={styles.hint}>{t("games.loginHint")}</Text> : null}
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
          accessibilityLabel={t("games.back")}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {t("games.title")}
          </Text>
          {list.deckTitle ? (
            <Text style={styles.headerSub} numberOfLines={1}>{list.deckTitle}</Text>
          ) : null}
        </View>
        <View style={styles.iconButton} />
      </View>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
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
    headerText: { flex: 1, alignItems: "center" },
    headerTitle: { color: colors.text, fontSize: 17, fontWeight: "700" },
    headerSub: { color: colors.textSecondary, fontSize: 13 },
    scrollContent: { flexGrow: 1, alignItems: "center", paddingHorizontal: 20, paddingBottom: 40 },
    column: { width: "100%", maxWidth: 560 },
    center: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 40 },
    centerText: { color: colors.textSecondary, fontSize: 15 },
    list: { gap: 12, paddingTop: 8 },
    row: {
      minHeight: 88,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 16,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    rowDisabled: { opacity: 0.6 },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    rowText: { flex: 1, gap: 2 },
    gameName: { color: colors.text, fontSize: 18, fontWeight: "700" },
    gameDesc: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    gameMeta: { color: colors.text, fontSize: 13, fontWeight: "600", marginTop: 4 },
    hint: { color: colors.textSecondary, fontSize: 13, textAlign: "center", marginTop: 4 },
  });
