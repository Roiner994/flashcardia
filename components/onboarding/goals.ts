import type { Ionicons } from "@expo/vector-icons";

/** Dónde se encuentra la persona con el inglés (pantalla 4 de la bienvenida). */
export type OnboardingGoal = "series" | "youtube" | "reading" | "unsure";

export const ONBOARDING_GOALS: { goal: OnboardingGoal; icon: keyof typeof Ionicons.glyphMap }[] = [
  { goal: "series", icon: "tv-outline" },
  { goal: "youtube", icon: "logo-youtube" },
  { goal: "reading", icon: "book-outline" },
  { goal: "unsure", icon: "compass-outline" },
];

/**
 * Primera acción al terminar la bienvenida.
 * «reading» va a Explorar hasta que el módulo Libros llegue a main; entonces: "/books".
 */
export function goalRoute(goal: OnboardingGoal): string {
  switch (goal) {
    case "series":
      return "/watch";
    case "youtube":
      return "/watch/youtube";
    case "reading":
    case "unsure":
      return "/(tabs)/explore";
  }
}
