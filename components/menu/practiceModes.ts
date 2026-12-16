import { HIDE_YOUTUBE } from "@constants/AppConstants";
import { Ionicons } from "@expo/vector-icons";

export interface PracticeMode {
  key: "review" | "pronunciation" | "games" | "challenge" | "dictation";
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  /** Si el modo trabaja con un solo mazo, «Todos» pide elegir uno. */
  singleDeck: boolean;
  testID: string;
}

const ALL_PRACTICE_MODES: PracticeMode[] = [
  { key: "review", icon: "albums-outline", titleKey: "menu.practice.review", singleDeck: false, testID: "practice-mode-review" },
  { key: "pronunciation", icon: "mic-outline", titleKey: "menu.practice.pronunciation", singleDeck: true, testID: "practice-mode-pronunciation" },
  { key: "games", icon: "game-controller-outline", titleKey: "menu.practice.games", singleDeck: true, testID: "practice-mode-games" },
  { key: "challenge", icon: "trophy-outline", titleKey: "menu.practice.challenge", singleDeck: true, testID: "practice-mode-challenge" },
  { key: "dictation", icon: "create-outline", titleKey: "menu.practice.dictation", singleDeck: false, testID: "practice-mode-dictation" },
];

/** El dictado vive en YouTube: se oculta junto con él. */
export const PRACTICE_MODES: PracticeMode[] = ALL_PRACTICE_MODES.filter((m) => !(HIDE_YOUTUBE && m.key === "dictation"));
