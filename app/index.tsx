import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { fetchWeather, getHazard, weatherLabel } from '../src/services/weather';
import { APP_THEMES } from '../src/theme/colors';
import type { AppTheme } from '../src/theme/colors';
import type { WeatherSnapshot } from '../src/types/weather';

const WEATHER_CACHE = '@nevreme/weather';
const LANGUAGE_CACHE = '@nevreme/language';
const THEME_CACHE = '@nevreme/theme';

const COPY = {
  en: {
    location: 'Your location',
    now: 'NOW',
    forecast: 'Next hours',
    safePlace: 'Nearest safe place',
    safeText: 'If a storm becomes severe, move indoors to a sturdy building.',
    loading: 'Checking the weather...',
    permission: 'Location permission is needed to detect local conditions.',
    retry: 'Try again',
    language: 'МАК',
    radar: 'Open live precipitation radar',
    navigate: 'Find shelter or hospital',
    speak: 'Read alert aloud',
    uv: 'UV',
    offline: 'Offline forecast',
    lightMode: 'Light',
    darkMode: 'Dark',
    brandCaption: 'WEATHER, READ CLEARLY',
    feelsLike: 'FEELS LIKE',
    outlook: 'NEXT 8 HOURS',
    radarShort: 'Rain radar',
    safeShort: 'Safe places',
    alertDisclaimer: 'App estimate only - not an official warning.',
    voiceUnavailableTitle: 'English voice unavailable',
    voiceUnavailable: 'Android has no English text-to-speech voice installed. Add one in Android Text-to-speech settings, then try again.',
    voiceErrorTitle: 'Could not read the alert',
    voiceError: 'The selected device voice could not start. Check Android Text-to-speech settings and try again.',
  },
  mk: {
    location: 'Твојата локација',
    now: 'СЕГА',
    forecast: 'Следните часови',
    safePlace: 'Најблизоко засолниште',
    safeText: 'Ако невремето стане опасно, влезете во најблиската цврста зграда.',
    loading: 'Проверка на времето...',
    permission: 'Потребна е дозвола за локација за да се проверат локалните услови.',
    retry: 'Обиди се повторно',
    language: 'ENG',
    radar: 'Отвори жив дождовен радар',
    navigate: 'Најди засолниште или болница',
    speak: 'Прочитај го предупредувањето',
    uv: 'UV',
    offline: 'Офлајн прогноза',
    lightMode: 'Светло',
    darkMode: 'Темно',
    brandCaption: 'ЈАСЕН ПРЕГЛЕД НА ВРЕМЕТО',
    feelsLike: 'СЕ ЧУВСТВУВА КАКО',
    outlook: 'СЛЕДНИ 8 ЧАСА',
    radarShort: 'Дождовен радар',
    safeShort: 'Безбедни места',
    alertDisclaimer: 'Процена од апликацијата, не официјално предупредување.',
    voiceUnavailableTitle: 'Македонски глас не е достапен',
    voiceUnavailable: 'Android нема инсталиран глас за македонски текст-во-говор. Додајте македонски глас во Поставки > Пристапност > Излез за текст-во-говор, па обидете се повторно.',
    voiceErrorTitle: 'Предупредувањето не може да се прочита',
    voiceError: 'Избраниот глас не може да започне. Проверете ги поставките за текст-во-говор во Android и обидете се повторно.',
  },
} as const;

