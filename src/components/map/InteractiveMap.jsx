import { useCallback, useEffect, useRef, useState } from 'react';
import { AttributionControl, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { createMapStyle, initialCamera } from '../../lib/mapStyle.js';
import { ThreeRouteLayer } from './ThreeRouteLayer.jsx';

export function InteractiveMap({ locations, activeIndex, theme, onSelect, onMapReady, navigationRequest, reducedMotion }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const markerElementsRef = useRef([]);
  const [mapInstance, setMapInstance] = useState(null);
  const [mapError, setMapError] = useState('');
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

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
      const message = event?.error?.message || '';
      if (message) setMapError('Map tiles are temporarily unavailable. Route markers and journey controls remain available.');
    });
    map.once('load', () => {
      setMapInstance(map);
      setMapError('');
      onMapReady?.(map);
      window.setTimeout(() => map.resize(), 80);
    });
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapInstance(null);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  useEffect(() => {
    const map = mapInstance;
    if (!map) return undefined;
    markersRef.current = locations.map((location, index) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'atlas-marker';
      el.setAttribute('aria-label', `Explore ${location.name}`);
      el.title = `${location.name} · ${location.stageName}`;
      el.innerHTML = '<span class="atlas-marker__core"></span><span class="atlas-marker__halo"></span>';
      el.addEventListener('click', () => selectRef.current?.(index, { manual: true, fly: true }));
      markerElementsRef.current[index] = el;
      return new Marker({ element: el, anchor: 'center' })
        .setLngLat([location.lon, location.lat])
        .addTo(map);
    });
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      markerElementsRef.current = [];
    };
  }, [mapInstance, locations]);

  useEffect(() => {
    markerElementsRef.current.forEach((element, index) => {
      element?.classList.toggle('is-active', index === activeIndex);
    });
  }, [activeIndex, mapInstance]);

  useEffect(() => {
    const map = mapInstance;
    if (!map || navigationRequest === 0) return;
    const location = locations[activeIndex];
    if (!location) return;
    if (reducedMotion) {
      map.jumpTo({ center: [location.lon, location.lat], zoom: 7.2, pitch: 38, bearing: -8, offset: [-130, 0] });
    } else {
      map.flyTo({
        center: [location.lon, location.lat],
        zoom: activeIndex === 0 || activeIndex === 29 ? 7.4 : 7.15,
        pitch: 48,
        bearing: (activeIndex % 2 === 0 ? -8 : 6),
        offset: [-140, 0],
        duration: 2050,
        curve: 1.32,
        speed: 0.76,
        essential: true,
      });
    }
  }, [mapInstance, navigationRequest, activeIndex, locations, reducedMotion]);

  const retryTiles = useCallback(() => {
    setMapError('');
    const map = mapRef.current;
    if (map) map.setStyle(createMapStyle(theme), { diff: false });
  }, [theme]);

  return (
    <div className="map-frame">
      <div ref={containerRef} className="map-canvas" aria-label="Interactive map of the Ramayana journey" />
      {mapInstance && <ThreeRouteLayer map={mapInstance} locations={locations} activeIndex={activeIndex} reducedMotion={reducedMotion} />}
      {mapError && (
        <div className="map-error" role="status">
          <span>{mapError}</span>
          <button type="button" onClick={retryTiles}>Retry map</button>
        </div>
      )}
    </div>
  );
}