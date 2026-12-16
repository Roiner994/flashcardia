import { HIDE_YOUTUBE } from "@constants/AppConstants";
import type { Ionicons } from "@expo/vector-icons";

/** Con qué quiere empezar la persona (pantalla 4 de la bienvenida). */
export type OnboardingGoal = "series" | "youtube" | "deck" | "home";

const ALL_GOALS: { goal: OnboardingGoal; icon: keyof typeof Ionicons.glyphMap }[] = [
  { goal: "series", icon: "tv-outline" },
  { goal: "youtube", icon: "logo-youtube" },
  { goal: "deck", icon: "albums-outline" },
  { goal: "home", icon: "home-outline" },
];

export const ONBOARDING_GOALS = ALL_GOALS.filter((g) => !(HIDE_YOUTUBE && g.goal === "youtube"));

/**
 * Primera pantalla al terminar la bienvenida; null = quedarse en el inicio.
 * Cuando el módulo Libros llegue a main se puede sumar «Leer un libro» → "/books".
 */
export function goalRoute(goal: OnboardingGoal): string | null {
  switch (goal) {
    case "series":
      return "/watch";
    case "youtube":
      return "/watch/youtube";
    case "deck":
      return "/(tabs)/decks?tab=community";
    case "home":
      return null;
  }
}

export function isGoal(v: unknown): v is OnboardingGoal {
  return ONBOARDING_GOALS.some((g) => g.goal === v);
}
