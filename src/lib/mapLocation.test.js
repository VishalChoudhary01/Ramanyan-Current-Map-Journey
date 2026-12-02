import test from 'node:test';
import assert from 'node:assert/strict';
import { locations } from '../data/locations.js';
import { hindiLocations } from '../i18n/hindiContent.js';
import { getMapLabel, isRenderableMapPoint } from './mapLocation.js';
import { createRouteSegments, sampleJourneyPath } from './routeGeometry.js';
import { routeGroups } from '../data/stages.js';

const expectedIds = Array.from({length: 41}, (_, index) => index);
const intentionallyUnmapped = [3,7,9,11,12,13,17,18,22,23,24,25,26,31,32,39];

test('all 41 story stops keep stable, unique ids', () => {
  assert.equal(locations.length, 41);
  assert.deepEqual(locations.map((location) => location.id), expectedIds);
});

test('every location has an explicit point or no-pin map decision', () => {
  for (const location of locations) {
    assert.ok(['point', 'none'].includes(location.mapDisplay?.type), `Missing map decision for ${location.id}`);
  }
});

test('every rendered point has valid coordinates and complete English and Hindi labels', () => {
  for (const location of locations.filter(isRenderableMapPoint)) {
    assert.ok(getMapLabel(location)?.name, `Missing English marker name for ${location.id}`);
    assert.ok(getMapLabel(location)?.place, `Missing English map place for ${location.id}`);
    assert.ok(hindiLocations[location.id]?.name?.trim(), `Missing Hindi marker name for ${location.id}`);
    assert.ok(hindiLocations[location.id]?.presentDayName?.trim(), `Missing Hindi map place for ${location.id}`);
  }
});

test('unresolved or broad story locations do not keep guessed coordinates', () => {
  for (const id of intentionallyUnmapped) {
    const location = locations[id];
    assert.equal(location.mapDisplay.type, 'none');
    assert.equal(location.lat, null);
    assert.equal(location.lon, null);
    assert.equal(isRenderableMapPoint(location), false);
    assert.ok(location.mapDisplay.reason?.trim());
  }
});

test('important modern anchors use corrected named-place coordinates', () => {
  const expected = {
    4:[25.5875667,81.6394944],
    5:[25.4586072,81.8576468],
    6:[25.1713811,80.8531176],
    8:[25.0739402,80.8638552],
    14:[15.353764,76.477375],
    15:[15.3408,76.4667],
    19:[6.932,80.812],
    20:[9.28807,79.31737],
    28:[26.651,82.1362],
    33:[26.605735,80.269765],
    34:[26.605735,80.269765],
    35:[26.605735,80.269765],
    40:[27.5019833,82.0510389],
  };
  for (const [rawId, coordinates] of Object.entries(expected)) {
    const location = locations[Number(rawId)];
    assert.ok(isRenderableMapPoint(location));
    assert.deepEqual([location.lat, location.lon], coordinates);
  }
});

test('undefined, null, whitespace and literal undefined labels are rejected', () => {
  for (const invalid of [undefined, null, '', '   ', 'undefined', 'null', 'NaN']) {
    const candidate = { mapDisplay: { type: 'point' }, lat: 10, lon: 20, name: invalid, presentDayName: 'A real place' };
    assert.equal(isRenderableMapPoint(candidate), false);
    assert.equal(getMapLabel(candidate), null);
  }
});

test('route geometry only uses verified map points', () => {
  const segments = createRouteSegments(locations, routeGroups);
  assert.ok(segments.length > 0);
  for (const segment of segments) {
    assert.ok(isRenderableMapPoint(segment.from));
    assert.ok(isRenderableMapPoint(segment.to));
  }
});

test('a narrative leg with an unmapped stop does not create a fabricated particle path', () => {
  assert.deepEqual(sampleJourneyPath(locations, [3, 4], 0.5), []);
  assert.deepEqual(sampleJourneyPath(locations, [31, 32], 0.5), []);
});

test('Valmiki hermitage story scenes share the current Bithoor Ashram marker', () => {
  const hermitageStops = locations.filter((location) => [33,34,35].includes(location.id));
  assert.equal(hermitageStops.length, 3);
  assert.ok(hermitageStops.every(isRenderableMapPoint));
  assert.equal(new Set(hermitageStops.map((location) => location.lat + ',' + location.lon)).size, 1);
});

test('route segments do not bridge over an unmapped story stop', () => {
  const segments = createRouteSegments(locations, routeGroups);
  for (const segment of segments) {
    const index = segment.route.locationIds.indexOf(segment.fromId);
    assert.notEqual(index, -1);
    assert.equal(segment.route.locationIds[index + 1], segment.toId);
  }
});

test('a malformed present-day label falls back to the valid regional name', () => {
  const candidate = {
    mapDisplay: { type: 'point' },
    lat: 10,
    lon: 20,
    name: 'Known place',
    presentDayName: 'undefined',
    region: 'Confirmed region',
  };
  assert.equal(isRenderableMapPoint(candidate), true);
  assert.deepEqual(getMapLabel(candidate), { name: 'Known place', place: 'Confirmed region' });
});
