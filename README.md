# Stream Surfer

One app for all your streaming services. Pick the services you pay for, follow shows and movies, keep your place, and tap Play to open the title in its own app.

- Runs as a web page you add to your iPhone home screen (Safari > Share > Add to Home Screen).
- Plain HTML, CSS and JavaScript. No build step. Served with GitHub Pages from the `main` branch.
- Your list is saved in your device's browser only. No key is stored in this code.
- Nobody types links or keys. The show lists come from catalog.json, which a daily job (.github/workflows/catalog.yml) builds from TMDB and Wikidata using a TMDB key saved as the repository secret TMDB_KEY. Without that secret the job skips and the app uses its starter list.
- Play opens the title's own page on the service when Wikidata has it, otherwise that service's search for the title.

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data from JustWatch. Links from Wikidata (CC0).

- Phone to TV: the `hub/` folder is a small Windows home hub (PowerShell + adb, no other installs) that serves the app on home Wi-Fi and opens shows on a Fire TV stick. See `hub/README.txt`.
- Home has trending, picks based on what you follow, and a row for each of your services.

See `notes/service-check.md` for how each service opens a title and what is still untested on a real phone.
