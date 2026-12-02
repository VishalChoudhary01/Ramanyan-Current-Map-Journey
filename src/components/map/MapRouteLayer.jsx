import { useEffect, useMemo, useRef } from 'react';
import { journeyLegs, routeGroups } from '../../data/stages.js';
import { createRouteFeatureCollection, createRouteSegments } from '../../lib/routeGeometry.js';

const SOURCE_ID = 'ramayana-route-graph';

const ROUTE_LAYERS = [
  {
    id: 'ramayana-route-casing',
    type: 'line',
    source: SOURCE_ID,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#101e17',
      'line-width': 5.8,
      'line-opacity': 0.74,
    },
  },
  {
    id: 'ramayana-route-feature',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'lineKind'], 'geographic-feature'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': 3.1,
      'line-opacity': 0.98,
    },
  },
  {
    id: 'ramayana-route-narrative-halo',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'lineKind'], 'narrative'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': 5.2,
      'line-opacity': ['match', ['get', 'status'], 'active', 0.30, 'completed', 0.25, 0.16],
      'line-blur': 1.1,
    },
  },
  {
    id: 'ramayana-route-narrative',
    type: 'line',
    source: SOURCE_ID,
    filter: ['==', ['get', 'lineKind'], 'narrative'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['match', ['get', 'status'], 'active', 3.2, 'completed', 2.7, 2.2],
      'line-opacity': ['match', ['get', 'status'], 'active', 1, 'completed', 0.94, 0.72],
      'line-dasharray': [2.2, 1.35],
    },
  },
];

function addRouteLayers(map, featureCollection) {
  if (!map.isStyleLoaded()) return false;

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, { type: 'geojson', data: featureCollection });
  } else {
    map.getSource(SOURCE_ID)?.setData(featureCollection);
  }

  const firstSymbolLayer = map.getStyle()?.layers?.find((layer) => layer.type === 'symbol')?.id;
  ROUTE_LAYERS.forEach((layer) => {
    if (!map.getLayer(layer.id)) map.addLayer(layer, firstSymbolLayer);
  });

  return true;
}

export function MapRouteLayer({ map, locations, activeIndex }) {
  const segments = useMemo(() => createRouteSegments(locations, routeGroups), [locations]);
  const featureCollection = useMemo(
    () => createRouteFeatureCollection(segments, journeyLegs, activeIndex, locations),
    [segments, activeIndex, locations],
  );
  const latestDataRef = useRef(featureCollection);
  latestDataRef.current = featureCollection;

  useEffect(() => {
    if (!map) return undefined;
    let disposed = false;

    const ensureRouteLayers = () => {
      if (disposed) return;
      addRouteLayers(map, latestDataRef.current);
    };

    map.on('style.load', ensureRouteLayers);
    if (map.isStyleLoaded()) ensureRouteLayers();

    return () => {
      disposed = true;
      map.off('style.load', ensureRouteLayers);
    };
  }, [map]);

  useEffect(() => {
    if (!map?.isStyleLoaded()) return;
    const source = map.getSource(SOURCE_ID);
    source?.setData(featureCollection);
  }, [map, featureCollection]);

  return null;
}
