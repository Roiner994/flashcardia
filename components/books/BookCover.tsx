import type { BookCoverTone, BookLevel } from "@services/BooksService";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

// Portadas sin imágenes: color liso oscuro de una paleta fija + inicial del título + nivel como etiqueta neutra.
// El texto claro tiene contraste de al menos 7:1 sobre cada tono, en tema claro y oscuro.
export const COVER_TONES: Record<BookCoverTone, string> = {
  ink: "#2B2540",
  plum: "#3A2A45",
  moss: "#2A3A30",
  slate: "#263140",
  clay: "#45302A",
  night: "#1F2A3A",
};
const COVER_TEXT = "#F5F4F8";

interface Props {
  title: string;
  tone: BookCoverTone;
  level?: BookLevel | null;
  size?: "sm" | "lg";
  /** Imagen de portada; si falla o no hay, se ve el color con la inicial. */
  imageUrl?: string | null;
}

export function BookCover({ title, tone, level, size = "sm", imageUrl }: Props) {
  const large = size === "lg";
  const [failed, setFailed] = React.useState(false);
  const showImage = !!imageUrl && !failed;
  const initial = (title.trim().replace(/^(the|a|an)\s+/i, "")[0] ?? title.trim()[0] ?? "?").toUpperCase();
  return (
    <View
      style={[styles.cover, large ? styles.coverLarge : styles.coverSmall, { backgroundColor: COVER_TONES[tone] ?? COVER_TONES.ink }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {showImage ? (
        <Image source={{ uri: imageUrl as string }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
      ) : (
        <Text style={[styles.initial, large ? styles.initialLarge : styles.initialSmall]}>{initial}</Text>
      )}
      {level ? (
        <View style={[styles.tag, showImage && styles.tagOnImage]}>
          <Text style={[styles.tagText, large && styles.tagTextLarge]}>{level}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { borderRadius: 12, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  coverSmall: { width: 64, height: 88 },
  coverLarge: { width: 132, height: 184, borderRadius: 16 },
  initial: { color: COVER_TEXT, fontWeight: "800" },
  initialSmall: { fontSize: 30 },
  initialLarge: { fontSize: 64 },
  tag: { position: "absolute", bottom: 6, right: 6, backgroundColor: "rgba(255,255,255,0.16)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  tagOnImage: { backgroundColor: "rgba(15,14,23,0.78)" },
  tagText: { color: COVER_TEXT, fontSize: 10, fontWeight: "700" },
  tagTextLarge: { fontSize: 13, paddingHorizontal: 2 },
});
