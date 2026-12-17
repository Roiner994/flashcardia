import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import type { SubtitleLine } from "@lib/subtitles";
import React, { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  visible: boolean;
  lines: SubtitleLine[];
  currentIndex: number;
  onPick: (index: number) => void;
  onClose: () => void;
}

const ROW_H = 64;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Lista completa del archivo: tocar una línea = «voy aquí» (control manual, funciona sin micrófono). */
export function SubtitleListSheet({ visible, lines, currentIndex, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const ref = useRef<FlatList<SubtitleLine>>(null);

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose} withoutPadding>
      {() => (
        <View style={styles.sheet}>
          <Text style={styles.title} accessibilityRole="header">{t("watch.subs.listTitle")}</Text>
          <FlatList
            ref={ref}
            data={lines}
            keyExtractor={(_, i) => String(i)}
            style={styles.list}
            getItemLayout={(_, i) => ({ length: ROW_H, offset: ROW_H * i, index: i })}
            initialScrollIndex={currentIndex > 2 ? currentIndex - 2 : 0}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={[styles.row, index === currentIndex && styles.rowCurrent]}
                onPress={() => {
                  onPick(index);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={`${mmss(item.start)} ${item.text}`}
                testID="sub-list-row"
              >
                <Text style={styles.time}>{mmss(item.start)}</Text>
                <Text style={[styles.text, index === currentIndex && styles.textCurrent]} numberOfLines={2}>{item.text}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    sheet: { maxHeight: "92%", paddingTop: 8 },
    title: { color: colors.text, fontSize: 18, fontWeight: "700", paddingHorizontal: 20, paddingBottom: 8 },
    list: { height: 480 },
    row: { height: ROW_H, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20 },
    rowCurrent: { backgroundColor: colors.surface },
    time: { width: 48, color: colors.textSecondary, fontSize: 14, fontVariant: ["tabular-nums"] },
    text: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 22 },
    textCurrent: { fontWeight: "700" },
  });
