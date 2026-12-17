import { AnimatedBottomSheet } from "@components/ui/AnimatedBottomSheet";
import { BottomSheetHeader } from "@components/ui/BottomSheetHeader";
import { Button } from "@components/ui/Button";
import { legalUrl } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Linking, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface TermsSheetProps {
  visible: boolean;
  busy?: boolean;
  error?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

/** Pide aceptar las condiciones de uso antes de publicar un mazo o usar Comunidad. */
export function TermsSheet({ visible, busy, error, onAccept, onDecline }: TermsSheetProps) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <AnimatedBottomSheet visible={visible} onClose={onDecline}>
      {() => (
        <View style={styles.box} testID="terms-sheet">
          <BottomSheetHeader title={t("store.legal.termsSheetTitle")} onClose={onDecline} />
          <Text style={styles.body}>{t("store.legal.termsSheetBody")}</Text>
          <View style={styles.links}>
            <TouchableOpacity onPress={() => Linking.openURL(legalUrl("terms", i18n.language))} accessibilityRole="link">
              <Text style={styles.link}>{t("store.legal.terms")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openURL(legalUrl("privacy", i18n.language))} accessibilityRole="link">
              <Text style={styles.link}>{t("store.legal.privacy")}</Text>
            </TouchableOpacity>
          </View>
          {error ? <Text style={styles.error}>{t("store.legal.acceptError")}</Text> : null}
          <Button title={t("store.legal.accept")} loading={busy} onPress={onAccept} testID="terms-accept" />
          <Button title={t("store.legal.notNow")} variant="ghost" onPress={onDecline} testID="terms-decline" />
        </View>
      )}
    </AnimatedBottomSheet>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    box: { gap: 12, paddingBottom: 8 },
    body: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
    links: { flexDirection: "row", gap: 20 },
    link: { color: colors.primary, fontSize: 15, fontWeight: "600" },
    error: { color: colors.error, fontSize: 14 },
  });
