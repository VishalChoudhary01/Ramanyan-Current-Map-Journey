import { useCallback, useEffect, useRef, useState } from 'react';
import { AttributionControl, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { createMapStyle, initialCamera } from '../../lib/mapStyle.js';
import { haversineDistanceKm } from '../../lib/routeGeometry.js';
import { ThreeRouteLayer } from './ThreeRouteLayer.jsx';

function createMarkerGroups(map, locations) {
  const zoom = map.getZoom();
  const clusterRadius = zoom < 5.7 ? 22 : zoom < 7.5 ? 14 : 0;
  const groups = [];

  locations.forEach((location, index) => {
    const point = map.project([location.lon, location.lat]);
    const exactMatch = groups.find((group) => (
      Math.abs(group.location.lon - location.lon) < 0.00001
      && Math.abs(group.location.lat - location.lat) < 0.00001
    ));

    if (exactMatch) {
      exactMatch.indices.push(index);
      return;
    }

    const nearbyMatch = clusterRadius > 0
      ? groups.find((group) => {
        const dx = point.x - group.point.x;
        const dy = point.y - group.point.y;
        return Math.hypot(dx, dy) <= clusterRadius;
      })
      : null;

    if (nearbyMatch) {
      nearbyMatch.indices.push(index);
      return;
    }

    groups.push({ location, point, indices: [index] });
  });

  return groups;
}

function getCameraFlight(map, previous, target, reducedMotion) {
  const distance = previous ? haversineDistanceKm(previous, target) : 1500;
  const samePlace = distance < 1.2;

  if (samePlace) {
    return {
      method: 'easeTo',
      options: {
        center: [target.lon, target.lat],
        zoom: Math.max(map.getZoom(), 6.8),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
        offset: [-140, 0],
        duration: reducedMotion ? 0 : 420,
      },
    };
  }

  const zoom = distance > 1400 ? 5.85 : distance > 500 ? 6.25 : distance > 120 ? 6.9 : 7.55;
  const duration = reducedMotion ? 0 : distance > 1100 ? 2050 : distance > 300 ? 1700 : 1250;

  return {
    method: reducedMotion ? 'easeTo' : 'flyTo',
    options: {
      center: [target.lon, target.lat],
      zoom,
      pitch: distance > 700 ? 34 : 44,
      bearing: map.getBearing(),
      offset: [-140, 0],
      duration,
      curve: 1.24,
      speed: 0.78,
      essential: true,
    },
  };
}

export function InteractiveMap({
  locations,
  activeIndex,
  theme,
  onSelect,
  onMapReady,
  navigationRequest,
  progress,
  progressRef,
  isPlaying,
  reducedMotion,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const selectRef = useRef(onSelect);
  const activeIndexRef = useRef(activeIndex);
  const previousIndexRef = useRef(0);
  const [mapInstance, setMapInstance] = useState(null);
  const [mapError, setMapError] = useState('');

  selectRef.current = onSelect;
  activeIndexRef.current = activeIndex;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: createMapStyle(theme),
      center: initialCamera.center,
      zoom: initialCamera.zoom,
      pitch: initialCamera.pitch,
      bearing: initialCamera.bearing,
      minZoom: 3,
      maxZoom: 18,
      maxPitch: 65,
      attributionControl: false,
      cooperativeGestures: true,
      fadeDuration: 180,
    });

    mapRef.current = map;
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    map.on('error', (event) => {
      if (event?.error?.message) {
        setMapError('Map imagery is temporarily unavailable. You can still explore the journey locations.');
      }
    });

    map.once('load', () => {
      setMapInstance(map);
      setMapError('');
      onMapReady?.(map);
      window.requestAnimationFrame(() => map.resize());
    });

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  const rebuildMarkers = useCallback(() => {
    const map = mapInstance;
    if (!map) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current = [];

    const groups = createMarkerGroups(map, locations);
    groups.forEach((group) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'atlas-marker' + (group.indices.length > 1 ? ' atlas-marker--cluster' : '');
      element.setAttribute('aria-label', group.indices.length > 1
        ? 'Explore ' + group.indices.length + ' nearby story moments'
        : 'Explore ' + group.location.name);
      element.title = group.indices.length > 1
        ? group.indices.length + ' nearby story moments · Select to cycle'
        : group.location.name;
      element.innerHTML = '<span class="atlas-marker__core"></span><span class="atlas-marker__halo"></span>'
        + (group.indices.length > 1 ? '<span class="atlas-marker__count">' + group.indices.length + '</span>' : '');

      element.addEventListener('click', () => {
        const currentPosition = group.indices.indexOf(activeIndexRef.current);
        const nextPosition = currentPosition >= 0
          ? (currentPosition + 1) % group.indices.length
          : 0;
        selectRef.current?.(group.indices[nextPosition], { manual: true, fly: true });
      });

      const marker = new Marker({ element, anchor: 'center' })
        .setLngLat([group.location.lon, group.location.lat])
        .addTo(map);

      markersRef.current.push({ marker, element, indices: group.indices });
    });

    markersRef.current.forEach(({ element, indices }) => {
      element.classList.toggle('is-active', indices.includes(activeIndexRef.current));
    });
  }, [locations, mapInstance]);

  useEffect(() => {
    if (!mapInstance) return undefined;

    rebuildMarkers();
    mapInstance.on('zoomend', rebuildMarkers);
    mapInstance.on('rotateend', rebuildMarkers);
    mapInstance.on('pitchend', rebuildMarkers);

    return () => {
      mapInstance.off('zoomend', rebuildMarkers);
      mapInstance.off('rotateend', rebuildMarkers);
      mapInstance.off('pitchend', rebuildMarkers);
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current = [];
    };
  }, [mapInstance, rebuildMarkers]);

  useEffect(() => {
    markersRef.current.forEach(({ element, indices }) => {
      element.classList.toggle('is-active', indices.includes(activeIndex));
    });
  }, [activeIndex]);

  useEffect(() => {
    const map = mapInstance;
    if (!map || navigationRequest === 0) return;

    const target = locations[activeIndex];
    if (!target) return;

    const previous = locations[previousIndexRef.current];
    previousIndexRef.current = activeIndex;

    const flight = getCameraFlight(map, previous, target, reducedMotion);
    if (flight.method === 'easeTo') map.easeTo(flight.options);
    else map.flyTo(flight.options);
  }, [mapInstance, navigationRequest, activeIndex, locations, reducedMotion]);

  const retryTiles = useCallback(() => {
    setMapError('');
    const map = mapRef.current;
    if (map) map.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  return (
    <div className="map-frame">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive map of the Ramayana journey" />
      {mapInstance && (
        <ThreeRouteLayer
          map={mapInstance}
          locations={locations}
          activeIndex={activeIndex}
          progress={progress}
          progressRef={progressRef}
          isPlaying={isPlaying}
          reducedMotion={reducedMotion}
        />
      )}
      {mapError && (
        <div className="map-error" role="status">
          <span>{mapError}</span>
          <button type="button" onClick={retryTiles}>Retry map</button>
        </div>
      )}
    </div>
  );
}
