# Невреме ⛈️ — Weather Hazard Alerts

**Nevreme** is an Expo/React Native weather app that shows current conditions and an hourly forecast for your device location, with app-generated weather risk estimates.

Бесплатна апликација што те предупредува за временски непогоди на твојата локација и ти го покажува најблиското безбедно место.

## 📥 Download / Преземи

**➡️ [Download the latest APK](../../releases/latest)** — tap `nevreme.apk` under *Assets*.

### How to install / Како да инсталираш
1. Download `nevreme.apk` to your Android phone.
2. Open the file. If asked, allow **"Install from unknown sources"** (normal for apps outside Google Play).
3. On first launch: pick English or Macedonian and allow location access. Notifications are optional.

## ✨ Features / Функции

- 🌦️ Current conditions and the next eight hourly forecast points from Open-Meteo
- 🚨 App-generated risk levels and practical advice based on forecast thresholds
- 🔊 Reads alerts with an installed English or Macedonian system voice; voice availability depends on the device
- 🌧️ RainViewer radar shortcut and 🛡️ safe-place search shortcut (both open external services)
- 📍 Uses device location when permission is granted; otherwise it can use the last cached location
- 📴 Keeps the last successful forecast available offline; offline data is labelled
- 🌗 Light theme by default, with the selected theme saved
- 🌐 English and Macedonian, no account or ads

## 🔒 Privacy / Приватност

The app caches the last weather response on your device. When refreshing, it sends the selected coordinates to [Open-Meteo](https://open-meteo.com) and uses the device's geocoding service to label the location. Radar and safe-place shortcuts open [RainViewer](https://www.rainviewer.com) and Google Maps.

## ⚠️ Disclaimer

Weather values are forecast-model estimates, not local sensor readings. Risk levels are generated from the app's own thresholds and are **not** official warnings. Safe-place search results are not a verified shelter directory. Always follow instructions from official authorities (e.g. УХМР / national weather service and civil protection).

## Roadmap

See [feature improvements](features-improvements.md) for known limitations and the next steps: Macedonian voice support, an in-app rain radar, and verified safe places.

## Development

```powershell
cd scaffold-temp
npm install
npm run typecheck
npm run lint
npm run android
```

---

Made with ❤️ in North Macedonia · Powered by Open-Meteo, RainViewer & OpenStreetMap
