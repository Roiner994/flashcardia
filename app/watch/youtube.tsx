import { WordSheet } from "@components/reading/WordSheet";
import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { SentenceText } from "@components/watch/SentenceText";
import { YouTubePlayer } from "@components/watch/YouTubePlayer";
import type { YouTubePlayerHandle } from "@components/watch/youtubePlayerTypes";
import { CONTENT_MAX_WIDTH, HIDE_YOUTUBE } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useStore } from "@store/useStore";
import { SubMode, useYouTubeSession } from "@hooks/useYouTubeSession";
import { useTheme } from "@hooks/useThemeColor";
import { useWatchLookup, WatchSelection } from "@hooks/useWatchLookup";
import { compare, CompareResult } from "@lib/compare";
import { extractYouTubeId, youtubeLinkAt } from "@lib/youtube";
import { useGoLogin } from "@hooks/useGoLogin";
import { Redirect, Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Video de ejemplo con subtítulos en inglés (charla TED de Tim Urban). */
const EXAMPLE_VIDEO = "https://www.youtube.com/watch?v=arj7oStGLkU";

type DictationPhase = "off" | "listening" | "typing" | "result";

/** Desde este ancho el video va a la izquierda y los subtítulos a la derecha. */
const WIDE_BREAKPOINT = 1024;
/** Alto de la cabecera y de la barra de botones sobre el video (para calcular cuánto cabe). */
const HEADER_H = 56;
const TOOLBAR_H = 48;
const PAGE_PAD = 20;
const WIDE_GAP = 20;
const SUBS_PANE_MIN = 340;
const SUBS_PANE_MAX = 440;

export default function YouTubeGate() {
  if (HIDE_YOUTUBE) return <Redirect href="/" />;
  return <YouTubeScreen />;
}

function YouTubeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const params = useLocalSearchParams<{ url?: string; dictation?: string }>();
  const { width: winW, height: winH } = useWindowDimensions();
  const wide = winW >= WIDE_BREAKPOINT;
  // Cine: video a todo el ancho y fijo arriba. Subtítulos: opciones plegadas por defecto.
  const [cinema, setCinema] = useState(false);
  const [showSubs, setShowSubs] = useState(false);

  const [link, setLink] = useState(params.url ?? "");
  const [videoId, setVideoId] = useState<string | null>(() => (params.url ? extractYouTubeId(params.url) : null));
  const [badLink, setBadLink] = useState(false);
  const [enMode, setEnMode] = useState<SubMode>("show");
  const [esMode, setEsMode] = useState<SubMode>("show");
  const [revealed, setRevealed] = useState<{ en: number; es: number }>({ en: -1, es: -1 });
  const [dictation, setDictation] = useState<DictationPhase>("off");
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<CompareResult | null>(null);
  const dictIndex = useRef(-1);

  const player = useRef<YouTubePlayerHandle>(null);
  const s = useYouTubeSession(videoId);
  const setLastOpened = useStore((st) => st.setLastOpened);

  useEffect(() => {
    if (!videoId || !s.title) return;
    setLastOpened({
      kind: "video",
      title: s.title,
      href: `/watch/youtube?url=${encodeURIComponent(youtubeLinkAt(videoId, 0))}`,
      at: new Date().toISOString(),
    });
  }, [videoId, s.title, setLastOpened]);
  const lookup = useWatchLookup({
    title: s.title,
    sourceUrl: (sel: WatchSelection) => (videoId ? youtubeLinkAt(videoId, sel.at ?? 0) : null),
  });

  // Enlace que llega por «Compartir» con la pantalla ya abierta.
  useEffect(() => {
    if (params.url) {
      setLink(params.url);
      const id = extractYouTubeId(params.url);
      if (id) setVideoId(id);
    }
  }, [params.url]);

  const load = () => {
    const id = extractYouTubeId(link);
    setBadLink(!id);
    if (id) {
      setDictation("off");
      setVideoId(id);
    }
  };

  const goLogin = useGoLogin();

  // Modo dictado: al terminar la línea el video se pausa y se espera lo que escribas.
  const handleTime = s.onTime;
  useEffect(() => {
    if (dictation !== "listening" || dictIndex.current < 0) return;
    const line = s.lines[dictIndex.current];
    if (line && s.time >= line.end - 0.05) {
      player.current?.pause();
      setDictation("typing");
    }
  }, [dictation, s.time, s.lines]);

  const startDictationAt = (i: number) => {
    const line = s.lines[i];
    if (!line) return;
    dictIndex.current = i;
    setTyped("");
    setResult(null);
    setDictation("listening");
    player.current?.seekTo(line.start);
    player.current?.play();
  };
  const autoDictation = useRef(false);
  useEffect(() => {
    // Practicar › Dictado: al cargar las líneas del video, el dictado ya queda encendido.
    if (params.dictation !== "1" || autoDictation.current || dictation !== "off" || s.lines.length === 0) return;
    const timer = setTimeout(() => {
      autoDictation.current = true;
      toggleDictation();
    }, 600);
    return () => clearTimeout(timer);
  }, [params.dictation, s.lines.length, dictation]);
  const toggleDictation = () => {
    if (dictation !== "off") {
      setDictation("off");
      player.current?.play();
      return;
    }
    const from = s.index >= 0 && !s.lines[s.index].silent ? s.index : s.nextAudibleAfter(Math.max(s.index, -1));
    if (from >= 0) startDictationAt(from);
  };
  const checkDictation = () => {
    const line = s.lines[dictIndex.current];
    if (!line) return;
    setResult(compare(line.en, typed) as CompareResult);
    setDictation("result");
  };
  const nextDictation = () => {
    const next = s.nextAudibleAfter(dictIndex.current);
    if (next >= 0) startDictationAt(next);
    else setDictation("off");
  };

  const select = (word: string, phrase: string | null) => {
    if (!s.current) return;
    player.current?.pause();
    lookup.select({ word, sentence: s.current.en, phrase, at: s.current.start });
  };

  const modeChips = (value: SubMode, set: (m: SubMode) => void, label: string) => (
    <View style={styles.modeRow}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {(["show", "blur", "hide"] as SubMode[]).map((m) => (
          <TouchableOpacity key={m} style={[styles.chip, value === m && styles.chipSelected]} onPress={() => set(m)} accessibilityRole="button" accessibilityState={{ selected: value === m }} accessibilityLabel={`${label}: ${t(`watch.yt.${m}`)}`}>
            <Text style={[styles.chipText, value === m && styles.chipTextSelected]}>{t(`watch.yt.${m}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderSub = (kind: "en" | "es", row = false) => {
    const mode = kind === "en" ? enMode : esMode;
    const text = kind === "en" ? s.current?.en : s.current ? s.currentEs : "";
    if (mode === "hide") return null;
    // En dictado no se enseña la frase (ni su traducción) hasta comparar: sería la respuesta.
    if (dictation !== "off") return null;
    const isRevealed = revealed[kind] === s.index;
    const blurred = mode === "blur" && !isRevealed;
    return (
      <View style={[styles.subBox, row && styles.subBoxRow]} testID={`sub-${kind}`}>
        <Text style={styles.subLabel}>{t(kind === "en" ? "watch.yt.english" : "watch.yt.spanish")}</Text>
        {!text ? (
          <Text style={styles.subPlaceholder}>{kind === "es" && s.translating && s.current ? t("watch.yt.translating") : t("watch.yt.noLine")}</Text>
        ) : blurred ? (
          <Text style={[styles.sub, styles.blurred]} onPress={() => setRevealed((r) => ({ ...r, [kind]: s.index }))} accessibilityRole="button" accessibilityLabel={t("watch.yt.revealHint")}>
            {text}
          </Text>
        ) : kind === "en" ? (
          <SentenceText text={text} onSelect={select} selectedWord={lookup.selection?.sentence === text ? lookup.selection.word : null} />
        ) : (
          <Text style={styles.sub}>{text}</Text>
        )}
      </View>
    );
  };

  const renderDictation = () => {
    const line = s.lines[dictIndex.current];
    return (
      <View style={styles.dictBox} testID="dictation">
        <Text style={styles.hint}>{t("watch.yt.dictationHint")}</Text>
        {dictation === "typing" || dictation === "result" ? (
          <>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              editable={dictation === "typing"}
              placeholder={t("watch.yt.dictationType")}
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel={t("watch.yt.dictationType")}
              multiline
            />
            {dictation === "typing" ? (
              <View style={styles.rowButtons}>
                <Button title={t("watch.yt.dictationReplay")} variant="outline" icon="refresh" size="sm" onPress={() => startDictationAt(dictIndex.current)} style={styles.flat} />
                <Button title={t("watch.yt.dictationCheck")} icon="checkmark" size="sm" onPress={checkDictation} style={styles.flat} testID="dictation-check" />
              </View>
            ) : null}
          </>
        ) : null}
        {dictation === "result" && result && line ? (
          <View style={styles.resultBox} accessibilityLiveRegion="polite" testID="dictation-result">
            <Text style={styles.score}>{t("watch.yt.dictationScore", { score: result.score })}</Text>
            <Text style={styles.resultText}>
              {result.words.map((w, i) => (
                <Text key={i} style={w.status === "ok" ? styles.wOk : w.status === "almost" ? styles.wAlmost : styles.wWrong}>
                  {w.text}
                  {w.status === "wrong" || w.status === "missing" ? " ✗" : w.status === "almost" ? " ~" : ""}{" "}
                </Text>
              ))}
            </Text>
            <Button title={t("watch.yt.dictationNext")} icon="arrow-forward" size="sm" onPress={nextDictation} style={styles.flat} testID="dictation-next" />
          </View>
        ) : null}
      </View>
    );
  };

  const renderError = () => {
    const code = s.errorCode ?? "fetch_failed";
    return (
      <View style={styles.notice} accessibilityLiveRegion="assertive" testID="yt-error">
        <View style={styles.row}>
          <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
          <Text style={styles.noticeTitle}>{t(`watch.yt.errors.${code}.title`)}</Text>
        </View>
        <Text style={styles.noticeText}>{t(`watch.yt.errors.${code}.body`)}</Text>
        {Platform.OS === "web" && code !== "not_logged_in" && code !== "network" ? <Text style={styles.hint}>{t("watch.yt.extensionHint")}</Text> : null}
        <View style={styles.actions}>
          {code === "not_logged_in" ? (
            <Button title={t("watch.goLogin")} onPress={goLogin} style={styles.flat} />
          ) : code === "network" || code === "fetch_failed" || code === "unavailable" ? (
            <Button title={t("watch.retry")} icon="refresh" onPress={s.retry} style={styles.flat} />
          ) : null}
          {code !== "not_logged_in" ? <Button title={t("watch.yt.useCompanion")} variant={code === "network" || code === "fetch_failed" || code === "unavailable" ? "outline" : "primary"} icon="mic" onPress={() => router.replace("/watch" as never)} style={styles.flat} testID="use-companion" /> : null}
        </View>
      </View>
    );
  };

  const renderLinkField = (label: string) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={link}
        onChangeText={(v) => {
          setLink(v);
          setBadLink(false);
        }}
        onSubmitEditing={load}
        placeholder={t("watch.yt.linkPlaceholder")}
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        accessibilityLabel={label}
        testID="yt-link"
      />
      {badLink ? <Text style={styles.errorText}>{t("watch.yt.badLink")}</Text> : null}
      <Button title={t("watch.yt.load")} icon="play" onPress={load} style={styles.flat} testID="yt-load" />
    </View>
  );

  const toolButton = (icon: React.ComponentProps<typeof Ionicons>["name"], label: string, active: boolean, onPress: () => void, a11y: string, testID: string) => (
    <TouchableOpacity style={[styles.tool, active && styles.toolActive]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={a11y} testID={testID}>
      <Ionicons name={icon} size={18} color={active ? colors.white : colors.text} />
      <Text style={[styles.toolText, active && styles.toolTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  // Lo que se ve cuando hay video: el reproductor y la lista de frases no cambian de lugar en el árbol
  // (así el video no se recarga al activar Cine); solo cambian los estilos.
  const renderWatch = () => {
    const split = wide && !cinema;
    const cap = (winH - HEADER_H - TOOLBAR_H) * (wide ? 0.82 : 0.6);
    const subsPane = Math.min(SUBS_PANE_MAX, Math.max(SUBS_PANE_MIN, Math.round(winW * 0.28)));
    let videoW: number;
    if (split) videoW = Math.min(winW - WIDE_GAP * 3 - subsPane, ((winH - HEADER_H - TOOLBAR_H - 32) * 16) / 9);
    else if (wide) videoW = Math.min(winW, (cap * 16) / 9);
    else videoW = Math.min(cinema ? winW : winW - PAGE_PAD * 2, (cap * 16) / 9);
    videoW = Math.max(240, Math.floor(videoW));
    // Sin Cine y fuera de escritorio, frases y botones siguen el ancho del video (que puede ser menor por el alto).
    const columnW = !wide && !cinema ? videoW : undefined;
    const rowSubs = wide && cinema;
    return (
      <View style={[styles.body, split && styles.bodySplit]}>
        <View style={split ? { width: videoW } : styles.videoPane}>
          <View style={[styles.toolbar, !split && styles.toolbarPadded, !split && { maxWidth: videoW + PAGE_PAD * 2 }]}>
            {split ? (
              <Text style={styles.videoTitle} numberOfLines={1}>
                {s.title}
              </Text>
            ) : (
              <View style={styles.toolbarSpacer} />
            )}
            {toolButton("text-outline", t("watch.yt.subtitles"), showSubs, () => setShowSubs((v) => !v), t("watch.yt.subtitlesA11y"), "yt-subtitles-toggle")}
            {toolButton(cinema ? "contract-outline" : "expand-outline", t("watch.yt.cinema"), cinema, () => setCinema((v) => !v), t("watch.yt.cinemaA11y"), "yt-cinema-toggle")}
          </View>
          <View style={[styles.stage, cinema && styles.stageCinema]} testID="yt-stage">
            <View style={{ width: videoW }}>
              <YouTubePlayer ref={player} videoId={videoId as string} onTime={handleTime} radius={cinema ? 0 : 12} />
            </View>
          </View>
        </View>
        <ScrollView style={styles.subsPane} contentContainerStyle={split ? styles.subsContentSplit : styles.subsContent} keyboardShouldPersistTaps="handled" testID="yt-subs-pane">
          <View style={[styles.column, split && styles.columnSplit, columnW ? { maxWidth: columnW } : null]}>
            {!split && !cinema && s.title ? (
              <Text style={styles.videoTitleBlock} numberOfLines={2}>
                {s.title}
              </Text>
            ) : null}
            {showSubs ? (
              <View style={styles.settings} testID="yt-subtitle-options">
                {modeChips(enMode, setEnMode, t("watch.yt.english"))}
                {modeChips(esMode, setEsMode, t("watch.yt.spanish"))}
                {enMode === "blur" || esMode === "blur" ? <Text style={styles.hint}>{t("watch.yt.revealHint")}</Text> : null}
                <Text style={styles.hint}>{t("watch.tapHint")}</Text>
                <Text style={styles.hint}>{t("watch.yt.viewInVideo")}</Text>
              </View>
            ) : null}
            {dictation === "off" ? (
              <View style={rowSubs ? styles.subsRow : styles.subsStack}>
                {renderSub("en", rowSubs)}
                {renderSub("es", rowSubs)}
              </View>
            ) : null}
            <Button title={dictation === "off" ? t("watch.yt.dictation") : t("watch.yt.dictationOff")} variant="outline" icon="create-outline" onPress={toggleDictation} style={styles.flat} testID="dictation-toggle" />
            {dictation !== "off" ? renderDictation() : null}
            {renderLinkField(t("watch.yt.otherVideo"))}
          </View>
        </ScrollView>
      </View>
    );
  };

  const ready = !!videoId && s.phase === "ready";

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={t("watch.back")}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
          {t("watch.yt.title")}
        </Text>
        <View style={styles.iconButton} />
      </View>
      {ready ? (
        renderWatch()
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.column}>
            {renderLinkField(t("watch.yt.linkLabel"))}

            {!videoId ? (
              <View style={styles.howTo} testID="yt-howto">
                <Text style={styles.howToTitle}>{t("watch.yt.howToTitle")}</Text>
                {(["step1", "step2", "step3"] as const).map((k, i) => (
                  <View key={k} style={styles.howToRow}>
                    <View style={styles.howToNum}>
                      <Text style={styles.howToNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.howToText}>{t(`watch.yt.${k}`)}</Text>
                  </View>
                ))}
                <Button
                  title={t("watch.yt.tryExample")}
                  variant="outline"
                  icon="sparkles-outline"
                  onPress={() => {
                    setLink(EXAMPLE_VIDEO);
                    setBadLink(false);
                    setVideoId(extractYouTubeId(EXAMPLE_VIDEO));
                  }}
                  style={styles.flat}
                  testID="yt-example"
                />
              </View>
            ) : null}

            {videoId && s.phase === "loading" ? <Text style={styles.hint} accessibilityLiveRegion="polite">{t("watch.yt.loading")}</Text> : null}
            {videoId && s.phase === "error" ? renderError() : null}
          </View>
        </ScrollView>
      )}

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

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 56 },
    headerTitle: { flex: 1, textAlign: "center", color: colors.text, fontSize: 18, fontWeight: "700" },
    iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    scroll: { padding: PAGE_PAD, paddingBottom: 48 },
    column: { width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center", gap: 16 },
    columnSplit: { maxWidth: "100%" },
    body: { flex: 1 },
    bodySplit: { flexDirection: "row", gap: WIDE_GAP, padding: WIDE_GAP, paddingTop: 0 },
    videoPane: { width: "100%" },
    toolbar: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TOOLBAR_H, width: "100%", alignSelf: "center" },
    toolbarSpacer: { flex: 1 },
    toolbarPadded: { paddingHorizontal: PAGE_PAD },
    stage: { alignItems: "center", justifyContent: "center" },
    stageCinema: { backgroundColor: "#000" },
    subsPane: { flex: 1 },
    subsContent: { padding: PAGE_PAD, paddingBottom: 48 },
    subsContentSplit: { paddingTop: TOOLBAR_H, paddingBottom: 24 },
    subsStack: { gap: 16 },
    subsRow: { flexDirection: "row", gap: 16 },
    subBoxRow: { flex: 1 },
    tool: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    toolActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    toolText: { color: colors.text, fontSize: 14, fontWeight: "600" },
    toolTextActive: { color: colors.white },
    field: { gap: 8 },
    howTo: { marginTop: 28, gap: 14, padding: 18, borderRadius: 16, backgroundColor: colors.surface },
    howToTitle: { color: colors.text, fontSize: 17, fontWeight: "700" },
    howToRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    howToNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceMuted, alignItems: "center", justifyContent: "center" },
    howToNumText: { color: colors.text, fontSize: 13, fontWeight: "700" },
    howToText: { flex: 1, color: colors.textSecondary, fontSize: 15, lineHeight: 21 },
    label: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
    hint: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    errorText: { color: colors.error, fontSize: 14 },
    input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
    flat: { shadowOpacity: 0, elevation: 0 },
    videoTitleBlock: { color: colors.text, fontSize: 17, fontWeight: "700" },
    videoTitle: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "700" },
    subBox: { gap: 4, padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 84 },
    subLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: "700" },
    sub: { color: colors.text, fontSize: 20, lineHeight: 30 },
    subPlaceholder: { color: colors.textSecondary, fontSize: 20 },
    blurred: Platform.OS === "web"
      ? { color: "transparent", textShadowColor: colors.text, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } }
      : // Nativo: con color totalmente transparente iOS no dibuja la sombra; un alfa casi nulo sí.
        { color: "rgba(128,128,128,0.02)", textShadowColor: colors.text, textShadowRadius: 9, textShadowOffset: { width: 0, height: 0 } },
    settings: { gap: 12, padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    modeRow: { gap: 6 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { color: colors.text, fontSize: 14, fontWeight: "600" },
    chipTextSelected: { color: colors.white },
    notice: { gap: 10, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    noticeTitle: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "700" },
    noticeText: { color: colors.text, fontSize: 15, lineHeight: 22 },
    row: { flexDirection: "row", alignItems: "center", gap: 8 },
    actions: { gap: 10 },
    dictBox: { gap: 12, padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    rowButtons: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
    resultBox: { gap: 10 },
    score: { color: colors.text, fontSize: 20, fontWeight: "800" },
    resultText: { fontSize: 18, lineHeight: 28 },
    wOk: { color: colors.success },
    wAlmost: { color: colors.warning },
    wWrong: { color: colors.error, textDecorationLine: "underline" },
  });
