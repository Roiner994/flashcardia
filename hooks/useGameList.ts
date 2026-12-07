import { Availability, gameAvailability, GameId, MIN_CARDS } from "@components/games/gameLogic";
import { DataService } from "@services/DataService";
import { BestResults, GameService } from "@services/GameService";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

export type GameListState = "loading" | "ready" | "not_enough" | "error";

export function useGameList(deckId: string | undefined) {
    const [state, setState] = useState<GameListState>("loading");
    const [deckTitle, setDeckTitle] = useState("");
    const [cardCount, setCardCount] = useState(0);
    const [availability, setAvailability] = useState<Record<GameId, Availability> | null>(null);
    const [best, setBest] = useState<BestResults>({});
    const [loggedIn, setLoggedIn] = useState(true);

    // Recarga al enfocar para que el récord se vea actualizado al volver de una partida.
    useFocusEffect(
        useCallback(() => {
            if (!deckId) return;
            let cancelled = false;
            (async () => {
                try {
                    const [cards, decks, bestResults, session] = await Promise.all([
                        DataService.getCards(deckId),
                        DataService.getDecks(),
                        GameService.getBest(deckId),
                        GameService.hasSession(),
                    ]);
                    if (cancelled) return;
                    setDeckTitle(decks.find((d) => d.id === deckId)?.title ?? "");
                    setCardCount(cards.length);
                    setBest(bestResults);
                    setLoggedIn(session);
                    if (cards.length < MIN_CARDS) {
                        setState("not_enough");
                    } else {
                        setAvailability(gameAvailability(cards));
                        setState("ready");
                    }
                } catch {
                    if (!cancelled) setState("error");
                }
            })();
            return () => {
                cancelled = true;
            };
        }, [deckId])
    );

    return { state, deckTitle, cardCount, availability, best, loggedIn };
}
