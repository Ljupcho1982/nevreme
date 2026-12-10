# Feature improvements

## Current data and limitations

- Current conditions and hourly forecasts come from Open-Meteo. The values are model-based estimates, not readings from a local weather station.
- The app refreshes weather on launch and when the user pulls to refresh. If a request fails, it shows the last cached forecast as offline.
- Hazard levels are generated from the app's own thresholds. They are not official weather warnings; follow local authorities during severe weather.
- Voice playback depends on an installed system voice. The emulator currently has an English voice but no Macedonian voice, so the app reports that rather than speaking Macedonian incorrectly.
- Radar and safe-place buttons currently open external services; the app does not yet provide an embedded radar or a verified shelter directory.

## Next steps

1. **Add a Macedonian voice** - Integrate or document a supported Android TTS voice/engine, select it only when available, and verify pronunciation on an emulator and a physical device.
2. **Build an in-app rain radar** - Show a timestamped precipitation layer, provide clear source attribution, and handle unavailable or stale radar tiles.
3. **Add verified safe places** - Find a reliable, maintained source for shelters and hospitals; show distance, opening/access details when available, and distinguish verified listings from general map search results.
4. **Improve the UI** - Continue refining hierarchy, accessibility, and layout polish across light and dark themes; validate on small and large phone screens.

## Data-quality follow-ups

- Keep the last-successful-update time visible and make stale/offline forecasts unmistakable.
- Test location permission denial, unavailable GPS, time-zone changes, and API failures so cached or fallback coordinates are never mistaken for a live location.
- Review alert thresholds with authoritative guidance and keep the in-app-not-official-warning disclaimer visible.
