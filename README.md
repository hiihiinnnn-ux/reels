# EL Reels Kit

A mobile-first publishing community for Alsaf. Students share original short videos and public Instagram links, build profiles and discover other creators. The interface uses Engine's dark colors, blue accents and Readex Pro.

[SafReels](https://reels.elsai.space) · [Isolated walkthrough](https://reels.elsai.space/#preview) · [Arabic integration guide](ALSAF.md)

## Development

Use Node 24, npm install, npm test and npm start. The guest walkthrough on http://127.0.0.1:4173/#preview runs in memory. It never posts to the community. The prior local Instagram collection is available at /library.html. Its contents remain private to the current browser.

## Production

Deploy the repository root on Vercel with the Other preset and public output directory. Apply schema.sql to the dedicated Neon database before deploying. Configure the values in .env.example and connect a private Vercel Blob store in Frankfurt. Production uses the signed Alsaf launch and a first-party 90 minute cookie. No public signup, passwords or direct messages.

- A profile is linked by a server-generated account scope. Display names, avatars, handles, roles and batch membership come from verified launch data. Handles are never used as account keys. Profiles become discoverable after the first public action.
- The feed uses native vertical scroll snap. Original media plays inline. External Instagram posts open only on demand and may require login at Instagram. Personal recommendations combine recency, engagement, follows and prior views. Explore ranks recent popular posts. The batch tab uses the active session's batch.
- Uploads are direct to a private store via single-path signed PUTs. Signed playback links expire after 10 minutes. The initial limits are 25 MiB per clip, six upload reservations per account per day, and a soft 850 MiB store budget. No transcoding. Prefer H.264 MP4. MOV and WebM playback depends on browser codecs. The server checks container signatures and size, not the full video. Unused uploads older than an hour are swept on future uploads.
- Members can block accounts, report posts, delete their own posts and moderate their own comment threads. The verified admin role can review reports and remove content. Check the moderation queue regularly. Review media costs, retention and moderation capacity before expanding beyond a pilot.
- Run node scripts/check-storage.js in a linked production build environment for a disposable write/read/delete test. It never needs student credentials.
