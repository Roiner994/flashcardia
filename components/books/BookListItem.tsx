import { BookCover } from "@components/books/BookCover";
import { Colors } from "@constants/Colors";
import { useTheme } from "@hooks/useThemeColor";
import { BookSummary, bookCoverUrl, readingMinutes } from "@services/BooksService";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface Props {
  book: BookSummary;
  onPress: () => void;
  /** Línea extra bajo el título (autor de la comunidad, estado, etc.). */
  extra?: React.ReactNode;
  /** Acciones a la derecha o debajo (Me gusta, Agregar…). */
  footer?: React.ReactNode;
}

export function BookListItem({ book, onPress, extra, footer }: Props) {
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const meta = [
    book.level ? t("books.levelTag", { level: book.level }) : null,
    t("books.chapters", { count: book.chapter_count }),
    t("books.minutes", { n: readingMinutes(book.char_count) }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.row}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${book.title}. ${book.author}. ${meta}`}
      >
        <BookCover title={book.title} tone={book.cover} level={book.level} imageUrl={bookCoverUrl(book)} />
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={2}>
            {book.title}
          </Text>
          {book.author ? (
            <Text style={styles.author} numberOfLines={1}>
              {book.author}
            </Text>
          ) : null}
          <Text style={styles.meta}>{meta}</Text>
          {book.progress ? <Text style={styles.progress}>{t("books.chapterN", { n: book.progress.chapter_idx + 1 })}</Text> : null}
          {extra}
        </View>
      </TouchableOpacity>
      {footer}
    </View>
  );
}

const createStyles = (colors: typeof Colors.light) =>
  StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
    row: { flexDirection: "row", gap: 14, alignItems: "center", minHeight: 88 },
    info: { flex: 1, gap: 3 },
    title: { color: colors.text, fontSize: 17, fontWeight: "700", lineHeight: 22 },
    author: { color: colors.textSecondary, fontSize: 14 },
    meta: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
    progress: { color: colors.primary, fontSize: 13, fontWeight: "700", marginTop: 2 },
  });
