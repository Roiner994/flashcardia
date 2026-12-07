import { DeckDetailSkeleton } from "@components/deck/DeckDetailSkeleton";
import { CardEditorModal } from "@components/deck/CardEditorModal";
import { DeckSettingsSheet } from "@components/deck/DeckSettingsSheet";
import { CustomAlert } from "@components/modals/CustomAlert";
import { RecordingView } from "@components/ui/RecordingView";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useMagicCard } from "@hooks/useMagicCard";
import { useSpeechRecognition } from "@hooks/useSpeechRecognition";
import { useTheme } from "@hooks/useThemeColor";
import { useStore } from "@store/useStore";
import { useLocalSearchParams, useRouter } from "expo-router";
import LottieView from "lottie-react-native";

import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
    Dimensions,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import {
    SafeAreaView,
    useSafeAreaInsets,
} from "react-native-safe-area-context";

const width = Dimensions.get("window").width;

export default function DeckDetailScreen() {
  const { t } = useTranslation();
  const { id, initialMagicWord } = useLocalSearchParams<{
    id: string;
    initialMagicWord?: string;
  }>();
  const router = useRouter();
  // Custom Hook for Magic Logic
  const {
    magicWord,
    setMagicWord,
    creationStep,
    setCreationStep,
    isGenerating,
    isSaving,
    draftCard,
    updateDraftField,
    updateExample,
    addExample,
    removeExample,
    generateCard,
    saveCard,
    resetCreation,
  } = useMagicCard(id);

  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => getStyles(colors, insets), [colors, insets]);
  const { decks, currentCards, allCards, loadCards, loadAllCards, isCardsLoading, session } = useStore();

  const [isSettingsVisible, setSettingsVisible] = useState(false);
  const [isModalVisible, setModalVisible] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: "", message: "" });

  const { isRecording, transcript, start, stop, cancel } = useSpeechRecognition(
    {
      onError: (e) => {
        setAlertConfig({ title: t("errors.oops"), message: e.message });
        setAlertVisible(true);
      },
    },
  );

  // Sync transcript to magicWord during recording
  useEffect(() => {
    if (isRecording) {
      setMagicWord(transcript);
    }
  }, [transcript, isRecording]);

  const deck = decks.find((d) => d.id === id);

  useEffect(() => {
    if (id) {
      loadCards(id);
      loadAllCards();
    }
  }, [id, loadCards, loadAllCards]);

  useEffect(() => {
    if (initialMagicWord) {
      setMagicWord(initialMagicWord);
      setModalVisible(true);
      setCreationStep("input");
    }
  }, [initialMagicWord, setMagicWord, setCreationStep]);

  if (isCardsLoading) {
    return <DeckDetailSkeleton />;
  }

  if (!deck) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>{t("deck.notFound")}</Text>
      </View>
    );
  }

  // Stats
  const deckTotalCards = allCards.filter((c) => c.deck_id === id).length;
  const getCount = (status: string) =>
    currentCards.filter((c) => (c.status || "new") === status).length;
  const newCount = getCount("new");
  const learningCount = getCount("learning");
  const reviewCount = currentCards.filter(
    (c) => c.status === "review" || c.status === "mastered",
  ).length;

  // Handlers
  async function handleMagicGenerate() {
    await generateCard();
  }

  async function handleSaveCard() {
    const success = await saveCard();
    if (success) {
      setModalVisible(false);
      // Wait for modal to close before resetting state to avoid iOS Modal race conditions
      setTimeout(() => {
        resetCreation();
      }, 500);
    }
  }

  const handleStartSession = () => {
    if (currentCards.length === 0) {
      setAlertConfig({
        title: t("deck.noCardsAlertTitle"),
        message: t("deck.noCardsAlertBody"),
      });
      setAlertVisible(true);
      return;
    }
    router.push(`/review/${id}`);
  };

  const handleStartPractice = () => {
    if (currentCards.length === 0) {
      setAlertConfig({
        title: t("deck.noCardsAlertTitle"),
        message: t("deck.noCardsAlertBody"),
      });
      setAlertVisible(true);
      return;
    }
    if (!session) {
      setAlertConfig({
        title: t("practice.noSessionTitle"),
        message: t("practice.loginRequired"),
      });
      setAlertVisible(true);
      return;
    }
    router.push(`/practice/${id}`);
  };

  // Juegos: funcionan sin cuenta; cada pantalla avisa si faltan tarjetas.
  const handleStartGames = () => router.push(`/games/${id}` as never);

  // Lecturas y captura con foto usan la IA de la API: piden sesión.
  const openWithSession = (path: string) => {
    if (!session) {
      setAlertConfig({
        title: t("practice.noSessionTitle"),
        message: t("deck.loginRequiredAi"),
      });
      setAlertVisible(true);
      return;
    }
    router.push(path as never);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => setSettingsVisible(true)}
        >
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Deck Banner */}
        <TouchableOpacity style={styles.bannerCard}>
          <View style={styles.iconContainer}>
            <Ionicons name="language" size={32} color={colors.primary} />
          </View>
          <Text style={styles.deckTitle}>{deck.title}</Text>
          <View style={styles.cardCountPill}>
            <Ionicons name="documents-outline" size={14} color={colors.primary} />
            <Text style={styles.cardCount}>{deckTotalCards} {t("deck.cardsTotal")}</Text>
          </View>

          <TouchableOpacity
            style={styles.startButton}
            onPress={handleStartSession}
          >
            <Ionicons name="play-circle-outline" size={24} color="white" />
            <Text style={styles.startButtonText}>{t("deck.startSession")}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.practiceButton}
            onPress={handleStartPractice}
            accessibilityRole="button"
          >
            <Ionicons name="mic-outline" size={22} color={colors.text} />
            <Text style={styles.practiceButtonText}>{t("practice.deckButton")}</Text>
          </TouchableOpacity>

          <View style={styles.modeRow}>
            <TouchableOpacity
              style={styles.modeButton}
              onPress={handleStartGames}
              accessibilityRole="button"
            >
              <Ionicons name="game-controller-outline" size={20} color={colors.text} />
              <Text style={styles.modeButtonText}>{t("deck.play")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modeButton}
              onPress={() => openWithSession(`/reading/${id}`)}
              accessibilityRole="button"
            >
              <Ionicons name="book-outline" size={20} color={colors.text} />
              <Text style={styles.modeButtonText}>{t("deck.read")}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.captureLink}
            onPress={() => openWithSession(`/capture/${id}`)}
            accessibilityRole="button"
          >
            <Ionicons name="camera-outline" size={20} color={colors.primary} />
            <Text style={styles.captureLinkText}>{t("deck.capturePhoto")}</Text>
          </TouchableOpacity>
        </TouchableOpacity>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.info }]}>
              {newCount}
            </Text>
            <Text style={styles.statLabel}>{t("deck.new")}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.error }]}>
              {learningCount}
            </Text>
            <Text style={styles.statLabel}>{t("deck.learning")}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.success }]}>
              {reviewCount}
            </Text>
            <Text style={styles.statLabel}>{t("deck.review")}</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>{t("deck.quickActions")}</Text>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => setModalVisible(true)}
        >
          <View style={styles.actionIcon}>
            <Ionicons name="sparkles" size={20} color={colors.primary} />
          </View>
          <Text style={styles.actionText}>{t("deck.createCardAI")}</Text>
          <Ionicons name="arrow-forward" size={20} color={colors.icon} />
        </TouchableOpacity>

        {/* Recent Cards */}
        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitle}>{t("deck.recentCards")}</Text>
          <TouchableOpacity onPress={() => router.push(`/deck/${id}/cards`)}>
            <Text style={styles.seeAll}>{t("deck.seeAll")}</Text>
          </TouchableOpacity>
        </View>

        {currentCards.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{t("deck.noCards")}</Text>
          </View>
        ) : (
          currentCards.slice(0, 5).map((card) => (
            <View key={card.id} style={styles.cardItem}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardFront}>{card.front_word}</Text>
                <Text style={styles.cardBack}>{card.definition}</Text>
              </View>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      card.status === "mastered"
                        ? colors.success
                        : card.status === "learning"
                          ? colors.error
                          : colors.info,
                  },
                ]}
              />
            </View>
          ))
        )}
      </ScrollView>

      <DeckSettingsSheet
        visible={isSettingsVisible}
        onClose={() => setSettingsVisible(false)}
        deck={deck}
      />

      {/* Magic Creation Input - Popup Modal */}
      {creationStep === "input" && (
        <Modal
          visible={isModalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.magicBackdrop}>
            <View style={styles.magicCard}>
              <Text style={styles.magicCardTitle}>{t("magic.title")}</Text>
              <Text style={styles.magicCardSubtitle}>
                {t("magic.subtitle")}
              </Text>

              {isGenerating ? (
                <View style={styles.magicLoadingContainer}>
                  <LottieView
                    source={require("@assets/animations/generating.json")}
                    autoPlay
                    loop
                    style={styles.magicLottie}
                  />
                  <Text style={styles.magicLoadingText}>
                    {t("magic.generating")}
                  </Text>
                </View>
              ) : isRecording ? (
                <RecordingView
                  onStop={stop}
                  onCancel={cancel}
                  transcription={magicWord}
                />
              ) : (
                <>
                  <View style={styles.magicInputContainer}>
                    <Text style={styles.inputLabel}>
                      {t("magic.inputLabel")}
                    </Text>
                    <View style={styles.inputWrapper}>
                      <TextInput
                        style={styles.magicInputMain}
                        placeholder={t("magic.placeholder")}
                        placeholderTextColor={colors.textSecondary}
                        value={magicWord}
                        onChangeText={setMagicWord}
                        autoFocus
                      />
                      {magicWord.length > 0 && (
                        <TouchableOpacity
                          onPress={() => setMagicWord("")}
                          style={{ marginRight: 8 }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={20}
                            color={colors.textSecondary}
                          />
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.micButton}
                        onPress={() => start(magicWord)}
                      >
                        <Ionicons
                          name="mic-outline"
                          size={24}
                          color={colors.icon}
                        />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.inputNote}>{t("magic.note")}</Text>
                  </View>

                  <View style={styles.magicButtonRow}>
                    <TouchableOpacity
                      style={styles.magicCancelButton}
                      onPress={() => setModalVisible(false)}
                    >
                      <Text style={styles.magicCancelText}>
                        {t("common.cancel")}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.mainGenerateButton,
                        (!magicWord.trim() || isGenerating) &&
                          styles.buttonDisabled,
                      ]}
                      onPress={handleMagicGenerate}
                      disabled={!magicWord.trim() || isGenerating}
                    >
                      {isGenerating ? (
                        <ActivityIndicator color="white" />
                      ) : (
                        <>
                          <Ionicons name="sparkles" size={20} color="white" />
                          <Text style={styles.mainGenerateButtonText}>
                            {t("magic.generate")}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>
      )}

      {creationStep === "preview" && (
        <CardEditorModal
          visible={isModalVisible}
          title={t("magic.previewTitle")}
          saveLabel={t("magic.save")}
          secondaryLabel={t("magic.tryAgain")}
          secondaryVariant="destructive"
          draft={draftCard}
          isSaving={isSaving}
          onClose={() => {
            setModalVisible(false);
            setTimeout(() => resetCreation(), 300);
          }}
          onSave={handleSaveCard}
          onSecondaryAction={resetCreation}
          onChangeField={updateDraftField}
          onChangeExample={updateExample}
          onAddExample={addExample}
          onRemoveExample={removeExample}
        />
      )}

      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        onClose={() => setAlertVisible(false)}
      />
    </SafeAreaView>
  );
}

function getStyles(colors: typeof Colors.light, insets: { bottom: number }) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 16,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    menuButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    scrollView: {
      flex: 1,
      paddingHorizontal: 20,
    },
    bannerCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      alignItems: "center",
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    iconContainer: {
      width: 64,
      height: 64,
      borderRadius: 16,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    iconEmoji: {
      fontSize: 32,
    },
    deckTitle: {
      fontSize: 24,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 4,
    },
    cardCount: {
      fontSize: 14,
      color: colors.primary,
      fontWeight: "700",
    },
    cardCountPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.primary + "12",
      marginBottom: 20,
    },
    startButton: {
      backgroundColor: colors.primary,
      width: "100%",
      paddingVertical: 16,
      borderRadius: 12,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
    },
    startButtonText: {
      color: "white",
      fontWeight: "bold",
      fontSize: 18,
      marginLeft: 8,
    },
    practiceButton: {
      width: "100%",
      minHeight: 48,
      marginTop: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    practiceButtonText: {
      color: colors.text,
      fontWeight: "600",
      fontSize: 16,
    },
    modeRow: {
      width: "100%",
      flexDirection: "row",
      gap: 12,
      marginTop: 12,
    },
    modeButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    modeButtonText: {
      color: colors.text,
      fontWeight: "600",
      fontSize: 16,
    },
    captureLink: {
      minHeight: 44,
      marginTop: 8,
      paddingHorizontal: 12,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    captureLinkText: {
      color: colors.primary,
      fontWeight: "600",
      fontSize: 15,
    },
    statsRow: {
      flexDirection: "row",
      marginBottom: 24,
      gap: 12,
    },
    statBox: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    statNumber: {
      fontSize: 24,
      fontWeight: "800",
    },
    statLabel: {
      fontSize: 10,
      color: colors.textSecondary,
      marginTop: 4,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.text,
      marginBottom: 12,
    },
    actionCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    actionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary + "20",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    actionText: {
      flex: 1,
      fontSize: 16,
      color: colors.text,
    },
    recentHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },
    seeAll: {
      color: colors.primary,
      fontWeight: "600",
    },
    emptyState: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 32,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyText: {
      color: colors.textSecondary,
    },
    cardItem: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
      marginBottom: 8,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    cardInfo: {
      flex: 1,
    },
    cardFront: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.text,
      marginBottom: 2,
    },
    cardBack: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },

    // Modal Input Styles
    modalOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.3)",
    },
    inputModalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      padding: 24,
      paddingBottom: Math.max(insets.bottom, 20),
    },
    modalGrabber: {
      width: 40,
      height: 4,
      backgroundColor: colors.border,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 16,
    },
    magicBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    magicCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 24,
      width: width-64,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 10,
    },
    magicCardTitle: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
      textAlign: "center",
    },
    magicCardSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: "center",
      marginTop: 4,
      marginBottom: 20,
    },
    magicInputContainer: {
      marginBottom: 16,
    },
    magicButtonRow: {
      flexDirection: "row",
      gap: 12,
    },
    magicCancelButton: {
      flex: 1,
      height: 52,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    magicCancelText: {
      color: colors.text,
      fontWeight: "600",
      fontSize: 16,
    },
    closeModalButton: {
      position: "absolute",
      top: 8,
      right: 16,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    inputModalHeader: {
      alignItems: "center",
      marginBottom: 32,
      paddingHorizontal: 20,
    },
    inputModalTitle: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 8,
    },
    inputModalSub: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 20,
    },
    inputGroup: {
      flexDirection: "column",
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 64,
    },
    magicInputMain: {
      flex: 1,
      fontSize: 18,
      fontWeight: "500",
      color: colors.text,
    },
    micButton: {
      padding: 8,
    },
    inputNote: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 12,
    },
    mainGenerateButton: {
      flex: 1,
      backgroundColor: colors.primary,
      height: 52,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
    },
    mainGenerateButtonText: {
      color: "white",
      fontSize: 18,
      fontWeight: "bold",
      marginLeft: 12,
    },
    magicLoadingContainer: {
        alignItems: "center",
        justifyContent: "center",
        height: 240,
    },
    magicLottie: {
        width: 150,
        height: 150,
    },
    magicLoadingText: {
        marginTop: 16,
        fontSize: 18,
        fontWeight: "600",
        color: colors.primary,
    },
    buttonDisabled: {
      opacity: 0.5,
    },

    // Preview Styles
    previewContainer: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    previewSafeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    previewHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
    },
    previewBack: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    previewHeaderTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.text,
    },
    previewScroll: {
      flex: 1,
      backgroundColor: colors.background,
    },
    previewCardBody: {
      padding: 24,
    },
    previewWordMain: {
      fontSize: 40,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
      marginBottom: 16,
    },
    wordHeroContainer: {
      backgroundColor: colors.background,
      borderRadius: 24,
      padding: 32,
      alignItems: "center",
      marginBottom: 24,
    },
    phoneticRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 100,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    audioButtonPreview: {
      marginRight: 8,
    },
    phoneticTextPreview: {
      fontSize: 18,
      color: colors.textSecondary,
      fontWeight: "500",
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 24,
    },
    contentBlock: {
      marginBottom: 32,
    },
    contentLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textSecondary,
      letterSpacing: 1.2,
      marginBottom: 8,
      textTransform: "uppercase",
    },
    contentText: {
      fontSize: 16,
      color: colors.text, // was slate-700, so text is appropriate or slightly lighter
      lineHeight: 24,
      fontWeight: "500",
    },
    meaningBox: {
      backgroundColor: colors.background,
      padding: 16,
      borderRadius: 12,
    },
    exampleListItem: {
      flexDirection: "row",
      marginBottom: 16,
    },
    bullet: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.primary,
      marginTop: 10,
      marginRight: 12,
    },
    exampleItemText: {
      flex: 1,
      fontSize: 16,
      color: colors.text, // was gray-600, so text or textSecondary
      lineHeight: 24,
    },
    previewFooter: {
      padding: 24,
      paddingBottom: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    saveToDeckButton: {
      backgroundColor: colors.primary,
      height: 56,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 4,
    },
    saveToDeckText: {
      color: "white",
      fontSize: 16,
      fontWeight: "700",
      marginLeft: 10,
    },
    deleteTryAgain: {
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    deleteTryAgainText: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: "600",
    },
    // Settings Menu Styles
    settingItemRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    settingIconCol: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    settingLabel: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.text,
    },
    settingHint: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    limitControls: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      borderRadius: 12,
      padding: 4,
    },
    controlButton: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: 1,
    },
    limitValue: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginHorizontal: 12,
      minWidth: 24,
      textAlign: "center",
    },
    deleteDeckButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 16,
      marginTop: 24,
      backgroundColor: colors.error + "20",
      borderRadius: 12,
    },
    deleteDeckText: {
      color: colors.error,
      fontWeight: "700",
      marginLeft: 8,
    },
  });
}
