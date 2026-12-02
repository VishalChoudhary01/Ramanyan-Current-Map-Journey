import { getMapLabel, isRenderableMapPoint } from './mapLocation.js';

const COLLISION_GAP = 9;
const MARKER_CLEARANCE = 12;
const LABEL_ZOOM_THRESHOLD = 6.25;
const PLACEMENTS = ['right', 'left', 'top', 'bottom'];

function intersects(a, b, gap = COLLISION_GAP) {
  return !(
    a.right + gap <= b.left
    || a.left >= b.right + gap
    || a.bottom + gap <= b.top
    || a.top >= b.bottom + gap
  );
}

function getCandidateRect(point, width, height, placement) {
  const gap = 13;
  if (placement === 'left') {
    return { left: point.x - gap - width, top: point.y - height / 2, right: point.x - gap, bottom: point.y + height / 2 };
  }
  if (placement === 'top') {
    return { left: point.x - width / 2, top: point.y - gap - height, right: point.x + width / 2, bottom: point.y - gap };
  }
  if (placement === 'bottom') {
    return { left: point.x - width / 2, top: point.y + gap, right: point.x + width / 2, bottom: point.y + gap + height };
  }
  return { left: point.x + gap, top: point.y - height / 2, right: point.x + gap + width, bottom: point.y + height / 2 };
}

function isInsideViewport(rect, width, height) {
  return rect.left >= 6 && rect.top >= 6 && rect.right <= width - 6 && rect.bottom <= height - 6;
}

function getBlockedRectangles(mapHost) {
  const selectors = [
    '.location-panel',
    '.map-intro-card',
    '.map-tools',
    '.journey-dock',
    '.map-legend',
    '.maplibregl-ctrl',
  ];
  const hostRect = mapHost.getBoundingClientRect();
  const root = mapHost.closest('.atlas-main') || document;
  return Array.from(root.querySelectorAll(selectors.join(',')))
    .filter((element) => element.offsetParent !== null)
    .map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left - hostRect.left,
        top: rect.top - hostRect.top,
        right: rect.right - hostRect.left,
        bottom: rect.bottom - hostRect.top,
      };
    });
}

function getLabelDimensions(label) {
  const rect = label.getBoundingClientRect();
  return {
    width: Math.max(1, rect.width || label.offsetWidth || 170),
    height: Math.max(1, rect.height || label.offsetHeight || 42),
  };
}

export function createLocationMarkerGroups(locations) {
  const groupsByCoordinate = new Map();

  locations.forEach((location, index) => {
    if (!isRenderableMapPoint(location)) return;
    const key = String(location.lon) + ',' + String(location.lat);
    const existing = groupsByCoordinate.get(key);
    if (existing) {
      existing.indices.push(index);
      return;
    }
    groupsByCoordinate.set(key, { key, location, indices: [index] });
  });

  return Array.from(groupsByCoordinate.values());
}

/**
 * Keeps every geographical marker visible while controlling story labels:
 * the active location is always named, visited locations are subdued, and
 * upcoming locations remain unlabeled until they become active.
 */
