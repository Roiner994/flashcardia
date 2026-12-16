import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { Button } from "@components/ui/Button";
import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import { ReportReason } from "@services/BooksService";
import { Deck } from "@types";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

const useSheetStyles = () => {
  const colors = useTheme();
  return { colors, styles: useMemo(() => createStyles(colors), [colors]) };
};

/** Elegir el mazo de las palabras de un libro (o crear «Libro: <título>»). */
export function DeckPickerSheet({
  visible,
  onClose,
  decks,
  currentId,
  bookTitle,
  busy,
  error,
  onPick,
  onPickNew,
}: {
  visible: boolean;
  onClose: () => void;
  decks: Deck[];
  currentId: string | null;
  bookTitle: string;
  busy: boolean;
  error: boolean;
  onPick: (id: string) => void;
  onPickNew: () => void;
}) {
  const { t } = useTranslation();
  const { colors, styles } = useSheetStyles();
  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {() => (
        <View style={styles.sheet}>
          <Text style={styles.title}>{t("books.deck.pickTitle")}</Text>
          <Text style={styles.body}>{t("books.deck.pickBody")}</Text>
          <TouchableOpacity style={styles.option} onPress={onPickNew} disabled={busy} accessibilityRole="button" accessibilityLabel={t("books.deck.newDeck", { title: bookTitle })}>
            <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
            <Text style={styles.optionText} numberOfLines={1}>
              {t("books.deck.newDeck", { title: bookTitle })}
            </Text>
          </TouchableOpacity>
          {decks.map((deck) => (
            <TouchableOpacity key={deck.id} style={styles.option} onPress={() => onPick(deck.id)} disabled={busy} accessibilityRole="button" accessibilityLabel={deck.title}>
              <Ionicons name={deck.id === currentId ? "radio-button-on" : "radio-button-off"} size={20} color={deck.id === currentId ? colors.primary : colors.textSecondary} />
              <Text style={styles.optionText} numberOfLines={1}>
                {deck.title}
              </Text>
            </TouchableOpacity>
          ))}
          {busy ? <Text style={styles.body}>{t("books.deck.creating")}</Text> : null}
          {error ? <Text style={styles.error}>{t("books.deck.error")}</Text> : null}
          <Button title={t("books.close")} variant="ghost" style={styles.flat} onPress={onClose} />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

/** Compartir con la comunidad: declaración de derechos obligatoria. */
export function ShareSheet({ visible, onClose, busy, error, onConfirm }: { visible: boolean; onClose: () => void; busy: boolean; error: boolean; onConfirm: () => void }) {
  const { t } = useTranslation();
  const { colors, styles } = useSheetStyles();
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (!visible) setChecked(false);
  }, [visible]);
  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {() => (
        <View style={styles.sheet}>
          <Text style={styles.title}>{t("books.share.title")}</Text>
          <Text style={styles.body}>{t("books.share.body")}</Text>
          <TouchableOpacity
            style={styles.option}
            onPress={() => setChecked((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={t("books.share.declaration")}
          >
            <Ionicons name={checked ? "checkbox" : "square-outline"} size={24} color={checked ? colors.primary : colors.textSecondary} />
            <Text style={[styles.optionText, styles.wrap]}>{t("books.share.declaration")}</Text>
          </TouchableOpacity>
          {error ? <Text style={styles.error}>{t("books.share.error")}</Text> : null}
          <Button title={t("books.share.confirm")} disabled={!checked || busy} loading={busy} style={styles.flat} onPress={onConfirm} />
          <Button title={t("books.cancel")} variant="ghost" style={styles.flat} onPress={onClose} />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

const REASONS: ReportReason[] = ["rights", "inappropriate", "broken", "other"];

/** Reportar un libro de la comunidad. */
export function ReportSheet({
  visible,
  onClose,
  busy,
  error,
  onSend,
}: {
  visible: boolean;
  onClose: () => void;
  busy: boolean;
  error: boolean;
  onSend: (reason: ReportReason, note: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, styles } = useSheetStyles();
  const [reason, setReason] = useState<ReportReason>("rights");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!visible) setNote("");
  }, [visible]);
  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {() => (
        <View style={styles.sheet}>
          <Text style={styles.title}>{t("books.report.title")}</Text>
          <Text style={styles.body}>{t("books.report.body")}</Text>
          {REASONS.map((value) => (
            <TouchableOpacity key={value} style={styles.option} onPress={() => setReason(value)} accessibilityRole="radio" accessibilityState={{ selected: reason === value }}>
              <Ionicons name={reason === value ? "radio-button-on" : "radio-button-off"} size={20} color={reason === value ? colors.primary : colors.textSecondary} />
              <Text style={[styles.optionText, styles.wrap]}>{t(`books.report.reasons.${value}`)}</Text>
            </TouchableOpacity>
          ))}
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder={t("books.report.note")}
            placeholderTextColor={colors.textSecondary}
            maxLength={300}
            multiline
            accessibilityLabel={t("books.report.note")}
          />
          {error ? <Text style={styles.error}>{t("books.report.error")}</Text> : null}
          <Button title={t("books.report.send")} disabled={busy} loading={busy} style={styles.flat} onPress={() => onSend(reason, note)} />
          <Button title={t("books.cancel")} variant="ghost" style={styles.flat} onPress={onClose} />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    sheet: { gap: 12, paddingBottom: 8 },
    title: { color: colors.text, fontSize: 20, fontWeight: "800" },
    body: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 6 },
    optionText: { color: colors.text, fontSize: 16, flexShrink: 1 },
    wrap: { flex: 1 },
    error: { color: colors.error, fontSize: 14 },
    flat: { shadowOpacity: 0, elevation: 0 },
    input: {
      minHeight: 72,
      borderRadius: 12,
      backgroundColor: colors.surfaceMuted,
      color: colors.text,
      padding: 12,
      fontSize: 15,
      textAlignVertical: "top",
    },
  });
