// Weather forecast for outdoor games, from Open-Meteo (free, no key needed).
// Forecasts reach about 16 days ahead.

export interface GameForecast {
  tempF: number;
  rainChance: number;
  windMph: number;
  summary: string;
}

const CODES: Record<number, string> = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Rain showers", 81: "Rain showers", 82: "Violent showers", 85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorms", 96: "Thunderstorms with hail", 99: "Thunderstorms with hail",
};

export async function forecastFor(lat: number, lon: number, startIso: string): Promise<GameForecast | null> {
  const start = new Date(startIso);
  const days = (start.getTime() - Date.now()) / 86_400_000;
  if (days < -0.2 || days > 15) return null;
  const day = start.toISOString().slice(0, 10);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m` +
    `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=UTC&start_date=${day}&end_date=${day}`;
  try {
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const j = await res.json();
    const times: string[] = j.hourly?.time ?? [];
    const hour = start.toISOString().slice(0, 13) + ":00";
    const i = Math.max(0, times.indexOf(hour));
    if (!times.length) return null;
    return {
      tempF: Math.round(j.hourly.temperature_2m[i]),
      rainChance: j.hourly.precipitation_probability[i] ?? 0,
      windMph: Math.round(j.hourly.wind_speed_10m[i]),
      summary: CODES[j.hourly.weather_code[i]] ?? "—",
    };
  } catch {
    return null;
  }
}
