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
  if (code <= 3) return language === 'mk' ? 'Делумно облачно' : 'Partly cloudy';
  if (code <= 48) return language === 'mk' ? 'Магла' : 'Fog';
  if (code <= 67) return language === 'mk' ? 'Дожд' : 'Rain';
  if (code <= 77) return language === 'mk' ? 'Снег' : 'Snow';
  if (code <= 82) return language === 'mk' ? 'Пливање дожд' : 'Rain showers';
  if (code <= 99) return language === 'mk' ? 'Грмотевици' : 'Thunderstorm';
  return language === 'mk' ? 'Непознато' : 'Unknown';
}
