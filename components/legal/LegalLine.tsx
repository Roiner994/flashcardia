import { legalUrl } from "@constants/AppConstants";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Linking, StyleSheet, Text } from "react-native";

/** «Al continuar aceptas las Condiciones y la Privacidad», con los dos enlaces. */
export function LegalLine() {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const parts = t("store.legal.agreeLine", { terms: "\u0001", privacy: "\u0002" }).split(/(\u0001|\u0002)/);
  return (
    <Text style={styles.line} testID="auth-legal">
      {parts.map((part, i) =>
        part === "\u0001" ? (
          <Text key={i} style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(legalUrl("terms", i18n.language))}>
            {t("store.legal.terms")}
          </Text>
        ) : part === "\u0002" ? (
          <Text key={i} style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(legalUrl("privacy", i18n.language))}>
            {t("store.legal.privacy")}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    line: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 16 },
    link: { color: colors.primary, fontWeight: "600" },
  });
