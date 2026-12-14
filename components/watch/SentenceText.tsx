import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { phrasesIn } from "@lib/phrases";
import React, { useMemo } from "react";
import { StyleProp, StyleSheet, Text, TextStyle } from "react-native";

const WORD_RE = /\p{L}+(?:['’\-]\p{L}+)*/gu;

interface Props {
  text: string;
  /** Palabra tocada: la ficha la pide; `phrase` es el phrasal verb o modismo de esta frase que la contiene. */
  onSelect: (word: string, phrase: string | null) => void;
  selectedWord?: string | null;
  style?: StyleProp<TextStyle>;
}

/**
 * Una frase con cada palabra tocable. Los phrasal verbs y modismos (lista local, sin IA) van subrayados:
 * tocar cualquiera de sus palabras ofrece guardar la frase completa.
 */
export function SentenceText({ text, onSelect, selectedWord, style }: Props) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const parts = useMemo(() => {
    const words: { text: string; start: number; end: number }[] = [];
    WORD_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = WORD_RE.exec(text)) !== null) words.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    let matches: ReturnType<typeof phrasesIn> = [];
    try {
      matches = phrasesIn(text);
    } catch (e) {
      console.warn("phrases failed", e);
    }
    // índice de palabra -> texto de la frase (de la primera a la última palabra, tal como aparece)
    const inPhrase = new Map<number, string>();
    for (const match of matches) {
      const first = words[match.from];
      const last = words[match.to];
      if (!first || !last) continue;
      const phraseText = text.slice(first.start, last.end);
      match.idx.forEach((i) => inPhrase.set(i, phraseText));
    }
    const out: { key: string; text: string; word?: string; phrase?: string | null }[] = [];
    let cursor = 0;
    words.forEach((w, i) => {
      if (w.start > cursor) out.push({ key: `g${i}`, text: text.slice(cursor, w.start) });
      out.push({ key: `w${i}`, text: w.text, word: w.text, phrase: inPhrase.get(i) ?? null });
      cursor = w.end;
    });
    if (cursor < text.length) out.push({ key: "tail", text: text.slice(cursor) });
    return out;
  }, [text]);

  return (
    <Text style={[styles.sentence, style]}>
      {parts.map((p) =>
        p.word ? (
          <Text
            key={p.key}
            onPress={() => onSelect(p.word as string, p.phrase ?? null)}
            style={[p.phrase ? styles.phrase : null, selectedWord && selectedWord.toLowerCase() === p.word.toLowerCase() ? styles.selected : null]}
            accessibilityRole="button"
            accessibilityLabel={p.word}
            suppressHighlighting
          >
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    sentence: {
      color: colors.text,
      fontSize: 20,
      lineHeight: 32,
    },
    phrase: {
      textDecorationLine: "underline",
      textDecorationStyle: "dotted",
      fontWeight: "700",
    },
    selected: {
      backgroundColor: colors.primary,
      color: colors.white,
    },
  });
