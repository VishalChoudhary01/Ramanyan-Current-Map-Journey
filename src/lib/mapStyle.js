const esriAttribution = 'Tiles &copy; Esri — Sources: Esri, DeLorme, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCAN, Esri Japan, METI, Esri China (Hong Kong), MapmyIndia, TomTom, and the GIS User Community';

const styles = {
  light: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
  dark: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
};

export function createMapStyle(theme) {
  const customStyle = import.meta.env.VITE_MAP_STYLE_URL?.trim();
  if (customStyle) return customStyle;
  return {
    version: 8,
    sources: {
      atlas: {
        type: 'raster',
        tiles: [styles[theme] || styles.light],
        tileSize: 256,
        attribution: esriAttribution,
        maxzoom: 19,
      },
    },
    layers: [{ id: 'atlas-raster', type: 'raster', source: 'atlas', paint: { 'raster-opacity': 1 } }],
  };
}

export const initialCamera = { center: [79.5, 19.3], zoom: 4.45, pitch: 32, bearing: -7 };
