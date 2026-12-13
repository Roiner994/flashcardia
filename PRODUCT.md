# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

One Expo / React Native codebase shipping to iOS and Android with equal priority (a web build on Vercel also exists). One shared design language; each OS still gets its own guarantees (iOS icon and safe areas, Android adaptive icon and system Back).

## Users

Anyone learning English, at any level. The UI ships in Spanish and English (`i18n/locales/es.json`, `en.json`). First real users: the "Speak Like a Boss" community, where the owner practices English (he does not run it; ask permission before using its name publicly). Typical scene: practicing on the phone in short free moments.

## Product Purpose

Help people speak English with confidence by practicing with the words they actually ran into. Success: a learner captures a word or phrase from something they read or watched, and later says it correctly and uses it.

## Positioning

You practice with YOUR words. Unlike Duolingo, Speak or Elevate, there is no generic course: the learner's own captures become their deck, and every exercise (pronunciation, games, readings) is generated from that deck.

## Operating Context

Core loop: capture (readings, photo, later a YouTube/Netflix browser extension) → your deck → practice generated from your deck. Existing features: decks and cards, review sessions, challenges, explore, community decks you can import, profiles, onboarding.

## Capabilities and Constraints

- Module order: 1) pronunciation (Groq Whisper + text comparison; spec in `../docs/specs/2026-12-04-pronunciacion-design.md`), 2) photo capture + readings with dictionary, 3) games, 4) browser extension on the same account.
- Backend: Supabase + `flashcard-api`.
- App icon must work as iOS icon and Android adaptive icon (foreground + flat background color), plus splash and favicon.

## Brand Commitments

- Name: **Flashcardia** (decided 2026-12-05; RealEnglishKit and others rejected).
- Personality: bold, "boss": speaking English with confidence, without asking permission.
- The previous logo (three purple cards, mint lightning bolt, glow, sparkles, gradients) is NOT binding; the identity is being replaced in full (logo, icon, palette, typography, main screens).
- Owner's standing design rules: no accent-colored stripes or borders on cards/columns/panels (no `border-top`/`border-left` accents, no side-stripes); no decorative gradients or glow; sober and clean.

## Evidence on Hand

No testimonials, user numbers or press yet. Do not invent them.

## Product Principles

1. Your words, not a course: everything starts from what the learner captured.
2. Speaking is the goal: practice ends in saying it out loud.
3. Confidence over perfection: feedback pushes forward, never shames.
4. Short sessions that fit a phone in a free moment.
