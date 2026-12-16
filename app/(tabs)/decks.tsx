import { useTermsGate } from "@hooks/useTermsGate";
import { CreateDeckSheet } from "@components/home/CreateDeckSheet";
import { DeckListItem } from "@components/home/DeckListItem";
import { DeckListSkeleton } from "@components/home/DeckListSkeleton";
import { CommunityView } from "@components/community/CommunityView";
import { StreakCelebration } from "@components/modals/StreakCelebration";
import { CARD_STATUS, CONTENT_MAX_WIDTH, ROUTES } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";
import "../../global.css";

export default function DecksScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [segment, setSegment] = useState<"mine" | "community">(
    params.tab === "community" ? "community" : "mine",
  );
  useEffect(() => {
    // Las pestañas siguen montadas: /decks?tab=community debe cambiar el segmento aunque ya esté abierta.
    if (params.tab === "community") setSegment("community");
  }, [params.tab]);
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Hay sitio para el botón al lado de la columna solo si cabe con su margen a ambos lados.
  const fabOutside = width >= CONTENT_MAX_WIDTH + FAB_GUTTER * 2;
  const styles = useMemo(() => createStyles(colors, insets, fabOutside), [colors, insets, fabOutside]);

  const { t } = useTranslation();
  const [isBottomSheetVisible, setBottomSheetVisible] = useState(false);

  const {
    decks,
    allCards,
    loadDecks,
    loadAllCards,
    isDecksLoading,
    isCardsLoading,
    dailyNewLimit,
    session,
    createDeck,
    profile,
    loadProfile,
  } = useStore();

  const [celebration, setCelebration] = useState<{ visible: boolean; streak: number; shieldUsed?: boolean }>({ visible: false, streak: 0 });

  useEffect(() => {
    if (session?.user?.id) {
        loadProfile(session.user.id);
    }
  }, [session]);

  const { ensureAccepted, sheet: termsSheet } = useTermsGate();

  // Comunidad pide aceptar las condiciones la primera vez (con cuenta).
  useEffect(() => {
    if (segment !== "community" || !session) return;
    ensureAccepted().then((ok) => {
      if (!ok) setSegment("mine");
    });
  }, [segment, session?.user?.id]);

  const handleCreateDeck = async (title: string, isPublic: boolean) => {
    if (isPublic && !(await ensureAccepted())) return;
    await createDeck(title, isPublic);
    setBottomSheetVisible(false);
  };

  useEffect(() => {
    loadDecks();
    loadAllCards();
  }, []);

  // Calculate Stats & Deck Metrics
  const { dueToday, learnedWords, deckStats } = useMemo(() => {
    let due = 0;
    let learned = 0;
    const stats: Record<string, { new: number; learning: number; mastered: number; total: number }> = {};
    const now = new Date();

    // Global Stats
    learned = allCards.filter((c) => c.status !== CARD_STATUS.NEW).length;

    // Per-Deck Stats
    decks.forEach((deck) => {
      const deckCards = allCards.filter((c) => c.deck_id === deck.id);
      
      // Calculate Due
      const reviewsDue = deckCards.filter((c) => {
        if (c.status === CARD_STATUS.NEW) return false;
        if (!c.next_review_at) return true;
        return new Date(c.next_review_at) <= now;
      }).length;

      const limit = deck.daily_new_limit ?? dailyNewLimit;
      const newAllowed = deckCards
        .filter((c) => c.status === CARD_STATUS.NEW)
        .slice(0, limit).length;
      
      due += reviewsDue + newAllowed;

      // Calculate Deck Metrics
      stats[deck.id] = {
        new: deckCards.filter((c) => c.status === CARD_STATUS.NEW).length,
        learning: deckCards.filter((c) => c.status === CARD_STATUS.LEARNING).length,
        mastered: deckCards.filter((c) => c.status === CARD_STATUS.MASTERED).length,
        total: deckCards.length,
      };
    });

    return { dueToday: due, learnedWords: learned, deckStats: stats };
  }, [decks, allCards, dailyNewLimit]);

  // Fuera del JSX: al cambiar de segmento la lista se desmonta y los hooks deben seguir siendo los mismos.
  const renderDeck = useCallback(({ item, index }: { item: typeof decks[0]; index: number }) => {
            const stats = deckStats[item.id] || { new: 0, learning: 0, mastered: 0, total: 0 };
            return (
              <DeckListItem
                deck={item}
                index={index}
                totalCards={stats.total}
                newCards={stats.new}
                learningCards={stats.learning}
                masteredCards={stats.mastered}
                onPress={(id) => router.push(ROUTES.DECK_DETAILS(id) as any)}
              />
            );
          }, [deckStats, router]);

  return (
    <SafeAreaView edges={["top"]} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{t("tabs.decks")}</Text>
        </View>

        <View style={styles.segmentedWrap}>
          {(["mine", "community"] as const).map((key) => (
            <TouchableOpacity
              key={key}
              style={[styles.segmentButton, segment === key && styles.segmentButtonActive]}
              onPress={() => setSegment(key)}
            >
              <Text style={[styles.segmentText, segment === key && styles.segmentTextActive]}>
                {t(key === "mine" ? "menu.decks.mine" : "menu.decks.community")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {segment === "community" ? (
          <CommunityView />
        ) : (
        <FlatList
          data={decks}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <>
              <Text style={styles.sectionTitle}>{t("home.yourDecks")}</Text>
            </>
          }
          renderItem={renderDeck}
          ListEmptyComponent={
            isDecksLoading || isCardsLoading ? (
              <DeckListSkeleton />
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>{t("home.noDecks")}</Text>
              </View>
            )
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshing={isDecksLoading}
          onRefresh={() => {
            Promise.all([loadDecks(), loadAllCards()]);
          }}
        />
        )}
      </View>

      {/* Floating Add Button */}
      {segment === "mine" && (
        <View style={styles.fabContainer} pointerEvents="box-none">
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setBottomSheetVisible(true)}
            style={styles.fab}
          >
            <Ionicons name="add" size={32} color="white" />
          </TouchableOpacity>
        </View>
      )}

      {/* Create Deck Bottom Sheet */}
      {termsSheet}
      <CreateDeckSheet
        visible={isBottomSheetVisible}
        onClose={() => setBottomSheetVisible(false)}
        onCreate={handleCreateDeck}
      />
      <StreakCelebration 
        visible={celebration.visible} 
        streak={celebration.streak}
        shieldUsed={celebration.shieldUsed} 
        onClose={() => setCelebration({ ...celebration, visible: false })}
      />
    </SafeAreaView>
  );
}

// Ancho que ocupa el botón «+» fuera de la columna: 60 del botón + 16 de separación.
const FAB_GUTTER = 76;

const createStyles = (
  colors: typeof Colors.light,
  insets: { bottom: number },
  fabOutside: boolean,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    // Columna centrada en pantallas anchas (igual que la vista del mazo).
    content: {
      flex: 1,
      width: "100%",
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    segmentedWrap: {
      flexDirection: "row",
      backgroundColor: colors.surfaceMuted,
      borderRadius: 16,
      padding: 4,
      gap: 4,
      marginBottom: 16,
    },
    segmentButton: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    segmentButtonActive: {
      backgroundColor: colors.surface,
    },
    segmentText: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: "700",
    },
    segmentTextActive: {
      color: colors.text,
    },
    authButton: {
      padding: 8,
      borderRadius: 20,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 2,
      borderColor: colors.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    avatarImage: {
      width: "100%",
      height: "100%",
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: "bold",
      color: colors.text,
      marginRight: 8,
      marginBottom: 16,
    },
    emptyState: {
      alignItems: "center",
      marginTop: 16,
    },
    emptyText: {
      color: colors.textSecondary,
    },
    // En pantallas anchas el botón va pegado por fuera de la columna, para no tapar los contadores de la última fila;
    // en el teléfono flota sobre la lista y el margen inferior deja ver la última fila completa.
    fabContainer: {
      position: "absolute",
      bottom: 24,
      left: 0,
      right: 0,
      maxWidth: fabOutside ? CONTENT_MAX_WIDTH + FAB_GUTTER * 2 : CONTENT_MAX_WIDTH,
      marginHorizontal: "auto",
      paddingHorizontal: fabOutside ? 0 : 20,
      alignItems: "flex-end",
    },
    fab: {
      backgroundColor: colors.primary,
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    image: {
      width: 60,
      height: 60,
    },
    listContent: {
      paddingBottom: 108,
    },
    brandMark: {
      width: 30,
      height: 30,
    },
    brandWordmark: {
      color: colors.text,
      textTransform: "lowercase",
      letterSpacing: -0.6,
    },
    avatarPlaceholder: {
      flex: 1,
      backgroundColor: colors.surface,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
  });
