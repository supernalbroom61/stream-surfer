# Stream Surfer

One app for all your streaming services. Pick the services you pay for, follow shows and movies, keep your place, and tap Play to open the title in its own app.

- Runs as a web page you add to your iPhone home screen (Safari > Share > Add to Home Screen).
- Plain HTML, CSS and JavaScript. No build step. Served with GitHub Pages from the `main` branch.
- Your list and your TMDB key are saved in your phone's browser only. No key is stored in this code.
- With a TMDB key: real US availability for shows and movies. Without one: a starter list, TVmaze search for TV shows, and links you paste from the service apps.

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data from JustWatch. TV show data from TVmaze (CC BY-SA 4.0).

See `notes/service-check.md` for how each service opens a title and what is still untested on a real phone.
