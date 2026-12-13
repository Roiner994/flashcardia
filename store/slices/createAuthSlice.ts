import { clearAiKey } from '@lib/aiKey';
import { changePassword, onAuthChange, refreshSession, restoreSession, signOut } from '@lib/auth';
import { apiFetch } from '@services/ApiClient';
import { MigrationService } from '@services/MigrationService';
import { StateCreator } from 'zustand';
import { AuthSlice, StoreState } from '../types';

export const createAuthSlice: StateCreator<StoreState, [], [], AuthSlice> = (set, get) => ({
    session: null,
    checkSession: async () => {
        const session = await restoreSession();
        set({ session });
    },
    initAuthListener: () => onAuthChange(async (session) => {
        const previousSession = get().session;
        set({ session });
        if (session && !previousSession) {
            await MigrationService.migrateLocalDataToApi();
            get().loadDecks();
        } else if (!session && previousSession) {
            set({ decks: [], currentCards: [] });
            get().loadDecks();
        }
    }),
    signOut: async () => {
        await clearAiKey();
        await signOut();
    },
    updateProfile: async (updates) => {
        await apiFetch('/api/data/profile', { method: 'PATCH', body: updates });
        await refreshSession();
    },
    updatePassword: changePassword,
});
