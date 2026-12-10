/*
 * The following code (ADD_DIRECTION_INDICATORS_SCRIPT) is from 'Tarkov-Client' by 'byeong1'
 * and is licensed under the MIT License.
 * GitHub: https://github.com/byeong1/Tarkov-Client
 *
 * MIT License
 *
 * Copyright (c) 2025 byeong1
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
function addDirectionIndicators(svgDataUrl) {
    'use strict';

    // Tarkov Market는 게임 좌표를 지도 좌표로 바꿀 때 지도마다 다른 회전을 적용합니다.
    const mapTransformRotations = Object.freeze({
        dev: 180,
        'ground-zero': 90,
        factory: 0,
        customs: 90,
        interchange: 90,
        woods: 90,
        shoreline: 90,
        lab: 180,
        reserve: 105,
        lighthouse: 90,
        streets: 90,
        labyrinth: 180,
        icebreaker: 90,
    });

    function injectStyle() {
        const style = document.createElement('style');
        style.id = 'triangle-indicator-style';
        style.textContent = `
        .triangle-indicator {
            position: absolute !important;
            top: 50% !important;
            left: 50% !important;
            width: 25px !important;
            height: 60px !important;
            background-image: url('${svgDataUrl}') !important;
            background-repeat: no-repeat !important;
            background-position: center 8px !important;
            background-size: 100% 100% !important;
            pointer-events: none !important;
            z-index: 9999 !important;
            transform: translate(-50%, -100%) !important;
            transform-origin: 50% 100% !important;
            transition: none !important;
        }`;

        const existingStyle = document.getElementById(
            'triangle-indicator-style',
        );
        if (existingStyle) existingStyle.remove();
        document.head.appendChild(style);
    }

    function getPositionInput() {
        return document.querySelector(
            '#map-position-file, ' +
                '.panel_top .position-controls > input[type=text], ' +
                '.panel_top .d-flex.ml-15 > input[type=text]',
        );
    }

    function getMapTransformRotation() {
        const mapSlug = location.pathname
            .match(/\/maps\/([^/?#]+)/)?.[1]
            ?.toLowerCase();

        // 알 수 없는 신규 지도에서는 기존 동작과 같은 +180도 보정을 유지합니다.
        return mapTransformRotations[mapSlug] ?? 90;
    }

    function getHeadingDegrees(value) {
        const parts = (value || '').trim().split('_');
        if (parts.length < 3) return null;

        const quat = parts[2].split(',').map(Number);
        if (quat.length < 4 || !quat.slice(0, 4).every(Number.isFinite))
            return null;

        // 쿼터니언 → forward → deg
        const x = quat[0],
            y = quat[1],
            z = quat[2],
            w = quat[3];
        const fx = 2 * (x * z + w * y);
        const fz = 1 - 2 * (x * x + y * y);
        const rawHeading = (Math.atan2(fx, fz) * 180) / Math.PI;

        // Tarkov Market의 방향 변환식: raw heading + (270 - map transform rotation).
        // 사용자가 누르는 지도 회전값은 부모 마커에서 상속되므로 여기에는 더하지 않습니다.
        const correctedHeading = rawHeading + (270 - getMapTransformRotation());
        return ((correctedHeading % 360) + 360) % 360;
    }

    function updateTriangle(marker) {
        let triangle = marker.querySelector('.triangle-indicator');
        if (!triangle) {
            triangle = document.createElement('div');
            triangle.className = 'triangle-indicator';
            marker.appendChild(triangle);
        }

        // 새 UI에서는 위치 입력창과 마커가 서로 다른 레이어에 있습니다.
        const inputEl =
            marker.querySelector('input[type=text]') || getPositionInput();
        const degrees = inputEl ? getHeadingDegrees(inputEl.value) : null;
        if (degrees !== null) {
            // 기본 스타일의 !important보다 회전값이 우선하도록 같은 우선순위로 설정합니다.
            triangle.style.setProperty(
                'transform',
                `translate(-50%, -100%) rotate(${degrees}deg)`,
                'important',
            );
        }
    }

    function updateAllMarkers() {
        document.querySelectorAll('.marker').forEach(updateTriangle);
        document.querySelectorAll('canvas.players-canvas').forEach((canvas) => {
            canvas.__eftWhereAmIHeading?.render();
        });
    }

    function getCanvasHeadingDegrees() {
        const input = getPositionInput();
        const heading = input ? getHeadingDegrees(input.value) : null;
        if (heading === null) return null;

        // Canvas 마커는 화면 좌표에 그려지므로 사용자가 회전한 각도를 직접 더합니다.
        const rotationButton = document.querySelector(
            '.panel_top .toolbar-rotation',
        );
        const rotationText =
            rotationButton?.getAttribute('aria-label') ||
            rotationButton?.textContent ||
            '';
        const rotation = Number(
            rotationText.match(/(-?\d+(?:\.\d+)?)\s*°/)?.[1] || 0,
        );
        return heading + rotation;
    }

    function bindPlayerCanvas(canvas) {
        if (canvas.__eftWhereAmIHeading) {
            canvas.__eftWhereAmIHeading.getHeading = getCanvasHeadingDegrees;
            canvas.__eftWhereAmIHeading.render();
            return;
        }

        const context = canvas.getContext('2d');
        if (!context) return;

        // 최신 지도는 .marker 대신 players-canvas에 위치 점을 그립니다.
        // 해당 Canvas 인스턴스만 관찰하고 사이트의 그리기 결과는 그대로 유지합니다.
        const overlay = document.createElement('canvas');
        overlay.className = 'eft-heading-canvas';
        overlay.setAttribute('aria-hidden', 'true');
        overlay.style.cssText = 'position:absolute;pointer-events:none;';
        canvas.insertAdjacentElement('afterend', overlay);
        const overlayContext = overlay.getContext('2d');
        if (!overlayContext) {
            overlay.remove();
            return;
        }

        const state = {
            getHeading: getCanvasHeadingDegrees,
            point: null,
            circle: null,
            handled: false,
            render: () => {
                if (overlay.width !== canvas.width)
                    overlay.width = canvas.width;
                if (overlay.height !== canvas.height)
                    overlay.height = canvas.height;
                overlay.style.left = `${canvas.offsetLeft}px`;
                overlay.style.top = `${canvas.offsetTop}px`;
                overlay.style.width = `${canvas.clientWidth}px`;
                overlay.style.height = `${canvas.clientHeight}px`;
                overlay.style.zIndex = getComputedStyle(canvas).zIndex;

                overlayContext.setTransform(1, 0, 0, 1, 0, 0);
                overlayContext.clearRect(0, 0, overlay.width, overlay.height);
                const heading = state.getHeading();
                if (!state.point || heading === null) return;

                overlayContext.save();
                overlayContext.setTransform(state.point);
                overlayContext.rotate((heading * Math.PI) / 180);
                overlayContext.beginPath();
                overlayContext.moveTo(0, -34);
                overlayContext.lineTo(8, -16);
                overlayContext.lineTo(-8, -16);
                overlayContext.closePath();
                overlayContext.fillStyle = '#8a2be2';
                overlayContext.strokeStyle = '#70a800';
                overlayContext.lineWidth = 2;
                overlayContext.fill();
                overlayContext.stroke();
                overlayContext.restore();
            },
        };
        canvas.__eftWhereAmIHeading = state;

        const originalClearRect = context.clearRect;
        const originalBeginPath = context.beginPath;
        const originalArc = context.arc;
        const originalStroke = context.stroke;
        context.clearRect = function (...args) {
            const result = originalClearRect.apply(this, args);
            state.point = null;
            state.circle = null;
            state.handled = false;
            state.render();
            return result;
        };
        context.beginPath = function (...args) {
            state.circle = null;
            return originalBeginPath.apply(this, args);
        };
        context.arc = function (x, y, radius, start, end, ...args) {
            state.circle =
                x === 0 &&
                y === 0 &&
                radius > 0 &&
                Math.abs(end - start) >= Math.PI * 2;
            return originalArc.call(this, x, y, radius, start, end, ...args);
        };
        context.stroke = function (...args) {
            const result = originalStroke.apply(this, args);
            if (!state.handled) {
                // 자신의 마커가 항상 먼저 그려집니다. 팀원의 점에는 화살표를 붙이지 않습니다.
                // 사이트가 자체 방향 마커를 그리면 중복 표시도 생기지 않습니다.
                state.handled = true;
                if (state.circle) {
                    state.point = this.getTransform();
                    state.render();
                }
            }
            return result;
        };
    }

    function bindPositionInput() {
        const inputEl = getPositionInput();
        if (!inputEl) return;

        if (inputEl.__eftWhereAmIHeadingHandler) {
            inputEl.removeEventListener(
                'input',
                inputEl.__eftWhereAmIHeadingHandler,
            );
            inputEl.removeEventListener(
                'change',
                inputEl.__eftWhereAmIHeadingHandler,
            );
        }

        inputEl.__eftWhereAmIHeadingHandler = updateAllMarkers;
        inputEl.addEventListener('input', updateAllMarkers);
        inputEl.addEventListener('change', updateAllMarkers);
    }

    function initMarkers() {
        bindPositionInput();
        document
            .querySelectorAll('canvas.players-canvas')
            .forEach(bindPlayerCanvas);
        updateAllMarkers();
    }

    injectStyle();

    // SPA (Single Page Application) 라우팅 시 #map 엘리먼트가 아예 지워지고 새로 생성됩니다.
    // 기존처럼 #map에 붙여놓으면 MutationObserver가 같이 죽어버리므로 절대 지워지지 않는 document.body를 감시합니다.
    if (window.__eftWhereAmIMarkerObserver) {
        window.__eftWhereAmIMarkerObserver.disconnect();
    }

    const container = document.body;
    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (!(node instanceof HTMLElement)) return;

                    if (node.classList && node.classList.contains('marker')) {
                        updateTriangle(node);
                    } else {
                        node.querySelectorAll('.marker').forEach(
                            updateTriangle,
                        );
                    }

                    if (node.matches('canvas.players-canvas')) {
                        bindPlayerCanvas(node);
                    } else {
                        node.querySelectorAll('canvas.players-canvas').forEach(
                            bindPlayerCanvas,
                        );
                    }

                    if (
                        node.matches(
                            '#map-position-file, .position-controls',
                        ) ||
                        node.querySelector(
                            '#map-position-file, .position-controls',
                        )
                    ) {
                        bindPositionInput();
                    }
                });
            }
        }
    });

    window.__eftWhereAmIMarkerObserver = observer;

    observer.observe(container, {
        childList: true,
        subtree: true,
    });

    initMarkers();
    // SPA 렌더링 지연에 대비해 한 번 더 초기화
    setTimeout(initMarkers, 2000);
}
