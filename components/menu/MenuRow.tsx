import { Colors } from "@constants/Colors";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@hooks/useThemeColor";
import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export interface MenuRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  /** Etiqueta neutra a la derecha (p. ej. «3 pendientes»). */
  tag?: string;
  onPress: () => void;
  testID?: string;
}

/** Fila de una lista del menú: ícono en círculo, título, texto corto y flecha. */
export function MenuRow({ icon, title, body, tag, onPress, testID }: MenuRowProps) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button" accessibilityLabel={title} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {body ? <Text style={styles.body}>{body}</Text> : null}
      </View>
      {tag ? <Text style={styles.tag}>{tag}</Text> : null}
      <Ionicons name="chevron-forward" size={20} color={colors.icon} />
    </TouchableOpacity>
  );
}

/** Contenedor que agrupa filas con divisores finos neutros. */
export function MenuGroup({ children }: { children: React.ReactNode }) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const items = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      {items.map((child, i) => (
        <React.Fragment key={i}>
          {i > 0 ? <View style={styles.divider} /> : null}
          {child}
        </React.Fragment>
      ))}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    group: { borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
    divider: { height: 1, backgroundColor: colors.border, marginLeft: 16 },
    icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceMuted },
    text: { flex: 1, gap: 2 },
    title: { color: colors.text, fontSize: 16, fontWeight: "700" },
    body: { color: colors.textSecondary, fontSize: 14 },
    tag: { color: colors.textSecondary, fontSize: 13, fontWeight: "600", backgroundColor: colors.surfaceMuted, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
  });
