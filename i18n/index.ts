import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { Platform } from "react-native";
import { initReactI18next } from "react-i18next";

import en from "./locales/en.json";
import es from "./locales/es.json";
import aiEn from "./locales/modules/ai.en.json";
import aiEs from "./locales/modules/ai.es.json";
import captureEn from "./locales/modules/capture.en.json";
import captureEs from "./locales/modules/capture.es.json";
import extensionEn from "./locales/modules/extension.en.json";
import extensionEs from "./locales/modules/extension.es.json";
import gamesEn from "./locales/modules/games.en.json";
import gamesEs from "./locales/modules/games.es.json";
import menuEn from "./locales/modules/menu.en.json";
import menuEs from "./locales/modules/menu.es.json";
import watchEn from "./locales/modules/watch.en.json";
import watchEs from "./locales/modules/watch.es.json";
import booksEn from "./locales/modules/books.en.json";
import booksEs from "./locales/modules/books.es.json";
import storeEn from "./locales/modules/store.en.json";
import storeEs from "./locales/modules/store.es.json";
import readingEn from "./locales/modules/reading.en.json";
import readingEs from "./locales/modules/reading.es.json";

// Cada módulo nuevo tiene su propio archivo de textos (clave = nombre del módulo).
const resources = {
    en: { translation: { ...en, capture: captureEn, reading: readingEn, games: gamesEn, extension: extensionEn, ai: aiEn, watch: watchEn, menu: menuEn, books: booksEn, store: storeEn } },
    es: { translation: { ...es, capture: captureEs, reading: readingEs, games: gamesEs, extension: extensionEs, ai: aiEs, watch: watchEs, menu: menuEs, books: booksEs, store: storeEs } },
};

const LANGUAGE_KEY = "user-language";

// Initialize i18next synchronously with device locale
const deviceLanguage = getLocales()[0]?.languageCode ?? 'en';
const initialLanguage = deviceLanguage === 'es' ? 'es' : 'en';

i18n.use(initReactI18next).init({
    resources,
    lng: initialLanguage,
    fallbackLng: "en",
    debug: false,
    interpolation: {
        escapeValue: false,
    },
    compatibilityJSON: 'v4'
});

// Load saved user preference asynchronously
const loadUserLanguage = async () => {
    // Skip on web during SSR/static generation where window is not defined
    if (Platform.OS === 'web' && typeof window === 'undefined') {
        return;
    }
    try {
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
        if (savedLanguage) {
            await i18n.changeLanguage(savedLanguage);
        }
    } catch (error) {
        // Ignore errors during SSR/static generation where window might be missing
        // or AsyncStorage unavailable
        console.debug('Failed to load user language preference', error);
    }
};

loadUserLanguage();

export default i18n;

export const changeLanguage = async (lang: string) => {
    await AsyncStorage.setItem(LANGUAGE_KEY, lang);
    await i18n.changeLanguage(lang);
};
