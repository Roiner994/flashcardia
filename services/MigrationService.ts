import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSession } from '../lib/auth';
import { apiFetch } from './ApiClient';
import { DataService } from './DataService';

const MIGRATION_FLAG_KEY = 'migration_completed';

export const MigrationService = {
  async migrateLocalDataToApi() {
    try {
      const localDecks = await DataService.getLocalDecks();
      const localCards = await DataService.getAllLocalCards();

      if (localDecks.length === 0 && localCards.length === 0) {
        // No data to migrate, mark as complete
        await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
        return;
      }

      if (!(await getSession())) return;
      await apiFetch('/api/data/import-local', { method: 'POST', body: { decks: localDecks, cards: localCards } });

      // 3. Mark migration as complete and clear local data
      await AsyncStorage.setItem(MIGRATION_FLAG_KEY, 'true');
      await DataService.clearLocalData();

    } catch (error) {
      console.error('Migration failed:', error);
    }
  }
};
