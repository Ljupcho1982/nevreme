export type HazardLevel = 'none' | 'yellow' | 'orange' | 'red';

export type Hazard = {
  level: HazardLevel;
  title: string;
  advice: string;
};

export type ForecastPoint = {
  time: string;
  temperature: number;
  precipitation: number;
  windSpeed: number;
  weatherCode: number;
};

export type WeatherSnapshot = {
  latitude: number;
  longitude: number;
  placeName: string;
  updatedAt: string;
  temperature: number;
  apparentTemperature: number;
  precipitation: number;
  windSpeed: number;
  weatherCode: number;
  uvIndex: number;
  hourly: ForecastPoint[];
};
