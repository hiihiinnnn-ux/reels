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

## Deployment and integration

[Open the Instagram tab](https://reels.elsai.space/#ig) · [Alsaf setup](ALSAF.md) · [App mark](public/mark.svg)

Deploy the project root to Vercel using the Other preset. Only `public/` is served as static content. Node handlers live in `api/`. Optionally set `REEL_URLS` to a comma- or newline-separated list of up to 100 public Instagram Reel URLs and redeploy. These URLs are public editorial picks. Only validated shortcodes reach the client.

The included collection is finite. Its order changes with local likes, saves and selected topics. Each public embed contacts Instagram when opened, and Instagram can restrict playback, remove posts or require sign-in. Use the edge of the player or the arrows to navigate when the embedded page captures swipes. The kit never asks for an Instagram password.

### Development

Guest mode runs on Node alone. For the optional sign-in flow, run `npm install`, provision a dedicated Neon database with `schema.sql` and inject the environment variables from `.env.example` through the deployment environment. Use HTTPS for first-party secure cookies. Keep production secrets out of local tests. The Node test suite uses generated credentials.
