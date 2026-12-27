# EL Reels Kit

A mobile-first web toolkit by Ali Raed for building immersive short-form feeds with Instagram embeds, original motion scenes, and touch-first navigation.

**[Try SafReels](https://reels.elsai.space)** · The Arabic, RTL reference app for Alsaf.

## Inside the kit

- A vertical player with swipe, keyboard, trackpad and button navigation.
- Public Instagram Reel links with an external fallback. No media downloads or Instagram credentials.
- Three original animated landscapes with generated ambient audio, seeking and reduced motion support.
- Local bookmarks, history, search, topic preferences and device-local ranking.
- Optional server-side Alsaf sign-in with short-lived sessions and single-use exchange tokens.

## Run

Use Node 24. Run `npm start` and visit `http://127.0.0.1:4173`. Guest mode needs no credentials. Run `npm test` for the contract and feed checks.

The catalog lives in `public/feed.js`. Instagram controls playback and availability inside its own frame. A signed-in Instagram feed opens on Instagram. The local feed uses curated links and device preferences only.
