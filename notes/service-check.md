# Stream Surfer: service check (Dec 22, 2026)

How the app opens a title: Play is a normal https link to the service. On iPhone, an https link to a service usually opens that service's app if it is installed (universal link); if not, it opens the service's website. No service has a public API for third-party apps to start playback or read what you watched. Nothing below was tried on a real iPhone yet.

| Service | Play opens (exact link, if saved) | Play opens (no saved link) | Opens the app? | Public API |
|---|---|---|---|---|
| Netflix | netflix.com/title/{id} (confirmed pattern) | netflix.com/search?q= (not confirmed) | Yes from Safari (confirmed, third-party source); not always from in-app browsers | No |
| HBO Max | play.hbomax.com/... (not confirmed) | play.hbomax.com/search?q= (not confirmed) | Not confirmed | No |
| Hulu | hulu.com/series/{slug-id} (not confirmed) | hulu.com/search?q= (search box not found on page; not confirmed) | Not confirmed | No |
| Peacock | peacocktv.com/watch/... (not confirmed) | peacocktv.com/search?q= (not confirmed) | Not confirmed | No |
| Prime Video | amazon.com/gp/video/detail/{ASIN} or primevideo.com (not confirmed) | primevideo.com/search/?phrase= (not confirmed) | Not confirmed; amazon.com links may open the Amazon shopping app instead | No |
| Apple TV | tv.apple.com/us/show/{slug}/{umc id} (not confirmed) | tv.apple.com/us/search?term= (not confirmed) | Not confirmed (TV app is built into iPhone) | No |
| Paramount+ | paramountplus.com/shows/{slug}/ (not confirmed) | paramountplus.com/search/?q= (not confirmed) | Not confirmed | No |
| Crunchyroll | crunchyroll.com/series/{id}/{slug} (not confirmed) | crunchyroll.com/search?q= (not confirmed) | Not confirmed | No |

Most reliable path: in the service's app, tap Share > Copy link on a show, paste it into Stream Surfer (search box or the show page). Play then opens that exact page. The app only accepts https links on these 8 services' own domains.

## Which titles are on which service
- TVmaze (api.tvmaze.com): free, no key, works from a browser. Gives the show's home network/streamer (good for originals), summaries, episodes. No movies, no licensed-title availability. Credit required (CC BY-SA). The app uses it automatically where the page can reach the web; inside the Claude artifact the web is blocked, so it falls back to the starter list.
- TMDB watch providers (JustWatch data): best free US availability for shows and movies, but needs a free TMDB API key (sign-up). Gives only a TMDB page link, not per-service deep links. Must credit JustWatch.
- Watchmode: free tier 2,500 credits/month, non-commercial, key needed; iOS deep links only on paid plans.
- Built-in starter list: 40 well-known titles, 5 per service, as of mid 2026. May be out of date.

Raw research notes: service-check-research.md.
