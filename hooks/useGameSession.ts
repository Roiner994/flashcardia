import {
    buildFillRounds,
    buildListenRounds,
    buildOrderRounds,
    buildPairs,
    ChoiceRound,
    GameId,
    isBetter,
    isGameId,
    MIN_CARDS,
    OrderRound,
    PairsSetup,
} from "@components/games/gameLogic";
import { DataService } from "@services/DataService";
import { GameService } from "@services/GameService";
import { Card } from "@types";
import { useCallback, useEffect, useRef, useState } from "react";

export type GameLoadState = "loading" | "ready" | "invalid_game" | "not_enough" | "error";

export type GameSetup =
    | { game: "pairs"; pairs: PairsSetup }
    | { game: "fill" | "listen"; rounds: ChoiceRound[] }
    | { game: "order"; rounds: OrderRound[] };

export interface MissedItem {
    word: string;
    meaning: string;
}

export interface GameResultData {
    score: number;
    total: number;
    errors: number;
    durationMs: number;
    isRecord: boolean;
    loggedIn: boolean;
    missed: MissedItem[];
}

function buildSetup(game: GameId, cards: Card[]): GameSetup | null {
    switch (game) {
        case "pairs": {
            const pairs = buildPairs(cards);
            return pairs.left.length >= MIN_CARDS ? { game, pairs } : null;
        }
        case "fill": {
            const rounds = buildFillRounds(cards);
            return rounds.length >= MIN_CARDS ? { game, rounds } : null;
        }
        case "listen": {
            const rounds = buildListenRounds(cards);
            return rounds.length >= MIN_CARDS ? { game, rounds } : null;
        }
        case "order": {
            const rounds = buildOrderRounds(cards);
            return rounds.length >= MIN_CARDS ? { game, rounds } : null;
        }
    }
}

export function useGameSession(deckId: string | undefined, gameParam: string | undefined) {
    const [loadState, setLoadState] = useState<GameLoadState>("loading");
    const [setup, setSetup] = useState<GameSetup | null>(null);
    const [index, setIndex] = useState(0);
    const [pairsDone, setPairsDone] = useState(0);
    const [elapsedMs, setElapsedMs] = useState(0);
    const [result, setResult] = useState<GameResultData | null>(null);
    const [round, setRound] = useState(0);

    const cardsRef = useRef<Card[]>([]);
    const startedAtRef = useRef(0);
    const doneRef = useRef(false);
    const scoreRef = useRef(0);
    const errorsRef = useRef(0);
    const missedRef = useRef<Map<string, MissedItem>>(new Map());

    const start = useCallback((game: GameId) => {
        const s = buildSetup(game, cardsRef.current);
        if (!s) {
            setLoadState("not_enough");
            return;
        }
        scoreRef.current = 0;
        errorsRef.current = 0;
        missedRef.current = new Map();
        doneRef.current = false;
        startedAtRef.current = Date.now();
        setSetup(s);
        setIndex(0);
        setPairsDone(0);
        setElapsedMs(0);
        setResult(null);
        setRound((r) => r + 1);
        setLoadState("ready");
    }, []);

    // ---- Carga ----------------------------------------------------------
    useEffect(() => {
        if (!deckId) return;
        if (!isGameId(gameParam)) {
            setLoadState("invalid_game");
            return;
        }
        let cancelled = false;
        setLoadState("loading");
        (async () => {
            try {
                const cards = await DataService.getCards(deckId);
                if (cancelled) return;
                cardsRef.current = cards;
                if (cards.length < MIN_CARDS) {
                    setLoadState("not_enough");
                    return;
                }
                start(gameParam);
            } catch {
                if (!cancelled) setLoadState("error");
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [deckId, gameParam, start]);

    // ---- Cronómetro -----------------------------------------------------
    const running = loadState === "ready" && result === null && setup !== null;
    useEffect(() => {
        if (!running) return;
        const id = setInterval(() => setElapsedMs(Date.now() - startedAtRef.current), 500);
        return () => clearInterval(id);
    }, [running, round]);

    // ---- Final ----------------------------------------------------------
    const finish = useCallback(
        async (total: number) => {
            if (doneRef.current || !deckId || !isGameId(gameParam)) return;
            doneRef.current = true;
            const durationMs = Date.now() - startedAtRef.current;
            setElapsedMs(durationMs);
            const input = {
                deck_id: deckId,
                game: gameParam,
                score: scoreRef.current,
                total,
                duration_ms: durationMs,
            };
            let isRecord = false;
            let loggedIn = false;
            try {
                loggedIn = await GameService.hasSession();
                if (loggedIn) {
                    const best = (await GameService.getBest(deckId))[gameParam];
                    isRecord = isBetter(input, best);
                    await GameService.saveResult(input);
                }
            } catch {
                // El juego no se rompe si no se puede guardar.
            }
            setResult({
                score: input.score,
                total,
                errors: errorsRef.current,
                durationMs,
                isRecord,
                loggedIn,
                missed: Array.from(missedRef.current.values()),
            });
        },
        [deckId, gameParam]
    );

    const totalRounds =
        setup === null ? 0 : setup.game === "pairs" ? setup.pairs.left.length : setup.rounds.length;

    /** Fill, listen y order: registra la respuesta de la ronda actual. */
    const answer = useCallback((correct: boolean, item: MissedItem) => {
        if (correct) {
            scoreRef.current += 1;
        } else {
            errorsRef.current += 1;
            missedRef.current.set(item.word, item);
        }
    }, []);

    const next = useCallback(() => {
        if (index + 1 >= totalRounds) {
            void finish(totalRounds);
        } else {
            setIndex(index + 1);
        }
    }, [index, totalRounds, finish]);

    /** Parejas: un intento de unir dos elementos. */
    const pairAttempt = useCallback(
        (correct: boolean, firstTry: boolean, missed: MissedItem[]) => {
            if (correct) {
                setPairsDone((n) => n + 1);
                if (firstTry) scoreRef.current += 1;
            } else {
                errorsRef.current += 1;
                for (const m of missed) missedRef.current.set(m.word, m);
            }
        },
        []
    );

    const pairsFinished = useCallback(() => {
        void finish(totalRounds);
    }, [finish, totalRounds]);

    const playAgain = useCallback(() => {
        if (isGameId(gameParam)) start(gameParam);
    }, [gameParam, start]);

    const progressCurrent =
        setup?.game === "pairs" ? pairsDone : Math.min(index + 1, Math.max(totalRounds, 1));

    return {
        loadState,
        setup,
        index,
        round,
        totalRounds,
        progressCurrent,
        elapsedMs,
        result,
        answer,
        next,
        pairAttempt,
        pairsFinished,
        playAgain,
        isLast: index + 1 >= totalRounds,
    };
}
