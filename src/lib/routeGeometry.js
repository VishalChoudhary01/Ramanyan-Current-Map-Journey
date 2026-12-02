import { isRenderableMapPoint } from './mapLocation.js';

const EARTH_RADIUS_KM = 6371;
const toRadians = (value) => (value * Math.PI) / 180;
const toDegrees = (value) => (value * 180) / Math.PI;
const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function haversineDistanceKm(from, to) {
  const latitudeDelta = toRadians(to.lat - from.lat);
  const longitudeDelta = toRadians(to.lon - from.lon);
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function interpolateGreatCircle(from, to, progress) {
  const t = clamp01(progress);
  const lat1 = toRadians(from.lat);
  const lon1 = toRadians(from.lon);
  const lat2 = toRadians(to.lat);
  const lon2 = toRadians(to.lon);
  const start = [Math.cos(lat1) * Math.cos(lon1), Math.cos(lat1) * Math.sin(lon1), Math.sin(lat1)];
  const end = [Math.cos(lat2) * Math.cos(lon2), Math.cos(lat2) * Math.sin(lon2), Math.sin(lat2)];
  const dot = Math.max(-1, Math.min(1, start[0] * end[0] + start[1] * end[1] + start[2] * end[2]));
  const angle = Math.acos(dot);

  if (angle < 1e-7) {
    return [from.lon + (to.lon - from.lon) * t, from.lat + (to.lat - from.lat) * t];
  }

  const denominator = Math.sin(angle);
  const startWeight = Math.sin((1 - t) * angle) / denominator;
  const endWeight = Math.sin(t * angle) / denominator;
  const x = startWeight * start[0] + endWeight * end[0];
  const y = startWeight * start[1] + endWeight * end[1];
  const z = startWeight * start[2] + endWeight * end[2];
  return [toDegrees(Math.atan2(y, x)), toDegrees(Math.atan2(z, Math.hypot(x, y)))];
}

export function sampleGreatCircle(from, to, steps = 64, progress = 1) {
  const t = clamp01(progress);
  const count = Math.max(1, Math.ceil(steps * t));
  return Array.from({ length: count + 1 }, (_, index) => interpolateGreatCircle(from, to, (index / count) * t));
}

export function createCoordinateEdgeKey(from, to, precision = 5) {
  const fromKey = Number(from.lon).toFixed(precision) + ',' + Number(from.lat).toFixed(precision);
  const toKey = Number(to.lon).toFixed(precision) + ',' + Number(to.lat).toFixed(precision);
  return fromKey < toKey ? fromKey + '|' + toKey : toKey + '|' + fromKey;
}

function isValidLineString(geometry) {
  return geometry?.type === 'LineString'
    && Array.isArray(geometry.coordinates)
    && geometry.coordinates.length >= 2
    && geometry.coordinates.every((coordinate) => (
      Array.isArray(coordinate)
      && coordinate.length >= 2
      && Number.isFinite(coordinate[0])
      && Number.isFinite(coordinate[1])
      && Math.abs(coordinate[0]) <= 180
      && Math.abs(coordinate[1]) <= 90
    ));
}

export function createRouteSegments(locations, routeGroups) {
  const seenEdges = new Set();
  const segments = [];

  routeGroups.forEach((route) => {
    if (route.type === 'geographic-feature' && isValidLineString(route.geometry)) {
      segments.push({
        id: route.id,
        routeId: route.id,
        route,
        type: 'geographic-feature',
        fromId: null,
        toId: null,
        from: null,
        to: null,
        coordinateEdgeKey: 'feature:' + route.id,
        coordinates: route.geometry.coordinates,
      });
      return;
    }

    (route.connections || []).forEach(([fromId, toId]) => {
      const from = locations[fromId];
      const to = locations[toId];
      if (!isRenderableMapPoint(from) || !isRenderableMapPoint(to)) return;

      const coordinateEdgeKey = createCoordinateEdgeKey(from, to);
      if (seenEdges.has(coordinateEdgeKey)) return;
      seenEdges.add(coordinateEdgeKey);

      segments.push({
        id: route.id + '-' + fromId + '-' + toId,
        routeId: route.id,
        route,
        type: 'narrative',
        fromId,
        toId,
        from,
        to,
        coordinateEdgeKey,
        coordinates: sampleGreatCircle(from, to, 64),
      });
    });
  });

  return segments;
}

export function getCompletedEdgeKeys(journeyLegs, activeIndex, locations = []) {
  const completed = new Set();
  journeyLegs.forEach((leg) => {
    if (leg.fromIndex >= activeIndex) return;
    leg.waypointIds.slice(0, -1).forEach((fromId, index) => {
      const toId = leg.waypointIds[index + 1];
      const from = locations[fromId];
      const to = locations[toId];
      if (isRenderableMapPoint(from) && isRenderableMapPoint(to)) {
        completed.add(createCoordinateEdgeKey(from, to));
      }
    });
  });
  return completed;
}

export function findJourneyLeg(journeyLegs, activeIndex) {
  return journeyLegs.find((leg) => leg.fromIndex === activeIndex) || null;
}

export function getLegEdgeKeys(leg, locations) {
  const edges = new Set();
  if (!leg) return edges;
  leg.waypointIds.slice(0, -1).forEach((fromId, index) => {
    const from = locations[fromId];
    const to = locations[leg.waypointIds[index + 1]];
    if (isRenderableMapPoint(from) && isRenderableMapPoint(to)) {
      edges.add(createCoordinateEdgeKey(from, to));
    }
  });
  return edges;
}

export function createRouteFeatureCollection(segments, journeyLegs, activeIndex, locations) {
  const completed = getCompletedEdgeKeys(journeyLegs, activeIndex, locations);
  const active = getLegEdgeKeys(findJourneyLeg(journeyLegs, activeIndex), locations);

  return {
    type: 'FeatureCollection',
    features: segments.map((segment) => {
      const isFeature = segment.type === 'geographic-feature';
      const status = isFeature
        ? 'feature'
        : active.has(segment.coordinateEdgeKey)
          ? 'active'
          : completed.has(segment.coordinateEdgeKey)
            ? 'completed'
            : 'upcoming';

      return {
        type: 'Feature',
        id: segment.id,
        properties: {
          routeId: segment.routeId,
          label: segment.route.label,
          color: segment.route.color,
          lineKind: segment.type,
          status,
          dashed: segment.type === 'narrative',
          source: segment.route.geometryMetadata?.sources?.[0] || '',
          precision: segment.route.geometryMetadata?.precision || 'computed-geodesic',
        },
        geometry: { type: 'LineString', coordinates: segment.coordinates },
      };
    }),
  };
}

// Compatibility helper retained for any existing consumer of completed paths.
export function createCompletedRouteFeatureCollection(segments, journeyLegs, activeIndex, locations) {
  const completed = getCompletedEdgeKeys(journeyLegs, activeIndex, locations);
  return {
    type: 'FeatureCollection',
    features: segments
      .filter((segment) => segment.type === 'narrative' && completed.has(segment.coordinateEdgeKey))
      .map((segment) => ({
        type: 'Feature',
        id: segment.id,
        properties: {
          routeId: segment.routeId,
          label: segment.route.label,
          color: segment.route.color,
          lineKind: segment.type,
          status: 'completed',
          dashed: true,
        },
        geometry: { type: 'LineString', coordinates: segment.coordinates },
      })),
  };
}

export function sampleJourneyPath(locations, waypointIds, progress, stepsPerLeg = 34) {
  const ids = Array.isArray(waypointIds) ? waypointIds : [];
  if (!ids.length || ids.some((id) => !isRenderableMapPoint(locations[id]))) return [];
  if (ids.length < 2) {
    const location = locations[ids[0]];
    return [[location.lon, location.lat]];
  }

  const legs = ids.slice(0, -1).map((fromId, index) => {
    const from = locations[fromId];
    const to = locations[ids[index + 1]];
    return { from, to, distance: haversineDistanceKm(from, to) };
  });

  const totalDistance = legs.reduce((sum, leg) => sum + leg.distance, 0);
  if (!totalDistance) {
    const first = locations[ids[0]];
    return first ? [[first.lon, first.lat]] : [];
  }

  let remainingDistance = totalDistance * clamp01(progress);
  const coordinates = [];
  legs.forEach((leg) => {
    if (coordinates.length && remainingDistance <= 0) return;
    const legProgress = leg.distance === 0 ? 1 : clamp01(remainingDistance / leg.distance);
    const sampled = sampleGreatCircle(leg.from, leg.to, stepsPerLeg, legProgress);
    coordinates.push(...(coordinates.length ? sampled.slice(1) : sampled));
    remainingDistance -= leg.distance;
  });
  return coordinates;
}
