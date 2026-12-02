import { isRenderableMapPoint } from '../../lib/mapLocation.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';
import { createMapStyle, initialCamera } from '../../lib/mapStyle.js';
import { haversineDistanceKm } from '../../lib/routeGeometry.js';
import { createLocationMarkerGroups, updateLocationMarkerLabels } from '../../lib/locationLabelLayout.js';
import { MapRouteLayer } from './MapRouteLayer.jsx';
import { ThreeRouteLayer } from './ThreeRouteLayer.jsx';

function getMapFocusOffset(map) {
  const container = map.getContainer();
  const bounds = container.getBoundingClientRect();
  const width = bounds.width;
  const height = bounds.height;
  const root = container.closest('.atlas-main') || container.parentElement;

  let left = 20;
  let top = 20;
  let right = width - 20;
  let bottom = height - 20;

  const panel = root?.querySelector('.location-panel');
  if (panel && panel.getClientRects().length) {
    const rect = panel.getBoundingClientRect();
    const panelLeft = rect.left - bounds.left;
    const panelTop = rect.top - bounds.top;
    const panelWidth = rect.width;
    const panelHeight = rect.height;
    const isRightDocked = panelWidth < width * 0.78
      && rect.right >= bounds.right - 12
      && panelLeft > width * 0.35;

    if (isRightDocked) {
      right = Math.min(right, panelLeft - 22);
    } else if (panelHeight > 0 && panelTop > height * 0.28) {
      bottom = Math.min(bottom, panelTop - 18);
    }
  }

  const timeline = root?.querySelector('.journey-dock');
  if (timeline && timeline.getClientRects().length) {
    const rect = timeline.getBoundingClientRect();
    if (rect.bottom >= bounds.bottom - 8 && rect.top > bounds.top + height * 0.45) {
      bottom = Math.min(bottom, rect.top - bounds.top - 18);
    }
  }

  if (right - left < 150) {
    left = 20;
    right = width - 20;
  }
  if (bottom - top < 130) {
    top = 20;
    bottom = height - 20;
  }

  const focusX = (left + right) / 2;
  const focusY = (top + bottom) / 2;
  return [
    Math.round(Math.max(-width * 0.42, Math.min(width * 0.42, focusX - width / 2))),
    Math.round(Math.max(-height * 0.42, Math.min(height * 0.42, focusY - height / 2))),
  ];
}

