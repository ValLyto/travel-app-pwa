# Wayfarer Log

Wayfarer Log is an offline-first travel and field companion PWA for planning route stops, saving field notes and photos, and navigating with a compass. It is designed to keep your saved trip information available without relying on a constant internet connection.

- **GitHub:** [ValLyto/travel-app-pwa](https://github.com/ValLyto/travel-app-pwa)
- **Live app:** [travel-app-pwa.vercel.app](https://travel-app-pwa.vercel.app)

## Key Features

- **Route journal:** Save, search, and filter waypoints by category or Planned/Visited status.
- **Interactive Leaflet map:** View numbered stops, use **Fit Route** or **+ Drop Pin**, and see straight-line distance estimates using the Haversine formula.
- **Camera and gallery:** Take a live camera photo or choose an image from your device.
- **Place lookup:** Get a nearby address when online; coordinates are still saved if lookup is unavailable.
- **Live compass:** Check your heading and bearing towards a selected waypoint.
- **Voice notes:** Dictate field notes in browsers that support speech recognition.
- **Trip Gear:** Keep a packing checklist and tasks for individual stops.
- **JSON backup:** Export or restore locally saved trip data.
- **Demo route:** Try sample Scottish Highlands stops with illustrations.

## Tech Stack

React 18, Vite, Dexie (IndexedDB), Leaflet, Lucide icons, and self-hosted fonts from `@fontsource`.

## Usage Guidelines

1. **Explore a route:** Open **Route** to see saved stops, or tap **Load Demo Route** to add sample Scottish Highlands waypoints.
2. **Add a waypoint:** Tap the central **+ Add** button, enter a name, choose **Trail**, **Sight**, **Food**, or **Other**, then use your GPS location or choose a spot on the map.
3. **Add notes and photos:** Type or dictate a note, take a photo or choose one from the gallery, add optional tasks, and tap **Save waypoint**.
4. **View the map:** Open **Map** to see numbered markers and route legs. Use **Fit Route** to frame the stops, **+ Drop Pin** to add one, or **Move on map** to reposition it.
5. **Check the compass:** Open **Compass** for a waypoint to view your heading, target bearing, and straight-line distance; manual controls are available as a fallback.
6. **Prepare and back up:** Check packing items in **Trip Gear**, then export a JSON backup from the header before going offline.

## Device & Browser APIs

- **Geolocation:** The browser location API provides coordinates for waypoints and the map when permission and device support are available.
- **Camera (`getUserMedia`):** The camera API opens a live preview and captures photos.
- **Device Orientation / Compass:** Orientation sensors provide a live compass heading where the browser and device support them.
- **Web Speech:** Browser speech recognition can dictate field notes in supported browsers.

Manual coordinate, compass-heading, and gallery options are available when permissions or hardware features are unavailable.

## Installation & Running Locally

You need **Node.js 20 or newer** and npm. No login, user account, or API keys are required.

```bash
git clone https://github.com/ValLyto/travel-app-pwa.git
cd travel-app-pwa
npm install
npm run dev
npm run build
```

## How to Test Offline

1. Open the deployed app online once and install it as a PWA; if the route is empty, choose **Load Demo Route**.
2. Pan around the map area you want to have available offline.
3. Turn on Airplane Mode.
4. Reload or reopen the installed PWA and check that saved waypoints, photos, Trip Gear tasks, and visited map tiles are still available.

## Known Limitations

- Route distances are straight-line approximations, not road or walking directions.
- Uncached map tiles and reverse-geocoded place names need an internet connection.
- iOS Safari may show an explicit permission prompt before compass orientation can be used.
- Trip data is stored locally in the browser and is not automatically synced to the cloud.

## CI/CD, Screenshots & AI Note

GitHub Actions runs `.github/workflows/ci.yml` for pushes and pull requests to `main`, where it builds the app and checks the output files. Vercel hosts the app, with `vercel.json` handling single-page routes and update-friendly headers.

### Screenshots

Add screenshots under `docs/screenshots/`:

![Route journal screenshot](docs/screenshots/route-journal.png)

![Interactive map screenshot](docs/screenshots/interactive-map.png)

![Compass and Trip Gear screenshot](docs/screenshots/compass-trip-gear.png)

### Accessibility & AI Note

The interface uses accessible labels and status messages, and provides keyboard focus styles and manual fallbacks for some device features. I used AI tools to help draft and debug, then reviewed the code and manually checked the app’s behavior on real devices.
