(function () {
    'use strict';

    // Remove existing editor if present
    const existing = document.getElementById('floor-editor-panel');
    if (existing) existing.remove();

    // State
    window.__floorEditorZones = window.__floorEditorZones || [];
    window.__floorEditorFloors = window.__floorEditorFloors || [];
    window.__floorEditorSelectedZone = -1;
    window.__floorDrawMode = window.__floorDrawMode || 'zone';

    // Extract floors from tarkov.dev map UI
    function getFloorsFromMap() {
        const layersContainer = document.querySelector(
            'div.d-flex.h-space-between.layers',
        );
        if (!layersContainer) return [];

        const floors = [];
        const floorDivs = layersContainer.querySelectorAll(
            'div.no-wrap:not(.bold)',
        );
        floorDivs.forEach(function (div) {
            const label = div.querySelector('label');
            if (label) {
                // Extract text only from label (excluding input element)
                const text = label.textContent.trim();
                if (text) {
                    floors.push({ name: text, z_min: -999, z_max: 999 });
                }
            }
        });
        return floors;
    }

    const panel = document.createElement('div');
    panel.id = 'floor-editor-panel';
    panel.style.cssText =
        'position:fixed;top:10px;right:10px;width:340px;background:#1a1a2e;color:#eee;' +
        'border:2px solid #3498db;border-radius:8px;z-index:99999;font-family:monospace;font-size:13px;' +
        'box-shadow:0 4px 20px rgba(0,0,0,0.5);max-height:90vh;overflow-y:auto;';

    function render() {
        const zones = window.__floorEditorZones;
        // Priority: 1. DOM extraction, 2. window.__floorEditorFloors, 3. defaults
        let floors = getFloorsFromMap();
        if (floors.length === 0) {
            floors = window.__floorEditorFloors || [];
        }
        const verts = window.__floorCurrentVertices || [];
        const mode = window.__floorDrawMode;
        const selIdx = window.__floorEditorSelectedZone;

        let html = '<div style="padding:10px;border-bottom:1px solid #333">';
        html +=
            '<div style="font-size:16px;font-weight:bold;color:#3498db;margin-bottom:8px">Floor Zone Editor</div>';
        html +=
            '<div style="margin-bottom:8px;padding:4px;background:#1e4620;border-radius:3px;font-size:12px;color:#4ade80">Click map to add vertex at marker position</div>';

        // Floor select dropdown (from floors data)
        html += '<div style="margin-bottom:6px"><label>Floor: </label>';
        html +=
            '<select id="fze-floor" style="width:180px;background:#0f3460;color:#eee;border:1px solid #555;padding:4px;border-radius:3px">';
        if (floors.length === 0) {
            html +=
                '<option value="Underground" data-zmin="-50" data-zmax="-5">Underground (default)</option>';
            html +=
                '<option value="Ground" data-zmin="-5" data-zmax="100">Ground (default)</option>';
        } else {
            floors.forEach(function (f) {
                html +=
                    '<option value="' +
                    f.name +
                    '" data-zmin="' +
                    f.z_min +
                    '" data-zmax="' +
                    f.z_max +
                    '">' +
                    f.name +
                    '</option>';
            });
        }
        html += '</select></div>';

        // Z range display (auto-filled from floor selection)
        html +=
            '<div style="margin-bottom:6px;color:#888;font-size:11px">Z range: <span id="fze-zrange">auto from floor</span></div>';

        // Mode selection
        html += '<div style="margin-bottom:6px">';
        html +=
            '<label style="margin-right:10px"><input type="radio" name="fze-mode" value="zone" ' +
            (mode === 'zone' ? 'checked' : '') +
            '/> Draw Zone</label>';
        html +=
            '<label><input type="radio" name="fze-mode" value="hole" ' +
            (mode === 'hole' ? 'checked' : '') +
            '/> Draw Hole</label>';
        html += '</div>';

        // Current vertices info + preview
        const vertexColor = mode === 'hole' ? '#00bcd4' : '#e74c3c';
        html +=
            '<div style="margin-bottom:6px;display:flex;align-items:center;gap:6px">';
        html +=
            '<span style="color:#aaa">Vertices: <b style="color:' +
            vertexColor +
            '">' +
            verts.length +
            '</b></span>';
        if (verts.length >= 3) {
            html +=
                '<span style="color:#4ade80;font-size:11px">(polygon ready)</span>';
        }
        html += '</div>';

        // Action buttons
        html += '<div style="margin-bottom:6px;display:flex;gap:4px">';
        const completeDisabled =
            verts.length < 3 ? 'opacity:0.5;cursor:not-allowed' : '';
        html +=
            '<button id="fze-complete" style="flex:1;background:#3498db;color:#fff;border:none;padding:6px 10px;border-radius:3px;cursor:pointer;' +
            completeDisabled +
            '">Complete (' +
            verts.length +
            '/3+)</button>';
        html +=
            '<button id="fze-undo" style="background:#0f3460;color:#fff;border:1px solid #555;padding:6px 10px;border-radius:3px;cursor:pointer">Undo</button>';
        html +=
            '<button id="fze-clear" style="background:#c0392b;color:#fff;border:none;padding:6px 10px;border-radius:3px;cursor:pointer">Clear</button>';
        html += '</div>';

        html += '</div>'; // end top section

        // Saved zones list
        html += '<div style="padding:10px;border-bottom:1px solid #333">';
        html +=
            '<div style="font-weight:bold;margin-bottom:6px;color:#3498db">Saved Zones (' +
            zones.length +
            '):</div>';

        if (zones.length === 0) {
            html +=
                '<div style="color:#777;font-style:italic">No zones defined. Click on map to add vertices.</div>';
        } else {
            zones.forEach(function (z, i) {
                const pts = z.polygon ? z.polygon.length : 0;
                const holes = z.holes ? z.holes.length : 0;
                const selected = i === selIdx;
                html +=
                    '<div style="padding:6px;margin-bottom:3px;background:' +
                    (selected ? '#0f3460' : '#252540') +
                    ';border-radius:4px;cursor:pointer;border:1px solid ' +
                    (selected ? '#3498db' : 'transparent') +
                    '" data-zone="' +
                    i +
                    '" class="fze-zone-item">';
                html +=
                    '<div style="display:flex;justify-content:space-between;align-items:center">';
                html +=
                    '<span><span style="color:#3498db">▶</span> ' +
                    (z.name || z.floor_label) +
                    '</span>';
                html +=
                    '<span style="font-size:11px;color:#888">' +
                    pts +
                    ' pts' +
                    (holes > 0 ? ', ' + holes + ' holes' : '') +
                    '</span>';
                html += '</div>';
                html += '<div style="margin-top:4px;display:flex;gap:4px">';
                html +=
                    '<button class="fze-add-hole" data-zone="' +
                    i +
                    '" style="flex:1;background:#00bcd4;color:#fff;border:none;padding:3px 6px;border-radius:3px;cursor:pointer;font-size:11px">+ Hole</button>';
                html +=
                    '<button class="fze-delete-zone" data-zone="' +
                    i +
                    '" style="background:#c0392b;color:#fff;border:none;padding:3px 8px;border-radius:3px;cursor:pointer;font-size:11px">Delete</button>';
                html += '</div>';
                html += '</div>';
            });
        }
        html += '</div>';

        // Bottom buttons
        html += '<div style="padding:10px;display:flex;gap:8px">';
        html +=
            '<button id="fze-save" style="flex:1;background:#27ae60;color:#fff;border:none;padding:8px;border-radius:4px;cursor:pointer;font-weight:bold">💾 Save All</button>';
        html +=
            '<button id="fze-cancel" style="flex:1;background:#555;color:#fff;border:none;padding:8px;border-radius:4px;cursor:pointer">Cancel</button>';
        html += '</div>';

        panel.innerHTML = html;
        attachEvents();

        // Update Z range display based on selected floor
        updateZRangeDisplay();
    }

    function updateZRangeDisplay() {
        const floorSelect = document.getElementById('fze-floor');
        const zrangeSpan = document.getElementById('fze-zrange');
        if (floorSelect && zrangeSpan) {
            const opt = floorSelect.options[floorSelect.selectedIndex];
            const zmin = opt.getAttribute('data-zmin');
            const zmax = opt.getAttribute('data-zmax');
            zrangeSpan.textContent = zmin + ' ~ ' + zmax;
        }
    }

    function attachEvents() {
        // Floor select change
        const floorSelect = document.getElementById('fze-floor');
        if (floorSelect) {
            floorSelect.onchange = updateZRangeDisplay;
        }

        // Complete polygon
        const completeBtn = document.getElementById('fze-complete');
        if (completeBtn) {
            completeBtn.onclick = function () {
                const verts = window.__floorCurrentVertices || [];
                if (verts.length < 3) {
                    alert('At least 3 vertices required');
                    return;
                }

                const mode = window.__floorDrawMode;
                if (mode === 'zone') {
                    const floorSel = document.getElementById('fze-floor');
                    const opt = floorSel.options[floorSel.selectedIndex];
                    const name = opt.value || 'Unnamed';
                    const zmin =
                        parseFloat(opt.getAttribute('data-zmin')) || -50;
                    const zmax =
                        parseFloat(opt.getAttribute('data-zmax')) || -5;
                    window.__floorEditorZones.push({
                        name: name,
                        floor_label: name,
                        z_min: zmin,
                        z_max: zmax,
                        polygon: verts.slice(),
                        holes: [],
                    });
                    console.log(
                        '[FloorEdit] Zone added:',
                        name,
                        'with',
                        verts.length,
                        'vertices',
                    );
                } else if (mode === 'hole') {
                    const selIdx = window.__floorEditorSelectedZone;
                    if (
                        selIdx >= 0 &&
                        selIdx < window.__floorEditorZones.length
                    ) {
                        if (!window.__floorEditorZones[selIdx].holes) {
                            window.__floorEditorZones[selIdx].holes = [];
                        }
                        window.__floorEditorZones[selIdx].holes.push(
                            verts.slice(),
                        );
                        console.log('[FloorEdit] Hole added to zone', selIdx);
                    } else {
                        alert('Select a zone first to add a hole');
                        return;
                    }
                }

                window.__clearEditVertices();
                if (window.__renderFloorZones)
                    window.__renderFloorZones(window.__floorEditorZones);
                render();
            };
        }

        // Undo
        const undoBtn = document.getElementById('fze-undo');
        if (undoBtn) {
            undoBtn.onclick = function () {
                if (window.__undoLastVertex) window.__undoLastVertex();
                render();
            };
        }

        // Clear
        const clearBtn = document.getElementById('fze-clear');
        if (clearBtn) {
            clearBtn.onclick = function () {
                if (window.__clearEditVertices) window.__clearEditVertices();
                render();
            };
        }

        // Mode radio buttons
        const radios = panel.querySelectorAll('input[name="fze-mode"]');
        radios.forEach(function (r) {
            r.onchange = function () {
                window.__floorDrawMode = this.value;
                window.__clearEditVertices();
                render();
            };
        });

        // Zone item click (select)
        const zoneItems = panel.querySelectorAll('.fze-zone-item');
        zoneItems.forEach(function (item) {
            item.onclick = function (e) {
                if (e.target.tagName === 'BUTTON') return;
                window.__floorEditorSelectedZone = parseInt(
                    this.getAttribute('data-zone'),
                );
                render();
            };
        });

        // Add hole buttons
        const addHoleBtns = panel.querySelectorAll('.fze-add-hole');
        addHoleBtns.forEach(function (btn) {
            btn.onclick = function () {
                const idx = parseInt(this.getAttribute('data-zone'));
                window.__floorEditorSelectedZone = idx;
                window.__floorDrawMode = 'hole';
                window.__clearEditVertices();
                render();
            };
        });

        // Delete zone buttons
        const delBtns = panel.querySelectorAll('.fze-delete-zone');
        delBtns.forEach(function (btn) {
            btn.onclick = function () {
                const idx = parseInt(this.getAttribute('data-zone'));
                if (
                    confirm(
                        'Delete zone: ' +
                            window.__floorEditorZones[idx].name +
                            '?',
                    )
                ) {
                    window.__floorEditorZones.splice(idx, 1);
                    window.__floorEditorSelectedZone = -1;
                    if (window.__renderFloorZones)
                        window.__renderFloorZones(window.__floorEditorZones);
                    render();
                }
            };
        });

        // Save All
        const saveBtn = document.getElementById('fze-save');
        if (saveBtn) {
            saveBtn.onclick = function () {
                console.log(
                    '[FloorEdit] Saving zones:',
                    JSON.stringify(window.__floorEditorZones),
                );
                if (window.chrome && window.chrome.webview) {
                    window.chrome.webview.postMessage(
                        JSON.stringify({
                            action: 'save-floor-zones',
                            data: JSON.stringify(window.__floorEditorZones),
                        }),
                    );
                }
            };
        }

        // Cancel
        const cancelBtn = document.getElementById('fze-cancel');
        if (cancelBtn) {
            cancelBtn.onclick = function () {
                if (window.chrome && window.chrome.webview) {
                    window.chrome.webview.postMessage(
                        JSON.stringify({
                            action: 'exit-floor-edit-mode',
                        }),
                    );
                }
            };
        }
    }

    document.body.appendChild(panel);
    window.__enableFloorEditClick(true);
    render();

    // Expose render for external updates
    window.__floorEditorRender = render;
})();