function getCameraFlight(map, previous, target, reducedMotion) {
  const distance = previous ? haversineDistanceKm(previous, target) : 1500;
  if (distance < 1.2) {
    return {
      method: 'easeTo',
      options: {
        center: [target.lon, target.lat],
        zoom: Math.max(map.getZoom(), 6.8),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
        offset: getMapFocusOffset(map),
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
      offset: getMapFocusOffset(map),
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
  showRoutes = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const selectRef = useRef(onSelect);
  const activeIndexRef = useRef(activeIndex);
  const previousIndexRef = useRef(0);
  const layoutFrameRef = useRef(0);
  const appliedThemeRef = useRef(theme);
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
    appliedThemeRef.current = theme;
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
      window.cancelAnimationFrame(layoutFrameRef.current);
      markersRef.current.forEach(({ element }) => element.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedThemeRef.current === theme) return;

    // Route GeoJSON layers are restored by MapRouteLayer after style.load.
    // The Three.js canvas is reserved for the animated journey particle/trail.
    appliedThemeRef.current = theme;
    setMapError('');
    map.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  const scheduleLabelLayout = useCallback(() => {
    if (layoutFrameRef.current) return;
    layoutFrameRef.current = window.requestAnimationFrame(() => {
      layoutFrameRef.current = 0;
      if (!mapInstance) return;
      updateLocationMarkerLabels(mapInstance, markersRef.current, locations, activeIndexRef.current);
    });
  }, [locations, mapInstance]);

  const rebuildMarkers = useCallback(() => {
    if (!mapInstance) return;

    markersRef.current.forEach(({ element }) => element.remove());
    markersRef.current = [];

    createLocationMarkerGroups(locations).forEach((group) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'atlas-marker' + (group.indices.length > 1 ? ' atlas-marker--cluster' : '');
      element.innerHTML = '<span class="atlas-marker__core"></span><span class="atlas-marker__halo"></span>'
        + (group.indices.length > 1 ? '<span class="atlas-marker__count">' + group.indices.length + '</span>' : '');

      const label = document.createElement('span');
      label.className = 'atlas-marker__label';
      label.setAttribute('aria-hidden', 'true');
      const activeLabel = document.createElement('span');
      activeLabel.className = 'atlas-marker__active-label';
      activeLabel.hidden = true;
      const labelName = document.createElement('strong');
      const labelPlace = document.createElement('small');
      label.append(activeLabel, labelName, labelPlace);
      element.appendChild(label);

      const markerGroup = { ...group, element, label, activeLabel, labelName, labelPlace };

      element.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
      });
      element.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        const currentPosition = group.indices.indexOf(activeIndexRef.current);
        const nextPosition = currentPosition >= 0 ? (currentPosition + 1) % group.indices.length : 0;
        selectRef.current?.(group.indices[nextPosition], { manual: true, fly: true });
      });

      // Keep HTML points in the same map-container pixel space as the
      // Three.js route overlay. Their position is refreshed from map.project()
      // during every map movement, so the point cannot drift from its route.
      mapInstance.getContainer().appendChild(element);
      markersRef.current.push(markerGroup);
    });

    scheduleLabelLayout();
  }, [locations, mapInstance, scheduleLabelLayout]);

  useEffect(() => {
    if (!mapInstance) return undefined;

    rebuildMarkers();
    mapInstance.on('move', scheduleLabelLayout);
    mapInstance.on('resize', scheduleLabelLayout);
    mapInstance.on('moveend', scheduleLabelLayout);

    const observer = new ResizeObserver(scheduleLabelLayout);
    observer.observe(mapInstance.getContainer());

    return () => {
      mapInstance.off('move', scheduleLabelLayout);
      mapInstance.off('resize', scheduleLabelLayout);
      mapInstance.off('moveend', scheduleLabelLayout);
      observer.disconnect();
      window.cancelAnimationFrame(layoutFrameRef.current);
      layoutFrameRef.current = 0;
      markersRef.current.forEach(({ element }) => element.remove());
      markersRef.current = [];
    };
  }, [mapInstance, rebuildMarkers, scheduleLabelLayout]);

  useEffect(() => {
    scheduleLabelLayout();
  }, [activeIndex, scheduleLabelLayout]);

  useEffect(() => {
    const map = mapInstance;
    if (!map || navigationRequest === 0) return;

    const target = locations[activeIndex];
    map.stop();
    if (!isRenderableMapPoint(target)) return;

    const previous = locations[previousIndexRef.current];
    previousIndexRef.current = activeIndex;
    const flight = getCameraFlight(map, previous, target, reducedMotion);
    if (flight.method === 'easeTo') map.easeTo(flight.options);
    else map.flyTo(flight.options);
  }, [mapInstance, navigationRequest, activeIndex, locations, reducedMotion]);

  const retryTiles = useCallback(() => {
    setMapError('');
    if (mapRef.current) mapRef.current.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  return (
    <div className="map-frame">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive map of the Ramayana journey" />
      {mapInstance && showRoutes && <MapRouteLayer map={mapInstance} locations={locations} activeIndex={activeIndex} />}
      {mapInstance && showRoutes && <ThreeRouteLayer
        map={mapInstance}
        locations={locations}
        activeIndex={activeIndex}
        progress={progress}
        progressRef={progressRef}
        isPlaying={isPlaying}
        reducedMotion={reducedMotion}
      />}
      {mapError && <div className="map-error" role="status">
        <span>{mapError}</span>
        <button type="button" onClick={retryTiles}>Retry map</button>
      </div>}
    </div>
  );
}
