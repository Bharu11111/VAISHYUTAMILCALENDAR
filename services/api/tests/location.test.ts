import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBackendLocation, parseGpsId } from '../dist/utils/indiaLocations.js';

test('Location Resolver: GPS Pollachi parses coordinates identically with or without explicit lat/lon', () => {
  const fromExplicit = resolveBackendLocation({
    locationId: 'gps_10.5961_77.0154',
    lat: 10.5961,
    lon: 77.0154,
    elevationM: 293,
    timezone: 'Asia/Kolkata',
  });
  const fromGpsIdOnly = resolveBackendLocation({
    locationId: 'gps_10.5961_77.0154',
    timezone: 'Asia/Kolkata',
  });
  assert.ok(fromExplicit);
  assert.ok(fromGpsIdOnly);
  assert.equal(fromExplicit.latitude, 10.5961);
  assert.equal(fromExplicit.longitude, 77.0154);
  assert.equal(fromGpsIdOnly.latitude, 10.5961);
  assert.equal(fromGpsIdOnly.longitude, 77.0154);
  assert.equal(fromGpsIdOnly.timezone, 'Asia/Kolkata');
  assert.equal(fromGpsIdOnly.resolutionSource, 'GPS_ID');
});

test('Location Resolver: Manual Karur & Karur district towns resolve to their actual coordinates (never Pollachi)', () => {
  const karur = resolveBackendLocation({ locationId: 'karur' });
  const kulithalai = resolveBackendLocation({ locationId: 'kulithalai' });
  const pollachi = resolveBackendLocation({ locationId: 'pollachi' });
  assert.ok(karur && kulithalai && pollachi);
  assert.equal(karur.latitude, 10.9601);
  assert.equal(karur.longitude, 78.0766);
  assert.notEqual(karur.longitude, pollachi.longitude);
  assert.equal(kulithalai.districtEn, 'Karur');
  assert.equal(kulithalai.longitude, 78.4148);
});

test('Location Resolver: Unknown or invalid location returns null and NEVER falls back to Pollachi', () => {
  const unknown = resolveBackendLocation({ locationId: 'unknown_fake_city_999' });
  assert.equal(unknown, null);
  const badGps = parseGpsId('gps_999.0_999.0');
  assert.equal(badGps, null);
});