export function updateLocationMarkerLabels(map, markerGroups, locations, activeIndex) {
  if (!map || !markerGroups.length) return;

  const host = map.getContainer();
  const hostRect = host.getBoundingClientRect();
  const viewportWidth = hostRect.width;
  const viewportHeight = hostRect.height;
  const showRegionalLabels = map.getZoom() >= LABEL_ZOOM_THRESHOLD;
  const blockers = getBlockedRectangles(host);

  const candidates = markerGroups.map((group) => {
    const active = group.indices.includes(activeIndex);
    const previousIndices = group.indices.filter((index) => index < activeIndex);
    const isPrevious = !active && previousIndices.length > 0;
    const isUpcoming = !active && !isPrevious;
    const displayIndex = active
      ? activeIndex
      : isPrevious
        ? previousIndices[previousIndices.length - 1]
        : group.indices[0];
    const location = locations[displayIndex];
    const labelContent = getMapLabel(location);
    if (!labelContent) {
      group.element.classList.remove('has-label');
      return null;
    }
    const point = map.project([group.location.lon, group.location.lat]);
    const pointVisible = point.x >= -24 && point.y >= -24
      && point.x <= viewportWidth + 24 && point.y <= viewportHeight + 24;
    // Future locations keep their map dots, but receive no story labels.
    // Previously visited locations can be named at regional zoom; active is
    // always named, even when zoomed out.
    const shouldConsider = pointVisible && (active || (isPrevious && showRegionalLabels));

    // map.project() uses the map container's top-left as its origin. These
    // buttons are direct children of that same container, alongside the route
    // canvas, so both layers stay locked to the exact same geographic point.
    group.element.style.left = point.x + 'px';
    group.element.style.top = point.y + 'px';
    group.element.style.zIndex = active ? '30' : '4';
    group.element.classList.toggle('is-active', active);
    group.element.classList.toggle('is-previous', isPrevious);
    group.element.classList.toggle('is-upcoming', isUpcoming);
    group.element.classList.toggle('has-multiple-moments', group.indices.length > 1);
    group.element.toggleAttribute('aria-current', active);
    const displayName = group.indices.length > 1 && !active
      ? group.indices.length + ' story moments'
      : labelContent.name;
    group.activeLabel.textContent = active ? (location.markerActiveLabel || 'CURRENT LOCATION') : '';
    group.activeLabel.hidden = !active;
    group.labelName.textContent = displayName;
    group.labelPlace.textContent = labelContent.place;
    group.element.setAttribute('aria-label', group.indices.length > 1
      ? group.indices.length + ' story moments at ' + labelContent.name + ' (' + labelContent.place + '). Select to explore.'
      : labelContent.name + ' (' + labelContent.place + ')');
    group.element.title = labelContent.name + ' (' + labelContent.place + ')';
    group.element.classList.remove('has-label');
    group.label.style.setProperty('--label-shift-x', '0px');
    group.label.style.setProperty('--label-shift-y', '0px');
    group.label.dataset.placement = 'right';

    return {
      group,
      point,
      active,
      isPrevious,
      isUpcoming,
      shouldConsider,
      priority: active ? 10000 : (isPrevious ? 100 : (location.labelPriority === 'high' ? 50 : 0)),
      sortLength: labelContent.name.length + labelContent.place.length,
    };
  }).filter(Boolean);

  candidates.sort((a, b) => (
    b.priority - a.priority
    || a.sortLength - b.sortLength
    || a.point.y - b.point.y
  ));

  const acceptedLabels = [];
  const markerObstacles = candidates
    .filter((item) => item.shouldConsider)
    .map((item) => ({
      left: item.point.x - MARKER_CLEARANCE,
      top: item.point.y - MARKER_CLEARANCE,
      right: item.point.x + MARKER_CLEARANCE,
      bottom: item.point.y + MARKER_CLEARANCE,
      group: item.group,
    }));

  candidates.forEach(({ group, point, active, shouldConsider }) => {
    if (!shouldConsider) return;

    const dimensions = getLabelDimensions(group.label);
    const scored = PLACEMENTS.map((placement) => {
      const rect = getCandidateRect(point, dimensions.width, dimensions.height, placement);
      const outside = isInsideViewport(rect, viewportWidth, viewportHeight) ? 0 : 1;
      const blocked = blockers.reduce((count, blocker) => count + (intersects(rect, blocker, 5) ? 1 : 0), 0);
      const collision = acceptedLabels.reduce((count, accepted) => count + (intersects(rect, accepted, 5) ? 1 : 0), 0);
      const coveredMarker = markerObstacles.reduce((count, obstacle) => (
        obstacle.group === group ? count : count + (intersects(rect, obstacle, 2) ? 1 : 0)
      ), 0);
      const preferred = active && placement === 'left' ? -0.2 : 0;
      return {
        placement,
        rect,
        score: outside * 1000 + blocked * 100 + collision * 100 + coveredMarker * 10 + preferred,
      };
    }).sort((a, b) => a.score - b.score);

    const best = scored[0];
    const collisionFree = best && best.score < 10;
    if (!active && !collisionFree) return;

    // The active name is mandatory. If the map is very constrained, use the
    // least obstructed visible side rather than hiding the selected location.
    const chosen = collisionFree
      ? best
      : scored.find((candidate) => isInsideViewport(candidate.rect, viewportWidth, viewportHeight)) || best;
    if (!chosen) return;

    // The active marker must stay readable even on narrow screens. When every
    // side is partially outside the map viewport, shift the fixed-size label
    // inward instead of allowing the map container to clip its text.
    const maxLeft = Math.max(6, viewportWidth - chosen.rect.right + chosen.rect.left - 6);
    const maxTop = Math.max(6, viewportHeight - chosen.rect.bottom + chosen.rect.top - 6);
    const clampedLeft = Math.min(Math.max(chosen.rect.left, 6), maxLeft);
    const clampedTop = Math.min(Math.max(chosen.rect.top, 6), maxTop);
    group.label.style.setProperty('--label-shift-x', (clampedLeft - chosen.rect.left) + 'px');
    group.label.style.setProperty('--label-shift-y', (clampedTop - chosen.rect.top) + 'px');
    group.label.dataset.placement = chosen.placement;
    group.element.classList.add('has-label');
    acceptedLabels.push({
      ...chosen.rect,
      left: clampedLeft,
      top: clampedTop,
      right: clampedLeft + (chosen.rect.right - chosen.rect.left),
      bottom: clampedTop + (chosen.rect.bottom - chosen.rect.top),
    });
  });
}
