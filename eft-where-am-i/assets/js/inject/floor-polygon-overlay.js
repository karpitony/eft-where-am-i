(function () {
    'use strict';

    // ============================================================
    // CLEANUP: Remove existing handlers and overlay before re-init
    // ============================================================
    if (window.__floorOverlayMouseDownHandler) {
        document.removeEventListener(
            'mousedown',
            window.__floorOverlayMouseDownHandler,
            true,
        );
        window.__floorOverlayMouseDownHandler = null;
    }
    if (window.__floorOverlayMouseUpHandler) {
        document.removeEventListener(
            'mouseup',
            window.__floorOverlayMouseUpHandler,
            true,
        );
        window.__floorOverlayMouseUpHandler = null;
    }

    const existing = document.getElementById('floor-polygon-overlay');
    if (existing) existing.remove();

    // Find map container
    const mapContainer =
        document.querySelector('#map') ||
        document.querySelector('.map-container') ||
        document.querySelector('#map-layer');
    if (!mapContainer) {
        console.error('[PolygonOverlay] Map container not found');
        return;
    }

    // Create SVG overlay - large fixed size to cover map coordinate space
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'floor-polygon-overlay';
    svg.setAttribute('width', '10000');
    svg.setAttribute('height', '10000');
    svg.style.cssText =
        'position:absolute;top:0;left:0;z-index:9990;pointer-events:none;overflow:visible;';

    mapContainer.appendChild(svg);

    // Store reference for editor
    window.__floorOverlaySvg = svg;
    window.__floorMapContainer = mapContainer;

    // ============================================================
    // Get marker's CSS left/top (pixel coordinates in map space)
    // ============================================================
    window.__getMarkerPosition = function () {
        var markers = document.querySelectorAll('.marker');
        if (markers.length === 0) return null;
        var marker = markers[markers.length - 1];
        var style = window.getComputedStyle(marker);
        return {
            x: parseFloat(style.left) || 0,
            y: parseFloat(style.top) || 0,
        };
    };

    // Convert screen coordinates to map CSS coordinates (same as marker left/top)
    window.__screenToMapCoords = function (screenX, screenY) {
        var markers = document.querySelectorAll('.marker');
        if (markers.length === 0) return null;
        var marker = markers[markers.length - 1];
        var mapContainer = window.__floorMapContainer;

        // Get map container's transform scale
        var scaleX = 1,
            scaleY = 1;
        if (mapContainer) {
            var mapTransform = window.getComputedStyle(mapContainer).transform;
            if (mapTransform && mapTransform !== 'none') {
                var matrix = new DOMMatrix(mapTransform);
                scaleX = matrix.a;
                scaleY = matrix.d;
            }
        }

        // Get marker's screen position (center)
        var markerRect = marker.getBoundingClientRect();
        var markerScreenX = markerRect.left + markerRect.width / 2;
        var markerScreenY = markerRect.top + markerRect.height / 2;

        // Get marker's CSS position
        var style = window.getComputedStyle(marker);
        var markerCssX = parseFloat(style.left) || 0;
        var markerCssY = parseFloat(style.top) || 0;

        // Convert screen to CSS coordinates with scale correction
        // clickCss = markerCss + (clickScreen - markerScreen) / scale
        return {
            x: markerCssX + (screenX - markerScreenX) / scaleX,
            y: markerCssY + (screenY - markerScreenY) / scaleY,
        };
    };

    // ============================================================
    // Render existing zones (BLUE color) - direct pixel coordinates
    // ============================================================
    window.__renderFloorZones = function (zones) {
        // Clear existing polygons (but keep edit vertices)
        svg.querySelectorAll(
            '.floor-zone-polygon, .floor-zone-label, .floor-zone-hole',
        ).forEach((el) => el.remove());

        if (!zones || !Array.isArray(zones)) return;

        zones.forEach(function (zone, zi) {
            if (!zone.polygon || zone.polygon.length < 3) return;

            // Build path: outer polygon (direct pixel coordinates)
            let pathD = 'M';
            zone.polygon.forEach(function (pt, i) {
                pathD += (i === 0 ? '' : ' L') + ' ' + pt.x + ' ' + pt.y;
            });
            pathD += ' Z';

            // Add holes (reverse winding)
            if (zone.holes && zone.holes.length > 0) {
                zone.holes.forEach(function (hole) {
                    if (!hole || hole.length < 3) return;
                    pathD += ' M';
                    for (let h = hole.length - 1; h >= 0; h--) {
                        pathD +=
                            (h === hole.length - 1 ? '' : ' L') +
                            ' ' +
                            hole[h].x +
                            ' ' +
                            hole[h].y;
                    }
                    pathD += ' Z';
                });
            }

            const path = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'path',
            );
            path.setAttribute('d', pathD);
            path.setAttribute('fill', 'rgba(0,100,255,0.15)');
            path.setAttribute('stroke', '#3498db');
            path.setAttribute('stroke-width', '2');
            path.setAttribute('fill-rule', 'evenodd');
            path.setAttribute('data-zone-index', zi);
            path.classList.add('floor-zone-polygon');
            svg.appendChild(path);

            // Label at polygon center
            if (zone.polygon.length > 0) {
                const center = zone.polygon.reduce(
                    function (acc, pt) {
                        return {
                            x: acc.x + pt.x / zone.polygon.length,
                            y: acc.y + pt.y / zone.polygon.length,
                        };
                    },
                    { x: 0, y: 0 },
                );

                const text = document.createElementNS(
                    'http://www.w3.org/2000/svg',
                    'text',
                );
                text.setAttribute('x', center.x);
                text.setAttribute('y', center.y);
                text.setAttribute('fill', '#3498db');
                text.setAttribute('font-size', '14');
                text.setAttribute('font-weight', 'bold');
                text.setAttribute('text-anchor', 'middle');
                text.classList.add('floor-zone-label');
                text.textContent =
                    zone.name || zone.floor_label || 'Zone ' + zi;
                svg.appendChild(text);
            }

            // Render holes with different styling (dashed cyan)
            if (zone.holes) {
                zone.holes.forEach(function (hole, hi) {
                    if (!hole || hole.length < 3) return;
                    let holePath = 'M';
                    hole.forEach(function (pt, i) {
                        holePath +=
                            (i === 0 ? '' : ' L') + ' ' + pt.x + ' ' + pt.y;
                    });
                    holePath += ' Z';

                    const holeSvg = document.createElementNS(
                        'http://www.w3.org/2000/svg',
                        'path',
                    );
                    holeSvg.setAttribute('d', holePath);
                    holeSvg.setAttribute('fill', 'none');
                    holeSvg.setAttribute('stroke', '#00bcd4');
                    holeSvg.setAttribute('stroke-width', '2');
                    holeSvg.setAttribute('stroke-dasharray', '5,5');
                    holeSvg.classList.add('floor-zone-hole');
                    svg.appendChild(holeSvg);
                });
            }
        });
    };

    // ============================================================
    // Redraw edit vertices - direct pixel coordinates
    // Scale-aware: vertices grow larger when zoomed in
    // ============================================================
    window.__redrawEditVertices = function () {
        // Remove existing edit markers
        svg.querySelectorAll('.floor-edit-vertex').forEach((el) => el.remove());

        const verts = window.__floorCurrentVertices || [];
        if (verts.length === 0) return;

        // Get current scale for counter-scaling (keep constant screen size)
        var scale = 1;
        if (mapContainer) {
            var mapTransform = window.getComputedStyle(mapContainer).transform;
            if (mapTransform && mapTransform !== 'none') {
                var matrix = new DOMMatrix(mapTransform);
                scale = Math.max(matrix.a, 0.1); // Use scaleX, minimum 0.1
            }
        }

        // Counter-scale: divide by scale to maintain constant screen size
        const baseRadius = 6;
        const baseStroke = 2;
        const radius = baseRadius / scale;
        const strokeWidth = baseStroke / scale;

        // Draw vertices and lines (direct pixel coordinates)
        verts.forEach(function (v, i) {
            // Draw circle
            const circle = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'circle',
            );
            circle.setAttribute('cx', v.x);
            circle.setAttribute('cy', v.y);
            circle.setAttribute('r', radius);
            circle.setAttribute(
                'fill',
                window.__floorDrawMode === 'hole' ? '#00bcd4' : '#e74c3c',
            );
            circle.setAttribute('stroke', '#fff');
            circle.setAttribute('stroke-width', strokeWidth);
            circle.classList.add('floor-edit-vertex');
            svg.appendChild(circle);

            // Draw line to previous vertex
            if (i > 0) {
                const prev = verts[i - 1];
                const line = document.createElementNS(
                    'http://www.w3.org/2000/svg',
                    'line',
                );
                line.setAttribute('x1', prev.x);
                line.setAttribute('y1', prev.y);
                line.setAttribute('x2', v.x);
                line.setAttribute('y2', v.y);
                line.setAttribute(
                    'stroke',
                    window.__floorDrawMode === 'hole' ? '#00bcd4' : '#e74c3c',
                );
                line.setAttribute('stroke-width', strokeWidth);
                line.classList.add('floor-edit-vertex');
                svg.appendChild(line);
            }
        });

        // If 3+ vertices, draw preview polygon (closing line)
        if (verts.length >= 3) {
            const first = verts[0];
            const last = verts[verts.length - 1];
            const closingLine = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'line',
            );
            closingLine.setAttribute('x1', last.x);
            closingLine.setAttribute('y1', last.y);
            closingLine.setAttribute('x2', first.x);
            closingLine.setAttribute('y2', first.y);
            closingLine.setAttribute(
                'stroke',
                window.__floorDrawMode === 'hole' ? '#00bcd4' : '#e74c3c',
            );
            closingLine.setAttribute('stroke-width', strokeWidth);
            closingLine.setAttribute(
                'stroke-dasharray',
                4 / scale + ',' + 4 / scale,
            );
            closingLine.classList.add('floor-edit-vertex');
            svg.appendChild(closingLine);
        }
    };

    // ============================================================
    // Click handler for adding vertices
    // ============================================================
    window.__floorEditClickEnabled = false;
    window.__floorCurrentVertices = window.__floorCurrentVertices || [];

    let __mouseDownPos = null;
    const DRAG_THRESHOLD = 5;

    const mouseDownHandler = function (e) {
        if (!window.__floorEditClickEnabled) return;

        // Ignore clicks on editor panel
        const editorPanel = document.getElementById('floor-editor-panel');
        if (editorPanel && editorPanel.contains(e.target)) return;

        // Only track if inside mapContainer
        const containerRect = mapContainer.getBoundingClientRect();
        if (
            e.clientX < containerRect.left ||
            e.clientX > containerRect.right ||
            e.clientY < containerRect.top ||
            e.clientY > containerRect.bottom
        )
            return;

        __mouseDownPos = { x: e.clientX, y: e.clientY };
    };

    const mouseUpHandler = function (e) {
        if (!window.__floorEditClickEnabled || !__mouseDownPos) return;

        const editorPanel = document.getElementById('floor-editor-panel');
        if (editorPanel && editorPanel.contains(e.target)) {
            __mouseDownPos = null;
            return;
        }

        // Check drag distance
        const dx = e.clientX - __mouseDownPos.x;
        const dy = e.clientY - __mouseDownPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        __mouseDownPos = null;

        if (distance > DRAG_THRESHOLD) return;

        // Convert click screen position to map CSS coordinates
        const mapCoords = window.__screenToMapCoords(e.clientX, e.clientY);
        if (!mapCoords) {
            console.warn(
                '[FloorEdit] No marker found for coordinate conversion',
            );
            return;
        }

        // Add vertex at clicked position (in map CSS coordinate space)
        const newVertex = {
            x: Math.round(mapCoords.x),
            y: Math.round(mapCoords.y),
        };
        window.__floorCurrentVertices.push(newVertex);
        console.log(
            '[FloorEdit] Vertex added at click position:',
            newVertex,
            'Total:',
            window.__floorCurrentVertices.length,
        );

        // Redraw all vertices
        window.__redrawEditVertices();

        // Notify C#
        if (window.chrome && window.chrome.webview) {
            window.chrome.webview.postMessage(
                JSON.stringify({
                    action: 'polygon-vertex-added',
                    x: newVertex.x,
                    y: newVertex.y,
                    vertexCount: window.__floorCurrentVertices.length,
                }),
            );
        }

        // Update UI
        if (window.__floorEditorRender) window.__floorEditorRender();
    };

    // Register handlers (only once per init)
    document.addEventListener('mousedown', mouseDownHandler, true);
    document.addEventListener('mouseup', mouseUpHandler, true);
    window.__floorOverlayMouseDownHandler = mouseDownHandler;
    window.__floorOverlayMouseUpHandler = mouseUpHandler;

    window.__enableFloorEditClick = function (enable) {
        window.__floorEditClickEnabled = enable;
    };

    window.__clearEditVertices = function () {
        svg.querySelectorAll('.floor-edit-vertex').forEach((d) => d.remove());
        window.__floorCurrentVertices = [];
    };

    window.__undoLastVertex = function () {
        if (window.__floorCurrentVertices.length === 0) return;
        window.__floorCurrentVertices.pop();
        window.__redrawEditVertices();
    };

    window.__floorDrawMode = window.__floorDrawMode || 'zone';

    // ============================================================
    // Point-in-polygon check (for floor detection)
    // ============================================================
    window.__isPointInPolygon = function (px, py, polygon) {
        if (!polygon || polygon.length < 3) return false;
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].x,
                yi = polygon[i].y;
            const xj = polygon[j].x,
                yj = polygon[j].y;
            if (
                yi > py !== yj > py &&
                px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
            ) {
                inside = !inside;
            }
        }
        return inside;
    };

    // Check which zone the marker is in (returns zone or null)
    window.__getMarkerZone = function (zones, gameY) {
        const markerPos = window.__getMarkerPosition();
        if (!markerPos || !zones) return null;

        for (let i = 0; i < zones.length; i++) {
            const zone = zones[i];
            if (
                !window.__isPointInPolygon(
                    markerPos.x,
                    markerPos.y,
                    zone.polygon,
                )
            )
                continue;

            // Check holes
            let inHole = false;
            if (zone.holes) {
                for (const hole of zone.holes) {
                    if (
                        window.__isPointInPolygon(
                            markerPos.x,
                            markerPos.y,
                            hole,
                        )
                    ) {
                        inHole = true;
                        break;
                    }
                }
            }
            if (inHole) continue;

            // Check Z range (gameY is height in Tarkov)
            if (gameY < zone.z_min || gameY >= zone.z_max) continue;

            return zone;
        }
        return null;
    };

    // ============================================================
    // Watch for zoom changes and redraw vertices
    // ============================================================
    var lastScale = 1;
    var zoomObserver = new MutationObserver(function (mutations) {
        if (!mapContainer) return;
        var mapTransform = window.getComputedStyle(mapContainer).transform;
        var currentScale = 1;
        if (mapTransform && mapTransform !== 'none') {
            var matrix = new DOMMatrix(mapTransform);
            currentScale = matrix.a;
        }
        if (Math.abs(currentScale - lastScale) > 0.01) {
            lastScale = currentScale;
            // Redraw vertices with new scale
            if (
                window.__floorCurrentVertices &&
                window.__floorCurrentVertices.length > 0
            ) {
                window.__redrawEditVertices();
            }
        }
    });
    zoomObserver.observe(mapContainer, {
        attributes: true,
        attributeFilter: ['style'],
    });
})();
