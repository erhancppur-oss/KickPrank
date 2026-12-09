# Kick Prank: Street Football

A funny arcade football (soccer) kicking game for Android. Swipe to kick the ball through open windows, bonk grumpy neighbours, startle the cat on the wall and knock the satellite dish so the big match on TV turns to static.

- 60 levels in 5 neighbourhoods (sunny, sunset, rain, night, snow) with a rising difficulty curve: more targets, fewer balls, wind and gusts, buses, lamp posts, swinging shutters, moving targets and a shorter aiming guide.
- Targets: open windows, the tea-drinking uncle, the sleeping newspaper reader, flower pots, laundry, the trash can, passers-by, pigeons, the satellite dish (and its furious TV-watcher) and the cat. Parked cars are bonus targets.
- 14 languages, picked from the phone's language with English as the fallback: English, Türkçe, Español, Português, Français, Deutsch, Italiano, Русский, العربية, हिन्दी, Indonesia, 日本語, 한국어, 中文.
- The game is one HTML5 file (Three.js r128, toon-shaded low-poly 3D, real-time shadows, procedural textures, Web Audio sound and music). Sources are in `src/`. `python tools/build.py` assembles them into `dist/KickPrank.html` and `app/src/main/assets/index.html`.
- The Android app (`app/`) hosts the game in a WebView and adds AdMob: banners on menus, interstitials between levels, rewarded ads for +2 balls and the Golden Boot ball, and UMP consent. Debug builds use Google's test ad ids; release builds use the real ids in `app/build.gradle`.
- Build: `./gradlew bundleRelease`. You need `keystore.properties` and `upload.jks`, which are not in the repo.
- `python tools/make_icon.py` draws the launcher/store icon, `python tools/make_store_art.py` the feature graphic and screenshots.

Privacy policy: https://erhancppur-oss.github.io/KickPrank/privacy.html
