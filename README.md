# EL Reels Kit

A mobile-first web toolkit by Ali Raed for opening Instagram Reels and Explore, collecting links and watching public Reels.

**[Try SafReels](https://reels.elsai.space)** · The Arabic, RTL reference app for Alsaf.

## Inside the kit

- A floating navigation bar and a separate vertical collection player with swipe, keyboard, trackpad and menu navigation.
- Public Instagram Reel links with an external fallback. No media downloads or Instagram credentials.
- In-app home after Alsaf launch, manual links to Instagram Reels and Explore, multi-link import and reduced-motion support.
- Local bookmarks, history, search, topic preferences and device-local ranking.
- Optional server-side Alsaf sign-in with short-lived sessions and single-use exchange tokens.

## Run

Use Node 24. Run `npm start` and visit `http://127.0.0.1:4173`. Guest mode needs no credentials. Run `npm test` for the contract and feed checks.

Guests and signed-in students land on the same local home. It reopens the latest visible Reel from the beginning and links to saves, imports and history. The direct entries `/#ig` and `/#explore` clear the fragment before navigating to the official Instagram website. The mobile host controls whether this stays in-app. See the [optional mobile integration](host/README.md). SafReels never receives the Instagram login session or recommendation feed.

The optional `/#clips` catalog lives in `public/feed.js`. Instagram controls playback and availability inside its own frame. A signed-in Instagram feed opens on Instagram. The local feed uses curated links and device preferences only.

## Deployment and integration

[Open Reels](https://reels.elsai.space/#ig) · [Alsaf setup](ALSAF.md) · [App mark](public/SafReels.png)

Deploy the project root to Vercel using the Other preset. Only `public/` is served as static content. Node handlers live in `api/`. Optionally set `REEL_URLS` to a comma- or newline-separated list of up to 100 public Instagram Reel URLs and redeploy. These URLs are public editorial picks. Only validated shortcodes reach the client.

The included collection is finite. Its order changes with local likes, saves and selected topics. Each public embed contacts Instagram when opened, and Instagram can restrict playback, remove posts or require sign-in. Swipe anywhere in the player by default. Tap once or choose تفاعل to enable the Instagram controls for 4.5 seconds, then tap the actual play button. Paging returns automatically without reloading the frame. Use رجّع السحب to return immediately. The kit never asks for an Instagram password.

### Development

Guest mode runs on Node alone. For the optional sign-in flow, run `npm install`, provision a dedicated Neon database with `schema.sql` and inject the environment variables from `.env.example` through the deployment environment. Use HTTPS for first-party secure cookies. Keep production secrets out of local tests. The Node test suite uses generated credentials.

### Optional Instagram Login

The public player and pasted links work without a Meta app. To import an eligible professional account’s own published Reels, configure [Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login) and register the exact redirect URI `https://reels.elsai.space/api/instagram`. Use `instagram_business_basic` and the required access approval for your audience. Set `INSTAGRAM_APP_ID` and the sensitive `INSTAGRAM_APP_SECRET` in the production environment and redeploy.

Authorization and callback must share a browser cookie jar. If a host opens Instagram in a separate browser, use the link import instead. The server filters up to 50 recent media items for Reel permalinks and discards the short-lived token. A first-party HttpOnly cookie passes IDs back to the same session for up to 90 seconds. Link imports remain on this device. To refresh the selection, authorize again. Personal recommendations and saved Instagram posts are outside this API.
