export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/weather') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET') {
      return json({ error: 'Metoda niedozwolona.' }, 405);
    }
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return json({ error: 'Niepoprawne współrzędne.' }, 400);
    }
    if (!env.GOOGLE_WEATHER_KEY) {
      return json({ error: 'Brak klucza Weather API w konfiguracji serwera.' }, 500);
    }
    const api = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    api.searchParams.set('key', env.GOOGLE_WEATHER_KEY);
    api.searchParams.set('location.latitude', lat.toString());
    api.searchParams.set('location.longitude', lng.toString());
    api.searchParams.set('units_system', 'METRIC');
    api.searchParams.set('languageCode', 'pl');

    const response = await fetch(api);
    if (!response.ok) {
      const details = await response.text();
      return json({ error: 'Google odrzucił zapytanie.', status: response.status, details }, 502);
    }
    const data = await response.json();
    return json({
      description: data.weatherCondition?.description?.text || '',
      temperature: data.temperature?.degrees ?? null,
      feelsLike: data.feelsLikeTemperature?.degrees ?? null,
      windKmh: data.wind?.speed?.value ?? null,
      windGustKmh: data.wind?.gust?.value ?? null,
      rainChance: data.precipitation?.probability?.percent ?? null,
      humidity: data.relativeHumidity ?? null,
      cloudCover: data.cloudCover ?? null,
      updated: data.currentTime || null,
    }, 200);
  },
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