const ALERT_LABELS = {
  en: { none: 'NO APP ALERT', yellow: 'BE ALERT', orange: 'TAKE CARE', red: 'ACT NOW' },
  mk: { none: 'НЕМА ПРЕДУПРЕДУВАЊЕ', yellow: 'БИДЕТЕ ВНИМАТЕЛНИ', orange: 'ВНИМАВАЈТЕ', red: 'ДЕЈСТВУВАЈТЕ' },
} as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function HomeScreen() {
  const [language, setLanguage] = useState<'en' | 'mk'>('en');
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('light');
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const palette = APP_THEMES[themeMode];
  const styles = useMemo(() => createStyles(palette), [palette]);

  const loadWeather = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const cached = await AsyncStorage.getItem(WEATHER_CACHE);
      let cachedWeather: WeatherSnapshot | null = null;
      if (cached) {
        cachedWeather = JSON.parse(cached) as WeatherSnapshot;
      }
      if (cachedWeather && !isRefresh) {
        setWeather(cachedWeather);
        setIsOffline(true);
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError(COPY[language].permission);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      let coordinates = cachedWeather
        ? { latitude: cachedWeather.latitude, longitude: cachedWeather.longitude }
        : { latitude: 41.9973, longitude: 21.4280 };
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        coordinates = location.coords;
      } catch {
        setIsOffline(true);
      }

      let placeName: string = COPY[language].location;
      try {
        const [place] = await Location.reverseGeocodeAsync(coordinates);
        placeName = [place.city, place.region].filter(Boolean).join(', ') || placeName;
      } catch {
        placeName = `${coordinates.latitude.toFixed(2)}, ${coordinates.longitude.toFixed(2)}`;
      }

      const snapshot = await fetchWeather(
        coordinates.latitude,
        coordinates.longitude,
        placeName,
      );
      setWeather(snapshot);
      setIsOffline(false);
      await AsyncStorage.setItem(WEATHER_CACHE, JSON.stringify(snapshot));

      const notificationStatus = await Notifications.requestPermissionsAsync();
      if (notificationStatus.granted) {
        const currentHazard = getHazard(snapshot, language);
        if (currentHazard.level === 'red' || currentHazard.level === 'orange') {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: currentHazard.title,
              body: currentHazard.advice,
              sound: 'default',
            },
            trigger: null,
          });
        }
      }
    } catch {
      setError(COPY[language].retry);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [language]);

  // Load the saved language before the first weather request, so the place name and
  // messages use the right language and an older request can't overwrite them.
  const [prefsReady, setPrefsReady] = useState(false);
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(LANGUAGE_CACHE), AsyncStorage.getItem(THEME_CACHE)])
      .then(([savedLanguage, savedTheme]) => {
        if (savedLanguage === 'en' || savedLanguage === 'mk') setLanguage(savedLanguage);
        if (savedTheme === 'light' || savedTheme === 'dark') setThemeMode(savedTheme);
      })
      .finally(() => setPrefsReady(true));
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    const timer = setTimeout(() => {
      void loadWeather();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWeather, prefsReady]);

  const toggleLanguage = async () => {
    const next = language === 'en' ? 'mk' : 'en';
    setLanguage(next);
    await AsyncStorage.setItem(LANGUAGE_CACHE, next);
  };

  const toggleTheme = async () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    await AsyncStorage.setItem(THEME_CACHE, next);
  };

  const hazard = weather ? getHazard(weather, language) : null;
  const alertTone = hazard ? palette.warning[hazard.level] : palette.warning.none;

  const nextHours = weather?.hourly.slice(0, 8) ?? [];

  const speakAlert = async () => {
    if (!hazard) return;
    Speech.stop();
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      const requestedLocale = language === 'mk' ? 'mk-MK' : 'en-US';
      const normalizedLocale = (locale: string) => {
        const [code, ...region] = locale.toLowerCase().replace(/_/g, '-').split('-');
        const primary = code === 'eng' ? 'en' : code === 'mkd' ? 'mk' : code;
        return [primary, ...region].join('-');
      };
      const requestedLanguage = language === 'mk' ? 'mk' : 'en';
      const voice = voices.find(
        (available) => normalizedLocale(available.language) === normalizedLocale(requestedLocale),
      ) ?? (language === 'en'
        ? voices.find((available) => normalizedLocale(available.language).startsWith('en-'))
        : voices.find((available) => normalizedLocale(available.language) === requestedLanguage));

      if (!voice) {
        Alert.alert(COPY[language].voiceUnavailableTitle, COPY[language].voiceUnavailable);
        return;
      }

      Speech.speak(`${hazard.title}. ${hazard.advice}`, {
        language: voice.language,
        voice: voice.identifier,
        pitch: 1,
        rate: 0.92,
        onError: () => Alert.alert(COPY[language].voiceErrorTitle, COPY[language].voiceError),
      });
    } catch (error) {
      Alert.alert(
        COPY[language].voiceErrorTitle,
        error instanceof Error ? error.message : COPY[language].voiceError,
      );
    }
  };

  const openRadar = () => {
    if (!weather) return;
    void Linking.openURL(
      `https://www.rainviewer.com/map.html?loc=${weather.latitude},${weather.longitude},8&oFa=0&c=1&oC=1&lm=1&sn=1`,
    );
  };

  const openSafePlace = () => {
    if (!weather) return;
    // Google Maps ignores "ll" in the search API and found nothing for "shelter hospital",
    // so search for hospitals centred on the forecast location instead.
    const query = language === 'mk' ? 'болница' : 'hospital';
    void Linking.openURL(
      `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${weather.latitude},${weather.longitude},14z`,
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadWeather(true)}
            tintColor={palette.accent}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.brandBlock}>
            <View style={styles.brandMark}>
              <BrandMark color={palette.accent} />
            </View>
            <View>
              <Text style={styles.brand}>НЕВРЕМЕ</Text>
              <Text style={styles.brandCaption}>{COPY[language].brandCaption}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel={themeMode === 'dark' ? COPY[language].lightMode : COPY[language].darkMode}
              accessibilityState={{ checked: themeMode === 'dark' }}
              style={styles.themeButton}
              onPress={toggleTheme}
            >
              <ThemeIcon color={palette.muted} isDark={themeMode === 'dark'} />
              <Text style={styles.themeButtonText}>
                {themeMode === 'dark' ? COPY[language].lightMode : COPY[language].darkMode}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={language === 'en' ? 'Switch language to Macedonian' : 'Промени јазик на англиски'}
              style={styles.languageButton}
              onPress={toggleLanguage}
            >
              <Text style={styles.languageText}>{COPY[language].language}</Text>
            </Pressable>
          </View>
        </View>

        {loading && !weather ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#38BDF8" />
            <Text style={styles.loadingText}>{COPY[language].loading}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryButton} onPress={() => loadWeather(true)}>
              <Text style={styles.retryText}>{COPY[language].retry}</Text>
            </Pressable>
          </View>
        ) : null}

        {weather && hazard ? (
          <>
            <View style={styles.hero}>
              <HeroBackdrop theme={palette} />
              <View style={styles.heroContent}>
                <View style={styles.heroTopline}>
                  <View style={styles.heroEyebrow}>
                    <View style={styles.liveDot} />
                    <Text style={styles.heroEyebrowText}>
                      {COPY[language].now} · {displayPlaceName(weather.placeName, COPY[language].location)}
                    </Text>
                  </View>
                  <Text style={styles.heroUpdated}>
                    {new Date(weather.updatedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <View style={styles.heroMain}>
                  <View style={styles.heroReading}>
                    <Text style={styles.temperature}>
                      {Math.round(weather.temperature)}
                      <Text style={styles.degree}>°</Text>
                    </Text>
                    <Text style={styles.condition}>
                      {weatherLabel(weather.weatherCode, language)}
                    </Text>
                  </View>
                  <View style={styles.heroArt}>
                    <WeatherIllustration code={weather.weatherCode} />
                  </View>
                </View>
                <View style={styles.heroFooter}>
                  <Text style={styles.heroFooterLabel}>{COPY[language].feelsLike}</Text>
                  <Text style={styles.heroFooterValue}>
                    {Math.round(weather.apparentTemperature)}°
                  </Text>
                  <View style={styles.heroFooterDivider} />
                  <Text style={[styles.heroFooterLabel, styles.heroSource]}>
                    {isOffline ? COPY[language].offline : 'OPEN-METEO'}
                  </Text>
                </View>
              </View>
            </View>

            <View
              accessibilityLiveRegion={hazard.level === 'red' ? 'assertive' : 'polite'}
              style={[
                styles.alertCard,
                {
                  backgroundColor: hazard.level === 'none' ? palette.surface : alertTone.surface,
                  borderColor: hazard.level === 'none' ? palette.border : alertTone.border,
                },
              ]}
            >
              <View style={[styles.alertIcon, { backgroundColor: alertTone.accent }]}>
                <Text style={[styles.alertIconText, { color: alertTone.icon }]}>
                  {hazard.level === 'none' ? '✓' : '!'}
                </Text>
              </View>
              <View style={styles.alertTextWrap}>
                <Text style={[styles.alertKicker, { color: alertTone.accent }]}>
                  {ALERT_LABELS[language][hazard.level]}
                </Text>
                <Text style={[styles.alertTitle, { color: alertTone.text }]}>{hazard.title}</Text>
                <Text style={[styles.alertAdvice, { color: alertTone.text }]}>{hazard.advice}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={COPY[language].speak}
                style={[styles.voiceButton, { backgroundColor: alertTone.accent }]}
                onPress={speakAlert}
              >
                <ActionIcon name="voice" color={alertTone.icon} />
              </Pressable>
            </View>
            <Text style={styles.alertDisclaimer}>{COPY[language].alertDisclaimer}</Text>

            <View style={styles.metricsRow}>
              <Metric
                styles={styles}
                label={language === 'mk' ? 'ВЕТЕР' : 'WIND'}
                value={`${Math.round(weather.windSpeed)}`}
                unit="km/h"
              />
              <View style={styles.statDivider} />
              <Metric
                styles={styles}
                label={language === 'mk' ? 'ВРНЕЖИ' : 'RAIN'}
                value={weather.precipitation.toFixed(1)}
                unit="mm"
              />
              <View style={styles.statDivider} />
              <Metric
                styles={styles}
                label="UV"
                value={weather.uvIndex.toFixed(1)}
                unit=""
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>{COPY[language].forecast}</Text>
              <Text style={styles.sectionMeta}>{COPY[language].outlook}</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hourlyRow}
            >
              {nextHours.map((point, index) => (
                <View
                  key={point.time}
                  style={[styles.hourCard, index === 0 && styles.hourCardCurrent]}
                >
                  <Text style={styles.hourTime}>
                    {new Date(point.time).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                  <WeatherGlyph code={point.weatherCode} size={25} color={palette.accent} />
                  <Text style={styles.hourTemp}>{Math.round(point.temperature)}°</Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.actionsRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={COPY[language].radar}
                style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                onPress={openRadar}
              >
                <ActionIcon name="radar" color={palette.accent} />
                <Text style={styles.actionLabel}>{COPY[language].radarShort}</Text>
                <Text style={styles.actionArrow}>↗</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${COPY[language].safePlace}. ${COPY[language].safeText}`}
                style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
                onPress={openSafePlace}
              >
                <ActionIcon name="shelter" color={palette.accent} />
                <Text style={styles.actionLabel}>{COPY[language].safeShort}</Text>
                <Text style={styles.actionArrow}>↗</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({
  label,
  value,
  unit,
  styles,
}: {
  label: string;
  value: string;
  unit: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <View style={styles.metricReading}>
        <Text style={styles.metricValue}>{value}</Text>
        {unit ? <Text style={styles.metricUnit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

function BrandMark({ color }: { color: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      <Circle cx={14} cy={14} r={12} stroke={color} strokeWidth={1.5} opacity={0.65} />
      <Path
        d="M5.5 17.5c2.4-2.2 4.8-2.2 7.2 0s4.8 2.2 7.2 0 3.6-2.2 4.8-1.6M7 12.5c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function displayPlaceName(placeName: string, fallback: string): string {
  const firstPart = placeName.split(',')[0].trim();
  return Number.isFinite(Number(firstPart)) ? fallback.toLocaleUpperCase() : firstPart.toLocaleUpperCase();
}

function ThemeIcon({ color, isDark }: { color: string; isDark: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      {isDark ? (
        <>
          <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={1.7} />
          <Path
            d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
            stroke={color}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
        </>
      ) : (
        <Path
          d="M20.2 15.1A8.4 8.4 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

function ActionIcon({ name, color }: { name: 'voice' | 'radar' | 'shelter'; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {name === 'voice' ? (
        <>
          <Path d="M4 10v4h4l5 4V6l-5 4H4Z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
          <Path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
        </>
      ) : name === 'radar' ? (
        <>
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.5} />
          <Circle cx={12} cy={12} r={5} stroke={color} strokeWidth={1.5} opacity={0.7} />
          <Path d="M12 12 18.5 5.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
          <Circle cx={12} cy={12} r={1.5} fill={color} />
        </>
      ) : (
        <>
          <Path d="m3.5 10 8.5-7 8.5 7v10.5H3.5V10Z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
          <Path d="M9 20.5v-6h6v6m-3-13v2.5m-1.25-1.25h2.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

function HeroBackdrop({ theme }: { theme: AppTheme }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 250" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="heroGradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={theme.heroStart} />
          <Stop offset="1" stopColor={theme.heroEnd} />
        </LinearGradient>
        <RadialGradient id="heroGlow" cx="72%" cy="36%" rx="60%" ry="62%">
          <Stop offset="0" stopColor={theme.heroGlow} stopOpacity={theme === APP_THEMES.dark ? 0.25 : 0.52} />
          <Stop offset="1" stopColor={theme.heroGlow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d="M0 0h360v250H0z" fill="url(#heroGradient)" />
      <Ellipse cx={270} cy={90} rx={155} ry={125} fill="url(#heroGlow)" />
      <Path d="M220 250c18-44 66-43 83-77s-12-52 20-91M250 250c21-31 50-32 64-57s-7-41 19-72M284 250c18-21 38-23 50-41s-1-30 17-49" fill="none" stroke={theme.heroGlow} strokeOpacity={0.12} strokeWidth={1} />
    </Svg>
  );
}

function WeatherIllustration({ code }: { code: number }) {
  const fog = code === 45 || code === 48;
  const cloud = code > 1 && code < 95 && !fog;
  const snow = (code >= 71 && code <= 77) || code >= 85 && code <= 86;
  const rain = ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) && !snow;
  const sunny = code <= 2;
  return (
    <Svg width={132} height={112} viewBox="0 0 132 112" fill="none">
      {sunny ? (
        <>
          <Circle cx={91} cy={35} r={28} fill="#F5D99A" opacity={0.12} />
          <Circle cx={91} cy={35} r={18} fill="#F6D28B" />
        </>
      ) : null}
      {cloud ? (
        <Path
          d="M35 74c-9.4 0-17-7.3-17-16.2 0-8.6 7.1-15.7 16-16.2C38.2 30.7 48.1 24 59.4 24c15 0 27.1 11.8 27.1 26.4h4.2c9.2 0 16.7 7.1 16.7 15.8S100 82 90.7 82H35v-8Z"
          fill="#F2F7F7"
          opacity={0.96}
        />
      ) : null}
      {fog ? (
        <Path d="M30 50h68M24 61h76M34 72h60" stroke="#E8F1F1" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
      ) : null}
      {rain ? (
        <Path d="m43 91-4 9m23-9-4 9m23-9-4 9" stroke="#9DE0EA" strokeWidth={4} strokeLinecap="round" />
      ) : null}
      {snow ? (
        <Path d="M41 94v12m-5-9 10 6m0-6-10 6m28-9v12m-5-9 10 6m0-6-10 6m28-9v12m-5-9 10 6m0-6-10 6" stroke="#EAF8FF" strokeWidth={1.8} strokeLinecap="round" />
      ) : null}
      {code >= 95 ? (
        <Path d="m67 81-9 15h9l-4 12 14-18h-9l5-9" fill="#F3D28B" />
      ) : null}
    </Svg>
  );
}

function WeatherGlyph({ code, size, color }: { code: number; size: number; color: string }) {
  const fog = code === 45 || code === 48;
  const snow = (code >= 71 && code <= 77) || code >= 85 && code <= 86;
  const rain = ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) && !snow;
  const cloudy = code > 1 && code < 95 && !fog;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      {code <= 2 ? <Circle cx={16} cy={14} r={7} fill="#F2C878" /> : null}
      {cloudy ? (
        <Path d="M7 21c-3 0-5-2-5-5s2-5 5-5c1-4 4-6 8-6 5 0 8 3 8 8h2c3 0 5 2 5 5s-2 4-5 4H7v-1Z" fill={color} />
      ) : null}
      {fog ? <Path d="M5 11h22M3 16h22M7 21h20" stroke={color} strokeWidth={2} strokeLinecap="round" /> : null}
      {rain ? <Path d="m10 24-2 4m9-4-2 4m9-4-2 4" stroke={color} strokeWidth={2} strokeLinecap="round" /> : null}
      {snow ? <Path d="M9 25v5m-2-4 4 3m0-3-4 3m11-4v5m-2-4 4 3m0-3-4 3m8-4v5m-2-4 4 3m0-3-4 3" stroke={color} strokeWidth={1.4} strokeLinecap="round" /> : null}
      {code >= 95 ? <Path d="m17 18-5 7h4l-2 5 7-9h-4l2-3" fill="#E8B94F" /> : null}
    </Svg>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.background },
    scroll: { paddingHorizontal: 20, paddingBottom: 36 },
    header: {
      paddingTop: 12,
      paddingBottom: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    brandBlock: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    brandMark: {
      width: 38,
      height: 38,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brand: { color: theme.text, fontSize: 17, fontWeight: '900', letterSpacing: 1.4 },
    brandCaption: { color: theme.muted, fontSize: 8, fontWeight: '800', letterSpacing: 1.2, marginTop: 3 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    themeButton: {
      minWidth: 68,
      height: 46,
      paddingHorizontal: 10,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    themeButtonText: { color: theme.text, fontWeight: '700', fontSize: 12 },
    languageButton: {
      minWidth: 46,
      height: 46,
      paddingHorizontal: 7,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    languageText: { color: theme.text, fontWeight: '800', fontSize: 11 },
    loading: { minHeight: 420, alignItems: 'center', justifyContent: 'center', gap: 16 },
    loadingText: { color: theme.muted },
    errorCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 18,
      marginBottom: 16,
    },
    errorText: { color: theme.text, lineHeight: 21, marginBottom: 12 },
    retryButton: {
      minHeight: 48,
      alignSelf: 'flex-start',
      backgroundColor: theme.accent,
      borderRadius: 14,
      paddingHorizontal: 16,
      justifyContent: 'center',
    },
    retryText: { color: theme.accentText, fontWeight: '800' },
    hero: {
      height: 256,
      backgroundColor: theme.heroStart,
      borderRadius: 24,
      overflow: 'hidden',
      marginBottom: 14,
    },
    heroContent: { flex: 1, paddingHorizontal: 19, paddingTop: 17, paddingBottom: 14 },
    heroTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroEyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.accent },
    heroEyebrowText: { color: theme.heroMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1.25 },
    heroUpdated: { color: theme.heroMuted, fontSize: 12, fontWeight: '700' },
    heroMain: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroReading: { flex: 1 },
    temperature: { color: theme.heroText, fontSize: 76, lineHeight: 82, fontWeight: '300', letterSpacing: -3 },
    degree: { fontWeight: '200', fontSize: 56 },
    condition: { color: theme.heroMuted, fontSize: 15, fontWeight: '700', marginTop: -1 },
    heroArt: { width: 132, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
    heroFooter: {
      minHeight: 35,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: `${theme.heroMuted}55`,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 7,
      paddingTop: 10,
    },
    heroFooterLabel: { color: theme.heroMuted, fontSize: 9, fontWeight: '800', letterSpacing: 0.75 },
    heroFooterValue: { color: theme.heroText, fontSize: 12, fontWeight: '800', marginRight: 3 },
    heroFooterDivider: { width: 1, height: 13, backgroundColor: `${theme.heroMuted}66`, marginHorizontal: 3 },
    heroSource: { marginLeft: 'auto' },
    alertCard: {
      minHeight: 78,
      borderRadius: 17,
      borderWidth: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 13,
      paddingVertical: 12,
    },
    alertIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    alertIconText: { fontSize: 18, fontWeight: '900' },
    alertTextWrap: { flex: 1, marginLeft: 11 },
    alertKicker: { fontSize: 9, fontWeight: '900', letterSpacing: 1.1, marginBottom: 3 },
    alertTitle: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
    alertAdvice: { fontSize: 11, lineHeight: 15 },
    voiceButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
    },
    alertDisclaimer: { color: theme.muted, fontSize: 10, lineHeight: 14, marginTop: 7, marginLeft: 2 },
    metricsRow: {
      minHeight: 80,
      marginTop: 17,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    metric: { flex: 1, alignItems: 'center', paddingVertical: 12 },
    metricLabel: { color: theme.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
    metricReading: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 5 },
    metricValue: { color: theme.text, fontSize: 17, fontWeight: '800' },
    metricUnit: { color: theme.muted, fontSize: 10, fontWeight: '700' },
    statDivider: { height: 34, width: 1, backgroundColor: theme.border },
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: 21,
      marginBottom: 11,
    },
    sectionTitle: { color: theme.text, fontSize: 17, fontWeight: '900' },
    sectionMeta: { color: theme.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
    hourlyRow: { gap: 5, paddingRight: 4 },
    hourCard: {
      width: 57,
      height: 105,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    hourCardCurrent: { backgroundColor: theme.accentSoft },
    hourTime: { color: theme.muted, fontSize: 10, fontWeight: '700' },
    hourTemp: { color: theme.text, fontSize: 15, fontWeight: '800' },
    actionsRow: { flexDirection: 'row', gap: 10, marginTop: 17 },
    actionButton: {
      flex: 1,
      minHeight: 58,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    actionPressed: { opacity: 0.72 },
    actionLabel: { color: theme.text, flex: 1, fontSize: 12, fontWeight: '800' },
    actionArrow: { color: theme.muted, fontSize: 17, fontWeight: '700' },
  });
}
