import AsyncStorage from '@react-native-async-storage/async-storage';
import { StateCreator } from 'zustand';
import { MenuSlice, ResumeItem, StoreState } from '../types';

export const createMenuSlice: StateCreator<StoreState, [], [], MenuSlice> = (set) => ({
    communityVersion: 0,
    bumpCommunity: () => set((state) => ({ communityVersion: state.communityVersion + 1 })),
    lastOpened: null,
    lastCaptureDeckId: null,

    setLastOpened: (item: ResumeItem) => {
        set({ lastOpened: item });
        AsyncStorage.setItem('last_opened', JSON.stringify(item));
    },

    setLastCaptureDeckId: (id: string) => {
        set({ lastCaptureDeckId: id });
        AsyncStorage.setItem('last_capture_deck_id', id);
    },

    loadMenuState: async () => {
        try {
            const [opened, deckId] = await Promise.all([
                AsyncStorage.getItem('last_opened'),
                AsyncStorage.getItem('last_capture_deck_id'),
            ]);
            set({
                lastOpened: opened ? (JSON.parse(opened) as ResumeItem) : null,
                lastCaptureDeckId: deckId || null,
            });
        } catch (error) {
            console.error('Failed to load menu state', error);
        }
    },
});
