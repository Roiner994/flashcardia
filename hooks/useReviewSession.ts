import { DataService } from '@services/DataService';
import { useStore } from '@store/useStore';
import { Card } from '@types';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

/** Id especial de la ruta /review/all: repaso con lo pendiente de todos los mazos. */
export const ALL_DECKS = 'all';

export function useReviewSession(deckId: string | undefined) {
    const { currentCards, loadCards, updateCardSRS } = useStore();
    const [cards, setCards] = useState<Card[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function initCards() {
            if (!deckId) return;
            setLoading(true);
            try {
                if (deckId === ALL_DECKS) {
                    const store = useStore.getState();
                    if (store.decks.length === 0) await store.loadDecks();
                    setCards(await useStore.getState().loadDueAllDecks());
                } else {
                    await loadCards(deckId);
                }
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        }
        initCards();
    }, [deckId]);

    useEffect(() => {
        if (deckId !== ALL_DECKS && cards.length === 0 && currentCards.length > 0) {
            setCards(currentCards);
        }
    }, [currentCards]);

    // Stats Logic
    const remainingInQueue = cards.slice(currentIndex);
    const uniqueRemaining = remainingInQueue.filter(
        (card, index, self) => index === self.findIndex((c) => c.id === card.id)
    );

    const stats = {
        new: uniqueRemaining.filter((c) => c.status === 'new').length,
        learning: uniqueRemaining.filter((c) => c.status === 'learning').length,
        review: uniqueRemaining.filter((c) => c.status === 'review' || c.status === 'mastered').length,
    };

    const handleRating = async (rating: 'again' | 'hard' | 'good' | 'easy') => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const currentCard = cards[currentIndex];
        if (!currentCard) return;

        // 1. Prepare updated cards array (Local session state)
        const updatedCards = [...cards];
        const nextStatus =
            rating === 'again' || rating === 'hard'
                ? 'learning'
                : rating === 'easy'
                    ? 'mastered'
                    : 'review';

        // Update the current instance in the history
        updatedCards[currentIndex] = { ...currentCard, status: nextStatus };

        // Re-queue if Again or Hard (Immediate session feedback)
        if (rating === 'again' || rating === 'hard') {
            updatedCards.push({ ...currentCard, status: 'learning' });
        }

        // 2. Persist status change via Store (SM-2 Logic)
        try {
            await updateCardSRS(currentCard.id, rating);
        } catch (e) {
            console.error('Failed to update card status:', e);
        }

        // 3. Move to next card (or finish)
        if (currentIndex < updatedCards.length - 1) {
            setCards(updatedCards);
            setCurrentIndex((prev) => prev + 1);
            return { isComplete: false };
        } else {
            setCards(updatedCards);

            // Check Streak (Session Complete)
            let celebrationData = null;
            if (currentCard.deck_id) { // Ensure valid context
                try {
                    const session = useStore.getState().session;
                    if (session?.user?.id) {
                        const result = await useStore.getState().checkStreak(session.user.id);
                        if (result && result.celebration) {
                            // result is { celebration: boolean, shieldUsed: boolean, current_streak: number... wait checkStreak returns { celebration: boolean; shieldUsed: boolean } | null in types.ts 
                            // But checkAndIncrementStreak in Service returns { ... celebration: boolean ... }
                            // Let's check createStreakSlice.ts

                            // createStreakSlice.ts matches Service return? 
                            // Service returns StreakResult | null. 
                            // createStreakSlice checkStreak returns { celebration: boolean, shieldUsed: boolean } | null.

                            // Wait, I need current_streak to display it!
                            // I need to update createStreakSlice to return current_streak as well.

                            celebrationData = result;
                        }
                    }
                } catch (e) {
                    console.error("Streak check failed", e);
                }
            }

            return { isComplete: true, celebration: celebrationData };
        }
    };

    const handleDeleteCurrentCard = async () => {
        const cardToDelete = cards[currentIndex];
        if (!cardToDelete) return;

        try {
            await DataService.deleteCard(cardToDelete.id);

            const updatedCards = [...cards];
            updatedCards.splice(currentIndex, 1);
            setCards(updatedCards);

            // Handle end of deck / index adjustment
            const isDeckEmpty = updatedCards.length === 0;
            if (isDeckEmpty) {
                Alert.alert("Deck Empty", "No more cards in this deck.", [
                    { text: "Back", onPress: () => router.back() }
                ]);
            } else if (currentIndex >= updatedCards.length) {
                setCurrentIndex(updatedCards.length - 1);
            }

            return { success: true, isDeckEmpty };
        } catch (e) {
            console.error("Failed to delete card", e);
            Alert.alert("Error", "Could not delete card.");
            return { success: false };
        }
    };

    return {
        cards,
        currentIndex,
        loading,
        stats,
        handleRating,
        handleDeleteCurrentCard,
        currentCard: cards[currentIndex]
    };
}
