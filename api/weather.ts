import { getHistoricalRainfall, getLiveWeather, searchLocations } from '../server/weather.ts';
import { getQueryParam, sendJson, type ApiRequest, type ApiResponse } from '../server/http.ts';

function resolveAction(req: ApiRequest): string {
  const qp = getQueryParam(req, 'action');
  if (qp) return qp.toLowerCase();
  const rawPath = (req.url || '').split('?')[0];
  if (rawPath.endsWith('/search')) return 'search';
  if (rawPath.endsWith('/rainfall-history')) return 'rainfall-history';
  return 'forecast';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const action = resolveAction(req);

  if (action === 'search') {
    const q = (getQueryParam(req, 'q') || '').trim();
    if (q.length < 2) {
      sendJson(res, 200, { results: [] });
      return;
    }
    try {
      const results = await searchLocations(q.slice(0, 80));
      res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
      sendJson(res, 200, { results });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to search locations right now.';
      sendJson(res, 502, { error: msg });
    }
    return;
  }

  const lat = Number(getQueryParam(req, 'lat'));
  const lng = Number(getQueryParam(req, 'lng'));
  const name = (getQueryParam(req, 'name') || 'Selected Location').trim().slice(0, 80);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    sendJson(res, 400, { error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  if (action === 'rainfall-history') {
    const rangeParam = getQueryParam(req, 'range');
    const range =
      rangeParam === 'daily' || rangeParam === 'weekly' || rangeParam === 'monthly'
        ? rangeParam
        : 'monthly';
    try {
      const data = await getHistoricalRainfall({ lat, lng, name, range });
      res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
      sendJson(res, 200, data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to fetch historical rainfall observations.';
      sendJson(res, 502, { error: msg });
    }
    return;
  }

  const region = getQueryParam(req, 'region')?.trim().slice(0, 100);
  const forceRefresh = getQueryParam(req, 'refresh') === '1';

  try {
    const data = await getLiveWeather({ lat, lng, name, region, forceRefresh });
    res.setHeader(
      'Cache-Control',
      forceRefresh ? 'no-store' : 'public, s-maxage=180, stale-while-revalidate=300'
    );
    sendJson(res, 200, data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to fetch live weather data.';
    sendJson(res, 502, { error: msg });
  }
}
