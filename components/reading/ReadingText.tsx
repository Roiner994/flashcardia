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
  /** Entradas del mazo de varias palabras, ya normalizadas: [["boarding","pass"]]. */
  phrases?: string[][];
  isReadingWord: (word: string) => boolean;
  onSelect: (selection: Selection) => void;
}

export function ReadingText({ paragraphs, selectedKey, isHighlighted, phrases, isReadingWord, onSelect }: Props) {
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const tokenized = useMemo(() => paragraphs.map((p) => tokenize(p)), [paragraphs]);

  // Índices de las palabras que forman parte de una entrada de varias palabras («boarding pass»).
  const inPhrase = useMemo(
    () =>
      tokenized.map((tokens) => {
        const hits = new Set<number>();
        if (!phrases?.length) return hits;
        const words = tokens.map((token, index) => ({ token, index })).filter((item) => item.token.isWord);
        for (let start = 0; start < words.length; start++) {
          for (const phrase of phrases) {
            if (start + phrase.length > words.length) continue;
            const matches = phrase.every((part, offset) => {
              const text = normalizeWord(words[start + offset].token.text);
              // La última palabra admite terminaciones simples («boarding passes»).
              return offset === phrase.length - 1 ? wordForms(text).includes(part) : text === part;
            });
            if (matches) phrase.forEach((_, offset) => hits.add(words[start + offset].index));
          }
        }
        return hits;
      }),
    [tokenized, phrases],
  );

  return (
    <View style={styles.wrap}>
      {tokenized.map((tokens, p) => (
        <Text key={p} style={styles.paragraph}>
          {tokens.map((token, i) => {
            if (!token.isWord) return token.text;
            const key = `${p}:${i}`;
            const selected = key === selectedKey;
            return (
              <Text
                key={key}
                onPress={() =>
                  onSelect({ key, word: token.text, sentence: sentenceAt(paragraphs[p], token.start) })
                }
                style={[
                  (isHighlighted(token.text) || inPhrase[p].has(i)) && styles.highlight,
                  isReadingWord(token.text) && styles.readingWord,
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
