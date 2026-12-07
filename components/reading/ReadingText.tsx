import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { Selection } from "@hooks/useReader";
import { normalizeWord } from "@services/DictionaryService";
import { sentenceAt, tokenize, wordForms } from "@services/ReadingService";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  paragraphs: string[];
  selectedKey: string | null;
  isHighlighted: (word: string) => boolean;
  /** Entradas de varias palabras, ya normalizadas: [{ parts: ["boarding","pass"], bold }]. */
  phrases?: { parts: string[]; bold: boolean }[];
  isReadingWord: (word: string) => boolean;
  onSelect: (selection: Selection) => void;
}

export function ReadingText({ paragraphs, selectedKey, isHighlighted, phrases, isReadingWord, onSelect }: Props) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const tokenized = useMemo(() => paragraphs.map((p) => tokenize(p)), [paragraphs]);

  // Por párrafo: cada ficha que cae dentro de una entrada de varias palabras («boarding pass»),
  // incluido el espacio de en medio, con el texto completo de la frase tal como aparece.
  const inPhrase = useMemo(
    () =>
      tokenized.map((tokens, p) => {
        const hits = new Map<number, { text: string; bold: boolean }>();
        if (!phrases?.length) return hits;
        const words = tokens.map((token, index) => ({ token, index })).filter((item) => item.token.isWord);
        for (let start = 0; start < words.length; start++) {
          for (const phrase of phrases) {
            const { parts } = phrase;
            if (start + parts.length > words.length) continue;
            const matches = parts.every((part, offset) => {
              const text = normalizeWord(words[start + offset].token.text);
              // La última palabra admite terminaciones simples («boarding passes»).
              return offset === parts.length - 1 ? wordForms(text).includes(part) : text === part;
            });
            if (!matches) continue;
            const first = words[start];
            const last = words[start + parts.length - 1];
            // Entre las palabras solo puede haber espacios: «boarding. Pass» no es la frase.
            const onlySpaces = tokens.slice(first.index, last.index + 1).every((t) => t.isWord || !t.text.trim());
            if (!onlySpaces) continue;
            const text = paragraphs[p].slice(first.token.start, last.token.start + last.token.text.length);
            for (let i = first.index; i <= last.index; i++) hits.set(i, { text, bold: phrase.bold });
          }
        }
        return hits;
      }),
    [tokenized, phrases, paragraphs],
  );

  return (
    <View style={styles.wrap}>
      {tokenized.map((tokens, p) => (
        <Text key={p} style={styles.paragraph}>
          {tokens.map((token, i) => {
            const phrase = inPhrase[p].get(i);
            if (!token.isWord) {
              // El espacio dentro de una frase del mazo se resalta igual, para que se lea como una sola pieza.
              return phrase ? (
                <Text key={`${p}:${i}`} style={styles.highlight}>
                  {token.text}
                </Text>
              ) : (
                token.text
              );
            }
            const key = `${p}:${i}`;
            const selected = key === selectedKey;
            return (
              <Text
                key={key}
                onPress={() =>
                  onSelect({
                    key,
                    word: phrase?.text ?? token.text,
                    sentence: sentenceAt(paragraphs[p], token.start),
                  })
                }
                style={[
                  (isHighlighted(token.text) || !!phrase) && styles.highlight,
                  (isReadingWord(token.text) || phrase?.bold) && styles.readingWord,
                  selected && styles.selected,
                ]}
              >
                {token.text}
              </Text>
            );
          })}
        </Text>
      ))}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    wrap: {
      gap: 20,
    },
    paragraph: {
      color: colors.text,
      fontSize: 18,
      lineHeight: 29,
    },
    highlight: {
      backgroundColor: colors.primary + "26",
    },
    readingWord: {
      fontWeight: "700",
    },
    selected: {
      backgroundColor: colors.primary,
      color: colors.white,
    },
  });
