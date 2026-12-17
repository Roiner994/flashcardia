import { SentenceText } from "@components/watch/SentenceText";
import { SubtitleFilePicker } from "@components/watch/SubtitleFilePicker";
import { SubtitleListSheet } from "@components/watch/SubtitleListSheet";
import { SyncedLines } from "@components/watch/SyncedLines";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { WordSheet } from "@components/reading/WordSheet";
import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { CONTENT_MAX_WIDTH } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { CompanionMode, useCompanion } from "@hooks/useCompanion";
import { useTheme } from "@hooks/useThemeColor";
import { useSubtitleLibrary } from "@hooks/useSubtitleLibrary";
import { useSubtitlePhoto } from "@hooks/useSubtitlePhoto";
import { useSyncedSubtitles } from "@hooks/useSyncedSubtitles";
import { useWatchLookup } from "@hooks/useWatchLookup";
import { getSession } from "@lib/auth";
import { useGoLogin } from "@hooks/useGoLogin";
import { Stack, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Phase = "setup" | "watching" | "summary";

export default function CompanionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [phase, setPhase] = useState<Phase>("setup");
  const [title, setTitle] = useState("");
  const [startMode, setStartMode] = useState<CompanionMode>("device");
  const [showLive, setShowLive] = useState(true);
  const [recent, setRecent] = useState<{ id: number; text: string; doubtful?: boolean }[] | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [photoJumped, setPhotoJumped] = useState(false);
  const [tipSeen, setTipSeen] = useState(true);

  const c = useCompanion();
  const library = useSubtitleLibrary();
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const sync = useSyncedSubtitles({ companion: c, file: library.current, loggedIn });
  const lookup = useWatchLookup({ title });
  const photo = useSubtitlePhoto({
    // S-29: con archivo cargado, la frase de la foto también sirve para ubicarse.
    onText: (text) => {
      if (library.current && sync.locateText(text)) {
        setPhotoJumped(true);
        setTimeout(() => setPhotoJumped(false), 4000);
      }
    },
  });
  const withFile = !!library.current;

  useEffect(() => {
    getSession()
      .then((s) => setLoggedIn(!!s?.access_token))
      .catch(() => setLoggedIn(false));
    AsyncStorage.getItem("watch:nearSpeakerTipSeen")
      .then((v) => setTipSeen(v === "1"))
      .catch(() => setTipSeen(true));
  }, []);

  const goLogin = useGoLogin();

  const begin = useCallback(async () => {
    setPhase("watching");
    setRecent(null);
    if (library.current) await sync.start();
    else await c.start(startMode);
  }, [c, startMode, library, sync]);

  const finish = useCallback(async () => {
    sync.stop();
    await c.stop();
    lookup.close();
    photo.close();
    setRecent(null);
    setPhase("summary");
  }, [c, lookup, photo, sync]);

  const askWhat = useCallback(() => {
    // Con archivo: nunca texto oído, solo las últimas 3 líneas del archivo (S-10).
    if (library.current) {
      const upto = sync.lineIndex >= 0 ? sync.lineIndex + 1 : 0;
      setRecent(sync.lines.slice(Math.max(0, upto - 3), upto).map((l, i) => ({ id: i, text: l.text })));
      return;
    }
    const lines: { id: number; text: string; doubtful?: boolean }[] = c.heard.map((h) => ({ id: h.id, text: h.text, doubtful: h.doubtful }));
    if (c.interim.trim() && c.mode === "device") lines.push({ id: -1, text: c.interim.trim() });
    setRecent(lines.slice(-3));
  }, [c.heard, c.interim, c.mode, library, sync.lineIndex, sync.lines]);

  const deckName = `Viendo: ${title.trim() || "mi serie"}`;

  const renderHeader = (label: string) => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => (phase === "watching" ? finish() : router.back())} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t("watch.back")}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </TouchableOpacity>
      <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.iconButton} />
    </View>
  );

  const photoButton = (
    <Button title={t("watch.photo.button")} icon="camera-outline" variant="outline" onPress={photo.start} disabled={photo.stage === "reading"} style={styles.flat} testID="subtitle-photo" />
  );

  /** La frase de la foto va en la misma pantalla y no toca la escucha: al cerrarla todo sigue como estaba (S-32). */
  const renderPhoto = () => {
    if (photo.stage === "idle") return null;
    if (photo.stage === "reading") {
      return (
        <View style={styles.notice} accessibilityLiveRegion="polite" testID="photo-reading">
          <View style={styles.row}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.noticeText}>{t("watch.photo.reading")}</Text>
          </View>
        </View>
      );
    }
    if (photo.stage === "error" && photo.error) {
      const code = photo.error;
      return (
        <View style={styles.notice} accessibilityLiveRegion="assertive" testID="photo-error">
          <View style={styles.row}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
            <Text style={styles.noticeTitle}>{t(`watch.photo.errors.${code}.title`)}</Text>
          </View>
          <Text style={styles.noticeText}>{t(`watch.photo.errors.${code}.body`)}</Text>
          <View style={styles.actions}>
            {code === "not_logged_in" ? <Button title={t("watch.goLogin")} onPress={goLogin} style={styles.flat} /> : null}
            {code === "daily_limit" || code === "user_key_failed" ? <Button title={t(code === "daily_limit" ? "ai.limit.cta" : "ai.keyFailed.cta")} onPress={() => router.push("/ai-usage" as never)} style={styles.flat} /> : null}
            {code === "network" && photo.canRetry ? <Button title={t("watch.photo.retry")} icon="refresh" onPress={photo.retry} style={styles.flat} /> : null}
            {code === "camera_denied" ? <Button title={t("watch.photo.gallery")} icon="image-outline" onPress={photo.fromLibrary} style={styles.flat} /> : null}
            {code === "no_text" || code === "too_large" || code === "unknown" ? <Button title={t("watch.photo.again")} icon="camera-outline" onPress={photo.start} style={styles.flat} /> : null}
            <Button title={t("watch.photo.close")} variant="outline" onPress={photo.close} style={styles.flat} />
          </View>
        </View>
      );
    }
    return (
      <View style={styles.recent} testID="photo-result">
        <Text style={styles.recentTitle}>{t("watch.photo.title")}</Text>
        <SentenceText
          text={photo.text}
          selectedWord={lookup.selection?.sentence === photo.text ? lookup.selection.word : null}
          onSelect={(word, phrase) => lookup.select({ word, sentence: photo.text, phrase })}
        />
        {photo.isolated ? <Text style={styles.hint}>{t("watch.photo.only")}</Text> : null}
        <Text style={styles.hint}>{t("watch.photo.tap")}</Text>
        <View style={styles.actions}>
          <Button title={t("watch.photo.again")} icon="camera-outline" variant="outline" onPress={photo.start} style={styles.flat} />
          <Button title={t("watch.photo.close")} variant="outline" onPress={photo.close} style={styles.flat} testID="photo-close" />
        </View>
      </View>
    );
  };

  const renderSetup = () => (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>
        <Text style={styles.intro}>{t("watch.intro")}</Text>

        <View style={styles.field}>
          <Text style={styles.label}>{t("watch.whatLabel")}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t("watch.whatPlaceholder")}
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            maxLength={60}
            accessibilityLabel={t("watch.whatLabel")}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t("watch.deckLabel")}</Text>
          <View style={styles.chips}>
            <Chip styles={styles} selected={lookup.deckId === null} label={title.trim() ? t("watch.newDeck", { title: title.trim() }) : t("watch.newDeckNoTitle")} onPress={() => lookup.setDeckId(null)} />
            {lookup.decks.map((d) => (
              <Chip key={d.id} styles={styles} selected={lookup.deckId === d.id} label={d.title} onPress={() => lookup.setDeckId(d.id)} />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <SubtitleFilePicker library={library} onPicked={(f) => setTitle((cur) => (cur.trim() ? cur : f.title))} />
        </View>

        {withFile ? (
          <Text style={styles.hint}>{t("watch.subs.modeHint")}</Text>
        ) : (
          <View style={styles.field}>
            <Text style={styles.label}>{t("watch.modeTitle")}</Text>
            <View style={styles.chips}>
              <Chip styles={styles} selected={startMode === "device"} label={t("watch.modeDevice")} onPress={() => setStartMode("device")} />
              <Chip styles={styles} selected={startMode === "precise"} label={t("watch.modePrecise")} onPress={() => setStartMode("precise")} />
            </View>
            <Text style={styles.hint}>{startMode === "device" ? t("watch.modeDeviceHint") : t("watch.modePreciseHint")}</Text>
          </View>
        )}

        {loggedIn === false ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{t("watch.loginNeeded")}</Text>
            <Button title={t("watch.goLogin")} onPress={goLogin} style={styles.flat} />
          </View>
        ) : null}

        <Button title={!withFile && startMode === "precise" ? t("watch.startPrecise") : t("watch.start")} icon="mic" onPress={begin} disabled={loggedIn === false} style={styles.flat} />
        <Text style={styles.hint}>{t("watch.privacy")}</Text>

        <View style={styles.field}>
          {photoButton}
          <Text style={styles.hint}>{t("watch.photo.hint")}</Text>
        </View>
        {renderPhoto()}
      </View>
    </ScrollView>
  );

  const renderError = () => {
    const code = c.error ?? "unknown";
    return (
      <View style={styles.notice} accessibilityLiveRegion="assertive" testID="companion-error">
        <View style={styles.row}>
          <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
          <Text style={styles.noticeTitle}>{t(`watch.errors.${code}.title`)}</Text>
        </View>
        <Text style={styles.noticeText}>{t(`watch.errors.${code}.body`)}</Text>
        <View style={styles.actions}>
          {code === "not_logged_in" ? (
            <Button title={t("watch.goLogin")} onPress={goLogin} style={styles.flat} />
          ) : (
            <Button
              title={t("watch.retry")}
              icon="refresh"
              onPress={() => {
                c.clearError();
                c.start(code === "daily_limit" ? "device" : c.mode);
              }}
              style={styles.flat}
            />
          )}
          {c.mode === "device" && (code === "unsupported" || code === "service" || code === "unknown") ? (
            <Button
              title={t("watch.switchPrecise")}
              variant="outline"
              onPress={() => {
                c.clearError();
                c.start("precise");
              }}
              style={styles.flat}
            />
          ) : null}
        </View>
      </View>
    );
  };

  const lastHeard = c.heard[c.heard.length - 1];

  const renderWatching = () => (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>
        {!tipSeen ? (
          <View style={styles.notice} testID="near-speaker-tip">
            <Text style={styles.noticeText}>{t("watch.nearSpeakerTip")}</Text>
            <Button
              title={t("watch.tipOk")}
              variant="outline"
              size="sm"
              onPress={() => {
                setTipSeen(true);
                AsyncStorage.setItem("watch:nearSpeakerTipSeen", "1").catch(() => undefined);
              }}
              style={styles.flat}
            />
          </View>
        ) : null}
        {withFile && !(c.status === "error" && c.error !== "denied" && c.error !== "unsupported" && c.error !== "service") ? (
          <SyncedLines
            sync={sync}
            selectedSentence={lookup.selection?.sentence ?? null}
            selectedWord={lookup.selection?.word ?? null}
            onSelect={(word, phrase, sentence) => lookup.select({ word, sentence, phrase })}
            onOpenList={() => setListOpen(true)}
          />
        ) : c.status === "error" ? (
          renderError()
        ) : (
          <View style={styles.statusRow} accessibilityLiveRegion="polite">
            <View style={[styles.dot, { backgroundColor: c.status === "listening" ? colors.success : colors.textSecondary }]} />
            <Text style={styles.statusText} testID="companion-status">
              {c.status === "starting" ? t("watch.starting") : c.mode === "precise" ? t("watch.preciseWorking") : t("watch.listening")}
            </Text>
          </View>
        )}

        {withFile && photoJumped ? <Text style={styles.hint}>{t("watch.subs.photoJump")}</Text> : null}

        {withFile && c.status === "error" && c.error !== "denied" && c.error !== "unsupported" && c.error !== "service" ? renderError() : null}

        {c.status !== "error" || withFile ? (
          <>
            {!withFile ? (
            <View style={styles.liveBox} testID="companion-live">
              <View style={styles.liveHeader}>
                <Text style={styles.label}>{t("watch.live")}</Text>
                <Switch value={showLive} onValueChange={setShowLive} accessibilityLabel={t("watch.live")} />
              </View>
              {showLive ? (
                <Text style={styles.liveText} testID="companion-live-text">
                  {c.interim || lastHeard?.text || t("watch.waiting")}
                </Text>
              ) : (
                <Text style={styles.hint}>{t("watch.liveOff")}</Text>
              )}
              {showLive && !c.interim && lastHeard?.doubtful ? <Text style={styles.hint} testID="doubtful-live">{t("watch.doubtful")}</Text> : null}
            </View>
            ) : null}

            <TouchableOpacity style={styles.bigButton} onPress={askWhat} accessibilityRole="button" accessibilityLabel={t("watch.whatSaid")} testID="what-said">
              <Ionicons name="chatbubble-ellipses" size={28} color={colors.white} />
              <Text style={styles.bigButtonText}>{t("watch.whatSaid")}</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {recent ? (
          <View style={styles.recent} testID="recent-lines">
            <Text style={styles.recentTitle}>{t("watch.recentTitle")}</Text>
            {recent.length === 0 ? (
              <Text style={styles.hint}>{t("watch.whatSaidEmpty")}</Text>
            ) : (
              <>
                {recent.map((line) =>
                  line.doubtful ? (
                    <Text key={line.id} style={styles.hint} testID="doubtful-line">{t("watch.doubtful")}</Text>
                  ) : (
                  <SentenceText
                    key={line.id}
                    text={line.text}
                    selectedWord={lookup.selection?.sentence === line.text ? lookup.selection.word : null}
                    onSelect={(word, phrase) => lookup.select({ word, sentence: line.text, phrase })}
                  />
                  ),
                )}
                <Text style={styles.hint}>{t("watch.tapHint")}</Text>
              </>
            )}
            <Button title={t("watch.keepListening")} variant="outline" onPress={() => setRecent(null)} style={styles.flat} />
          </View>
        ) : null}

        {renderPhoto()}

        <View style={styles.actions}>
          {photoButton}
          {c.status !== "error" && !withFile ? (
            <Button
              title={c.mode === "device" ? t("watch.switchPrecise") : t("watch.switchDevice")}
              variant="outline"
              size="sm"
              onPress={() => c.switchMode(c.mode === "device" ? "precise" : "device")}
              style={styles.flat}
            />
          ) : null}
          <Button title={t("watch.finish")} icon="checkmark" size="sm" onPress={finish} style={styles.flat} testID="finish" />
        </View>
        <Text style={styles.hint}>{t("watch.deckNote", { deck: lookup.deckId ? lookup.decks.find((d) => d.id === lookup.deckId)?.title ?? deckName : deckName })}</Text>
      </View>
    </ScrollView>
  );

  const renderSummary = () => (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {t("watch.summaryTitle")}
        </Text>
        {lookup.saved.length === 0 ? (
          <Text style={styles.intro}>{t("watch.summaryEmpty")}</Text>
        ) : (
          <>
            <Text style={styles.label}>{t("watch.summaryCount", { count: lookup.saved.length })}</Text>
            <View style={styles.list} testID="summary-list">
              {lookup.saved.map((s, i) => (
                <View key={`${s.text}${i}`} style={styles.savedRow}>
                  <Text style={styles.savedWord}>{s.text}</Text>
                  {s.meaning ? <Text style={styles.savedMeaning}>{s.meaning}</Text> : null}
                  <Text style={styles.savedSentence}>{s.sentence}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        {lookup.usedDeckId ? <Button title={t("watch.practice")} icon="mic-outline" onPress={() => router.push(`/practice/${lookup.usedDeckId}` as never)} style={styles.flat} testID="practice" /> : null}
        <Button
          title={t("watch.again")}
          variant="outline"
          onPress={() => {
            setPhase("setup");
          }}
          style={styles.flat}
        />
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <Stack.Screen options={{ headerShown: false }} />
      {renderHeader(phase === "summary" ? t("watch.summaryTitle") : t("watch.title"))}
      {phase === "setup" ? renderSetup() : phase === "watching" ? renderWatching() : renderSummary()}

      <SubtitleListSheet visible={listOpen} lines={sync.lines} currentIndex={sync.lineIndex} onPick={sync.jumpToLine} onClose={() => setListOpen(false)} />

      <AnimatedBottomSheet visible={!!lookup.selection} onClose={lookup.close}>
        {() =>
          lookup.selection ? (
            <WordSheet
              word={lookup.selection.word}
              phase={lookup.phase}
              definition={lookup.definition}
              errorCode={lookup.errorCode}
              inDeck={false}
              addState={lookup.addState}
              needsDeckPick={false}
              decks={lookup.decks}
              deckId={lookup.deckId}
              onPickDeck={lookup.setDeckId}
              onListen={() => lookup.speak(lookup.definition?.word ?? lookup.selection?.word ?? "")}
              onAdd={lookup.addWord}
              onRetry={lookup.retry}
              onLogin={goLogin}
              onOpenAi={() => {
                lookup.close();
                router.push("/ai-usage" as never);
              }}
              onClose={lookup.close}
              phrase={lookup.selection.phrase ? { text: lookup.selection.phrase, state: lookup.phraseState, onAdd: lookup.addPhrase } : null}
            />
          ) : (
            <View />
          )
        }
      </AnimatedBottomSheet>
    </SafeAreaView>
  );
}

function Chip({ label, selected, onPress, styles }: { label: string; selected: boolean; onPress: () => void; styles: ReturnType<typeof createStyles> }) {
  return (
    <TouchableOpacity style={[styles.chip, selected && styles.chipSelected]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 56 },
    headerTitle: { flex: 1, textAlign: "center", color: colors.text, fontSize: 18, fontWeight: "700" },
    iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    scroll: { padding: 20, paddingBottom: 48 },
    column: { width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center", gap: 20 },
    intro: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    field: { gap: 8 },
    label: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
    hint: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontSize: 16 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { minHeight: 44, maxWidth: "100%", justifyContent: "center", paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { color: colors.text, fontSize: 15, fontWeight: "600" },
    chipTextSelected: { color: colors.white },
    flat: { shadowOpacity: 0, elevation: 0 },
    notice: { gap: 10, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    noticeTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "700" },
    noticeText: { color: colors.text, fontSize: 15, lineHeight: 22 },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    actions: { gap: 10 },
    statusRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    statusText: { color: colors.text, fontSize: 16, fontWeight: "600" },
    liveBox: { gap: 8, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 110 },
    liveHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    liveText: { color: colors.text, fontSize: 20, lineHeight: 30 },
    bigButton: { minHeight: 88, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 12, paddingHorizontal: 20 },
    bigButtonText: { color: colors.white, fontSize: 22, fontWeight: "800" },
    recent: { gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    recentTitle: { color: colors.textSecondary, fontSize: 13, fontWeight: "700" },
    sectionTitle: { color: colors.text, fontSize: 24, fontWeight: "800" },
    list: { gap: 12 },
    savedRow: { gap: 4, padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    savedWord: { color: colors.text, fontSize: 18, fontWeight: "700" },
    savedMeaning: { color: colors.text, fontSize: 16 },
    savedSentence: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  });
