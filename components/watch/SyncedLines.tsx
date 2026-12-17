import { SentenceText } from "@components/watch/SentenceText";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { useSyncedSubtitles } from "@hooks/useSyncedSubtitles";
import { useTheme } from "@hooks/useThemeColor";
import { ApiError } from "@services/ApiClient";
import { YouTubeService } from "@services/YouTubeService";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Sync = ReturnType<typeof useSyncedSubtitles>;
type TranslateState = "idle" | "loading" | "done" | "limit" | "error";

interface Props {
  sync: Sync;
  selectedSentence: string | null;
  selectedWord: string | null;
  onSelect: (word: string, phrase: string | null, sentence: string) => void;
  onOpenList: () => void;
}

/** La línea actual del archivo en grande, las dos anteriores encima, estado de sincronía y control manual. */
export function SyncedLines({ sync, selectedSentence, selectedWord, onSelect, onOpenList }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { lines, lineIndex, status, note } = sync;
  const current = lineIndex >= 0 ? lines[lineIndex] : null;
  const before = lineIndex >= 0 ? lines.slice(Math.max(0, lineIndex - 2), lineIndex) : [];

  const [tr, setTr] = useState<{ es: string; state: TranslateState }>({ es: "", state: "idle" });
  useEffect(() => setTr({ es: "", state: "idle" }), [lineIndex]);

  const translate = async () => {
    if (!current) return;
    setTr({ es: "", state: "loading" });
    try {
      const [es] = await YouTubeService.translate([current.text.slice(0, 300)]);
      setTr({ es: es ?? "", state: es ? "done" : "error" });
    } catch (e) {
      setTr({ es: "", state: e instanceof ApiError && e.code === "daily_limit" ? "limit" : "error" });
    }
  };

  const statusLabel = status === "off" || status === "searching" ? t("watch.subs.searching") : t(`watch.subs.${status}`);
  const statusRow = (
    <View style={styles.statusRow} accessibilityLiveRegion="polite">
      <View style={[styles.dot, { backgroundColor: status === "synced" ? colors.success : colors.textSecondary }]} />
      <Text style={styles.statusText} testID="sync-status">{statusLabel}</Text>
    </View>
  );

  return (
    <View style={styles.wrap} testID="synced-lines">
      {status === "paused" ? (
        <TouchableOpacity onPress={sync.resumeFromPause} accessibilityRole="button" accessibilityLabel={t("watch.subs.paused")} testID="sync-resume">
          {statusRow}
        </TouchableOpacity>
      ) : (
        statusRow
      )}
      {note ? <Text style={styles.hint} testID="sync-note">{t(`watch.subs.${note === "no_session" ? "noSession" : note === "limit" ? "limit" : "noMic"}`)}</Text> : null}

      <View style={styles.card}>
        {before.map((l, i) => (
          <Text key={`${lineIndex}-${i}`} style={styles.before} testID="sync-before">{l.text}</Text>
        ))}
        {current ? (
          <View testID="sync-current">
            <SentenceText
              text={current.text}
              style={styles.current}
              selectedWord={selectedSentence === current.text ? selectedWord : null}
              onSelect={(word, phrase) => onSelect(word, phrase, current.text)}
            />
            {tr.state === "done" ? <Text style={styles.es} testID="sync-translation">{tr.es}</Text> : null}
            {tr.state === "limit" ? <Text style={styles.hint}>{t("watch.subs.translateLimit")}</Text> : null}
            {tr.state === "error" ? <Text style={styles.hint}>{t("watch.subs.translateError")}</Text> : null}
            {tr.state !== "done" ? (
              <TouchableOpacity onPress={translate} disabled={tr.state === "loading"} style={styles.link} accessibilityRole="button" testID="sync-translate">
                <Text style={styles.linkText}>{tr.state === "loading" ? t("watch.subs.translating") : t("watch.subs.translate")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <Text style={styles.hint}>{note === "no_mic" ? t("watch.subs.noMic") : status === "searching" || status === "off" ? t("watch.subs.searching") : t("watch.subs.waiting")}</Text>
        )}
      </View>

      <View style={styles.buttons}>
        <Button title={t("watch.subs.back2")} size="sm" variant="outline" onPress={() => sync.nudge(-2)} style={styles.flat} testID="sync-back" />
        <Button title={t("watch.subs.fwd2")} size="sm" variant="outline" onPress={() => sync.nudge(2)} style={styles.flat} testID="sync-fwd" />
        <Button title={t("watch.subs.list")} size="sm" variant="outline" icon="list" onPress={onOpenList} style={styles.flat} testID="sync-list" />
      </View>
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    wrap: { gap: 14 },
    statusRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    statusText: { color: colors.text, fontSize: 16, fontWeight: "600" },
    hint: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    card: { gap: 10, padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, minHeight: 140 },
    before: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    current: { fontSize: 24, lineHeight: 34 },
    es: { color: colors.textSecondary, fontSize: 17, lineHeight: 25, marginTop: 6 },
    link: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
    linkText: { color: colors.primary, fontSize: 15, fontWeight: "700" },
    buttons: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    flat: { shadowOpacity: 0, elevation: 0 },
  });
