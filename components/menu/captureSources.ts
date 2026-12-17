import { HIDE_YOUTUBE } from "@constants/AppConstants";
import { Ionicons } from "@expo/vector-icons";

export interface MenuEntry {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  bodyKey: string;
  /** Ruta fija (la fuente no necesita mazo). */
  href?: string;
  /** Ruta que depende del mazo elegido. */
  needsDeck?: (deckId: string) => string;
  /** Usa la IA de la API: sin cuenta pide entrar. */
  needsSession?: boolean;
  testID: string;
}

/** Fuentes de palabras de la pestaña Capturar. Un módulo nuevo (p. ej. Libros) se suma aquí. */
const ALL_CAPTURE_SOURCES: MenuEntry[] = [
  { key: "series", icon: "mic-outline", titleKey: "menu.capture.series", bodyKey: "menu.capture.seriesBody", href: "/watch", testID: "watch-entry-companion" },
  { key: "youtube", icon: "logo-youtube", titleKey: "menu.capture.youtube", bodyKey: "menu.capture.youtubeBody", href: "/watch/youtube", testID: "watch-entry-youtube" },
  { key: "readings", icon: "book-outline", titleKey: "menu.capture.readings", bodyKey: "menu.capture.readingsBody", needsDeck: (d) => `/reading/${d}`, needsSession: true, testID: "capture-entry-readings" },
  { key: "books", icon: "library-outline", titleKey: "menu.capture.books", bodyKey: "menu.capture.booksBody", href: "/books", testID: "capture-entry-books" },
  { key: "photo", icon: "camera-outline", titleKey: "menu.capture.photo", bodyKey: "menu.capture.photoBody", needsDeck: (d) => `/capture/${d}`, needsSession: true, testID: "capture-entry-photo" },
  { key: "word", icon: "sparkles-outline", titleKey: "menu.capture.word", bodyKey: "menu.capture.wordBody", needsDeck: (d) => `/deck/${d}?compose=1`, testID: "capture-entry-word" },
  { key: "extension", icon: "desktop-outline", titleKey: "menu.capture.extension", bodyKey: "menu.capture.extensionBody", href: "/connect-extension", testID: "capture-entry-extension" },
];

/** Con EXPO_PUBLIC_HIDE_YOUTUBE=1 (compilación de tienda) YouTube no aparece. */
export const CAPTURE_SOURCES: MenuEntry[] = ALL_CAPTURE_SOURCES.filter((e) => !(HIDE_YOUTUBE && e.key === "youtube"));
