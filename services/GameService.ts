import { supabase } from "@lib/supabase";
import type { GameId } from "@components/games/gameLogic";
import { GAME_IDS, isBetter } from "@components/games/gameLogic";

export interface GameResultInput {
    deck_id: string;
    game: GameId;
    score: number;
    total: number;
    duration_ms: number;
}

export type BestResults = Partial<Record<GameId, GameResultInput>>;

interface GameResultRow {
    deck_id: string;
    game: string;
    score: number;
    total: number;
    duration_ms: number;
}

async function getUserId(): Promise<string | null> {
    try {
        const {
            data: { session },
        } = await supabase.auth.getSession();
        return session?.user?.id ?? null;
    } catch {
        return null;
    }
}

export const GameService = {
    hasSession: async (): Promise<boolean> => (await getUserId()) !== null,

    /** Guarda el resultado. Solo con sesión; si falla, no rompe el juego. */
    async saveResult(input: GameResultInput): Promise<boolean> {
        try {
            const userId = await getUserId();
            if (!userId) return false;
            const { error } = await supabase.from("game_results").insert({ ...input, user_id: userId });
            return !error;
        } catch {
            return false;
        }
    },

    /** Mejor resultado por juego (más aciertos; a igual aciertos, menos tiempo). */
    async getBest(deckId: string): Promise<BestResults> {
        try {
            const userId = await getUserId();
            if (!userId) return {};
            const { data, error } = await supabase
                .from("game_results")
                .select("deck_id, game, score, total, duration_ms")
                .eq("deck_id", deckId)
                .eq("user_id", userId);
            if (error || !data) return {};
            const best: BestResults = {};
            for (const row of data as GameResultRow[]) {
                const game = GAME_IDS.find((g) => g === row.game);
                if (!game) continue;
                const current = best[game];
                if (!current || isBetter(row, current)) {
                    best[game] = {
                        deck_id: row.deck_id,
                        game,
                        score: row.score,
                        total: row.total,
                        duration_ms: row.duration_ms,
                    };
                }
            }
            return best;
        } catch {
            return {};
        }
    },
};
