# Habit Cash store creative

Use **Habit Cash** as the listing title on both stores. Use **Build. Grow. Compete.** as the App Store subtitle and the opening of the Google Play short description.

| Order | Headline | App screen |
| --- | --- | --- |
| 1 | Plan your day | Home with today's habits and tasks |
| 2 | Build a streak | Tracking with a seven-day streak |
| 3 | See your progress | Daily progress calendar |

The numbered PNGs use the running app's mobile web interface with sample data. Before submitting, replace those captures with the same screens from signed iOS and Android builds. Keep the captions and order. The folders contain iPhone large (1320 × 2868), iPhone medium (1206 × 2622), and Google Play phone (1080 × 2340) artwork.

Regenerate with Pillow: `python scripts/generate-store-art.py CAPTURE_DIR`. Supply `plan.png`, `streak.png`, and `progress.png` in that directory. If DejaVu Sans Bold is unavailable, pass a font file as the second argument (e.g. `C:/Windows/Fonts/arialbd.ttf`).

Use the [512 px icon](google-play/icon.png) for Google Play. iOS takes the icon from the native build. See [Apple screenshot sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) and [Google Play asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151).
