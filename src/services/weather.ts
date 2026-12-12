import type { ForecastPoint, Hazard, HazardLevel, WeatherSnapshot } from '../types/weather';

type OpenMeteoResponse = {
  latitude: number;
  longitude: number;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    precipitation: number;
    wind_speed_10m: number;
    weather_code: number;
    uv_index: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation: number[];
    wind_speed_10m: number[];
    weather_code: number[];
    uv_index: number[];
  };
  hourly_units: {
    uv_index: string;
  };
  current_units: {
    temperature_2m: string;
  };
};

export async function fetchWeather(
  latitude: number,
  longitude: number,
  placeName: string,
): Promise<WeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code,uv_index',
    hourly: 'temperature_2m,precipitation,wind_speed_10m,weather_code,uv_index',
    timezone: 'auto',
    forecast_days: '3',
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Weather request failed (${response.status})`);
  }

  const data = (await response.json()) as OpenMeteoResponse;
  await correctSnowWithModelConsensus(latitude, longitude, data);
  const hourly: ForecastPoint[] = data.hourly.time.map((time, index) => ({
    time,
    temperature: data.hourly.temperature_2m[index] ?? 0,
    precipitation: data.hourly.precipitation[index] ?? 0,
    windSpeed: data.hourly.wind_speed_10m[index] ?? 0,
    weatherCode: data.hourly.weather_code[index] ?? 0,
  }));

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    placeName,
    updatedAt: new Date().toISOString(),
    temperature: data.current.temperature_2m,
    apparentTemperature: data.current.apparent_temperature,
    precipitation: data.current.precipitation,
    windSpeed: data.current.wind_speed_10m,
    weatherCode: data.current.weather_code,
    uvIndex: data.current.uv_index,
    hourly: hourly.filter((point) => point.time > data.current.time),
  };
}

// Open-Meteo's default model can call precipitation snow when other models, and the
// ground, say rain (seen in Kavadarci at about 1 °C). When the default says snow, ask
// several other models for the same hours and follow the majority on rain vs snow.
const CONSENSUS_MODELS = ['icon_seamless', 'ecmwf_ifs025', 'gfs_seamless', 'meteofrance_seamless', 'ukmo_seamless'];
const SNOW_TO_RAIN: Record<number, number> = { 71: 61, 73: 63, 75: 65, 77: 61, 85: 80, 86: 81 };
const isSnow = (code: number) => code in SNOW_TO_RAIN;
const isLiquid = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82);

async function correctSnowWithModelConsensus(latitude: number, longitude: number, data: OpenMeteoResponse) {
  const snowHours = data.hourly.weather_code.some(isSnow);
  if (!isSnow(data.current.weather_code) && !snowHours) return;
  try {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      hourly: 'weather_code',
      models: CONSENSUS_MODELS.join(','),
      timezone: 'auto',
      forecast_days: '3',
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
    if (!response.ok) return;
    const models = (await response.json()) as { hourly: Record<string, Array<number | null>> };
    const rainWins = (index: number) => {
      let liquid = 0;
      let snow = 0;
      for (const model of CONSENSUS_MODELS) {
        const code = models.hourly[`weather_code_${model}`]?.[index];
        if (code == null) continue;
        if (isLiquid(code)) liquid += 1;
        else if (isSnow(code)) snow += 1;
      }
      return liquid > snow;
    };
    data.hourly.weather_code = data.hourly.weather_code.map((code, index) =>
      isSnow(code) && rainWins(index) ? SNOW_TO_RAIN[code] : code,
    );
    if (isSnow(data.current.weather_code)) {
      const hour = data.current.time.slice(0, 13);
      const index = data.hourly.time.findIndex((time) => time.slice(0, 13) === hour);
      if (index >= 0 && rainWins(index)) data.current.weather_code = SNOW_TO_RAIN[data.current.weather_code];
    }
  } catch {
    // Keep the default model's answer if the comparison can't be fetched.
  }
}

export function getHazard(
  weather: WeatherSnapshot,
  language: 'en' | 'mk',
): Hazard {
  const highTemperature = Math.max(weather.temperature, weather.apparentTemperature);
  const highWind = Math.max(weather.windSpeed, ...weather.hourly.slice(0, 6).map((point) => point.windSpeed));
  const heavyPrecipitation = Math.max(weather.precipitation, ...weather.hourly.slice(0, 6).map((point) => point.precipitation));
  const thunderstorm = weather.weatherCode >= 95 || weather.hourly.slice(0, 6).some((point) => point.weatherCode >= 95);
  const heavySnow = weather.weatherCode >= 71 && weather.weatherCode <= 77;

  let level: HazardLevel = 'none';
  if (thunderstorm || highWind >= 50 || heavyPrecipitation >= 15 || highTemperature >= 40 || weather.uvIndex >= 11 || weather.temperature <= -20) {
    level = 'red';
  } else if (highWind >= 35 || heavyPrecipitation >= 8 || highTemperature >= 36 || weather.uvIndex >= 8 || weather.temperature <= -10 || heavySnow) {
    level = 'orange';
  } else if (highWind >= 25 || heavyPrecipitation >= 3 || highTemperature >= 32 || weather.uvIndex >= 6 || weather.temperature <= -5) {
    level = 'yellow';
  }

  const copy = {
    en: {
      none: ['No app alert', "Forecast is below Nevreme's alert thresholds."],
      yellow: ['Weather alert', 'Stay aware of changing conditions.'],
      orange: ['Take precautions', 'Avoid exposed areas and prepare to change plans.'],
      red: ['Danger warning', 'Seek shelter now and follow official local instructions.'],
    },
    mk: {
      none: ['Нема предупредување', 'Прогнозата е под праговите за предупредување на апликацијата.'],
      yellow: ['Временско предупредување', 'Бидете внимателни на промените во времето.'],
      orange: ['Преземете мерки', 'Избегнувајте отворени површини и прилагодете ги плановите.'],
      red: ['Опасност', 'Побарајте засолниште веднаш и следете ги официјалните упатства.'],
    },
  } as const;

  const [title, advice] = copy[language][level];
  return { level, title, advice };
}

export function weatherLabel(code: number, language: 'en' | 'mk'): string {
  if (code === 0) return language === 'mk' ? 'Сончево' : 'Clear';
  if (code <= 2) return language === 'mk' ? 'Делумно облачно' : 'Partly cloudy';
  if (code === 3) return language === 'mk' ? 'Облачно' : 'Cloudy';
  if (code <= 48) return language === 'mk' ? 'Магла' : 'Fog';
  if (code <= 67) return language === 'mk' ? 'Дожд' : 'Rain';
  if (code <= 77) return language === 'mk' ? 'Снег' : 'Snow';
  if (code <= 82) return language === 'mk' ? 'Повремен дожд' : 'Rain showers';
  if (code <= 86) return language === 'mk' ? 'Повремен снег' : 'Snow showers';
  if (code <= 99) return language === 'mk' ? 'Грмотевици' : 'Thunderstorm';
  return language === 'mk' ? 'Непознато' : 'Unknown';
}
