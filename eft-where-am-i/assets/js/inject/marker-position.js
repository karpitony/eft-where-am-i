(function () {
    var markers = document.querySelectorAll('.marker');
    if (markers.length === 0) return JSON.stringify({ found: false });
    var marker = markers[markers.length - 1];
    var mapContainer = document.querySelector('#map');
    if (!mapContainer) return JSON.stringify({ found: false });

    // Use getBoundingClientRect for accurate position (includes all transforms)
    var markerRect = marker.getBoundingClientRect();
    var mapRect = mapContainer.getBoundingClientRect();

    // Calculate marker center position relative to map container
    var left = markerRect.left + markerRect.width / 2 - mapRect.left;
    var top = markerRect.top + markerRect.height / 2 - mapRect.top;

    return JSON.stringify({
        found: true,
        left: left,
        top: top,
        count: markers.length,
    });
})();
