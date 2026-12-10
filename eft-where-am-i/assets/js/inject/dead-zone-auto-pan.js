(function () {
    'use strict';

    // 1. 원치 않는 요소 제거
    // 1-1. 제거할 요소 selector 목록 (개발자 도구에서 selector 복사해서 추가)
    var selectors = [
        '.panel_right .user-layers-panel.collapsed',
        '.panel_right .squad-panel.collapsed',
        '.cookie-consent',
        '.footer-wrap.maps-site-chrome',
    ].join(',');

    // 1-2. 새로 추가된 DOM 하위에서만 제거 대상 요소를 찾습니다.
    function removeUnwantedElements(root) {
        if (root.nodeType !== Node.ELEMENT_NODE) return;

        if (root.matches(selectors)) {
            root.remove();
            return;
        }

        root.querySelectorAll(selectors).forEach(function (element) {
            element.remove();
        });
    }
    // 1-3. DOM 변경을 문서 생성 시점부터 감시하고 요소를 바로 제거합니다.
    if (!window.__deadZoneUnwantedObserver) {
        document.querySelectorAll(selectors).forEach(function (element) {
            element.remove();
        });

        window.__deadZoneUnwantedObserver = new MutationObserver(function (
            mutations,
        ) {
            mutations.forEach(function (mutation) {
                mutation.addedNodes.forEach(function (node) {
                    removeUnwantedElements(node);
                });
            });
        });
        window.__deadZoneUnwantedObserver.observe(
            document.documentElement || document,
            { childList: true, subtree: true },
        );
    }

    window.__deadZoneAutoPan = function (deadZonePercent) {
        // 2. 마커 찾기
        var markers = document.querySelectorAll('.marker');
        if (markers.length === 0)
            return JSON.stringify({ panned: false, reason: 'no-marker' });
        var marker = markers[markers.length - 1];
        var markerRect = marker.getBoundingClientRect();
        var markerCX = markerRect.left + markerRect.width / 2;
        var markerCY = markerRect.top + markerRect.height / 2;

        // 3. 뷰포트 계산 (#map의 부모 또는 #map 자체)
        var mapEl = document.querySelector('#map');
        if (!mapEl) return JSON.stringify({ panned: false, reason: 'no-map' });
        var viewportEl = mapEl.parentElement || mapEl;
        var viewportRect = viewportEl.getBoundingClientRect();

        // 4. 패널 감지 (tarkov-market 사이드 패널)
        var effectiveLeft = viewportRect.left;
        var effectiveRight = viewportRect.right;
        var effectiveTop = viewportRect.top;
        var effectiveBottom = viewportRect.bottom;

        var questPanel = document.querySelector('div.items.scroll');
        if (questPanel) {
            var panelParent =
                questPanel.closest('.panel_right, .panel_left, .panel') ||
                questPanel.parentElement;
            var panelRect = panelParent
                ? panelParent.getBoundingClientRect()
                : questPanel.getBoundingClientRect();

            if (panelRect.width > 50 && panelRect.height > 50) {
                var panelCenterX = panelRect.left + panelRect.width / 2;
                var viewportCenterX =
                    viewportRect.left + viewportRect.width / 2;
                if (panelCenterX > viewportCenterX) {
                    effectiveRight = Math.min(effectiveRight, panelRect.left);
                } else {
                    effectiveLeft = Math.max(effectiveLeft, panelRect.right);
                }
            }
        }

        // 5. deadZonePercent 기반 내부 경계 사각형 계산
        var effectiveWidth = effectiveRight - effectiveLeft;
        var effectiveHeight = effectiveBottom - effectiveTop;
        var inset = (100 - deadZonePercent) / 200;
        var boundLeft = effectiveLeft + effectiveWidth * inset;
        var boundRight = effectiveRight - effectiveWidth * inset;
        var boundTop = effectiveTop + effectiveHeight * inset;
        var boundBottom = effectiveBottom - effectiveHeight * inset;

        // 6. 마커가 경계 안에 있으면 팬 불필요
        if (
            markerCX >= boundLeft &&
            markerCX <= boundRight &&
            markerCY >= boundTop &&
            markerCY <= boundBottom
        ) {
            return JSON.stringify({ panned: false, reason: 'inside-boundary' });
        }

        // 7. 이동량 계산
        var dx = 0,
            dy = 0;
        if (markerCX < boundLeft) dx = markerCX - boundLeft;
        else if (markerCX > boundRight) dx = markerCX - boundRight;
        if (markerCY < boundTop) dy = markerCY - boundTop;
        else if (markerCY > boundBottom) dy = markerCY - boundBottom;

        // 8. pointer 이벤트 시뮬레이션으로 맵 팬
        var panTarget = mapEl;
        var startX = viewportRect.left + viewportRect.width / 2;
        var startY = viewportRect.top + viewportRect.height / 2;
        var endX = startX - dx;
        var endY = startY - dy;

        var pointerOpts = {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            button: 0,
            buttons: 1,
        };

        // pointerdown
        pointerOpts.clientX = startX;
        pointerOpts.clientY = startY;
        panTarget.dispatchEvent(new PointerEvent('pointerdown', pointerOpts));

        // pointermove in 5 steps
        var steps = 5;
        for (var s = 1; s <= steps; s++) {
            var t = s / steps;
            pointerOpts.clientX = startX + (endX - startX) * t;
            pointerOpts.clientY = startY + (endY - startY) * t;
            panTarget.dispatchEvent(
                new PointerEvent('pointermove', pointerOpts),
            );
        }

        // pointerup
        pointerOpts.clientX = endX;
        pointerOpts.clientY = endY;
        pointerOpts.buttons = 0;
        panTarget.dispatchEvent(new PointerEvent('pointerup', pointerOpts));

        try {
            panTarget.dispatchEvent(
                new PointerEvent(
                    'pointercancel',
                    Object.assign({}, pointerOpts),
                ),
            );
        } catch (e) {}

        try {
            panTarget.dispatchEvent(
                new MouseEvent('mouseup', {
                    bubbles: true,
                    cancelable: true,
                    clientX: endX,
                    clientY: endY,
                    button: 0,
                }),
            );
        } catch (e) {}

        return JSON.stringify({
            panned: true,
            dx: Math.round(dx),
            dy: Math.round(dy),
            method: 'pointer',
        });
    };

    window.__deadZoneAutoPanCSS = function (deadZonePercent, animate) {
        // CSS transform 직접 수정 폴백 (animate: true면 애니메이션 적용)
        var markers = document.querySelectorAll('.marker');
        if (markers.length === 0)
            return JSON.stringify({ panned: false, reason: 'no-marker' });
        var marker = markers[markers.length - 1];
        var markerRect = marker.getBoundingClientRect();
        var markerCX = markerRect.left + markerRect.width / 2;
        var markerCY = markerRect.top + markerRect.height / 2;

        var mapEl = document.querySelector('#map');
        if (!mapEl) return JSON.stringify({ panned: false, reason: 'no-map' });
        var viewportEl = mapEl.parentElement || mapEl;
        var viewportRect = viewportEl.getBoundingClientRect();

        var effectiveLeft = viewportRect.left;
        var effectiveRight = viewportRect.right;
        var effectiveTop = viewportRect.top;
        var effectiveBottom = viewportRect.bottom;

        var questPanel = document.querySelector('div.items.scroll');
        if (questPanel) {
            var panelParent =
                questPanel.closest('.panel_right, .panel_left, .panel') ||
                questPanel.parentElement;
            var panelRect = panelParent
                ? panelParent.getBoundingClientRect()
                : questPanel.getBoundingClientRect();
            if (panelRect.width > 50 && panelRect.height > 50) {
                var panelCenterX = panelRect.left + panelRect.width / 2;
                var viewportCenterX =
                    viewportRect.left + viewportRect.width / 2;
                if (panelCenterX > viewportCenterX) {
                    effectiveRight = Math.min(effectiveRight, panelRect.left);
                } else {
                    effectiveLeft = Math.max(effectiveLeft, panelRect.right);
                }
            }
        }

        var effectiveWidth = effectiveRight - effectiveLeft;
        var effectiveHeight = effectiveBottom - effectiveTop;
        var inset = (100 - deadZonePercent) / 200;
        var boundLeft = effectiveLeft + effectiveWidth * inset;
        var boundRight = effectiveRight - effectiveWidth * inset;
        var boundTop = effectiveTop + effectiveHeight * inset;
        var boundBottom = effectiveBottom - effectiveHeight * inset;

        if (
            markerCX >= boundLeft &&
            markerCX <= boundRight &&
            markerCY >= boundTop &&
            markerCY <= boundBottom
        ) {
            return JSON.stringify({ panned: false, reason: 'inside-boundary' });
        }

        var dx = 0,
            dy = 0;
        if (markerCX < boundLeft) dx = markerCX - boundLeft;
        else if (markerCX > boundRight) dx = markerCX - boundRight;
        if (markerCY < boundTop) dy = markerCY - boundTop;
        else if (markerCY > boundBottom) dy = markerCY - boundBottom;

        // DOMMatrix로 현재 transform 읽기 → translate 조정
        var currentTransform = window.getComputedStyle(mapEl).transform;
        var matrix = new DOMMatrix(
            currentTransform && currentTransform !== 'none'
                ? currentTransform
                : 'matrix(1,0,0,1,0,0)',
        );
        matrix.e -= dx;
        matrix.f -= dy;

        // 애니메이션 적용
        if (animate) {
            mapEl.style.transition = 'transform 0.3s ease-out';
            mapEl.style.transform = matrix.toString();
            // 애니메이션 완료 후 transition 제거
            setTimeout(function () {
                mapEl.style.transition = '';
            }, 350);
        } else {
            mapEl.style.transform = matrix.toString();
        }

        return JSON.stringify({
            panned: true,
            dx: Math.round(dx),
            dy: Math.round(dy),
            method: 'css',
            animated: !!animate,
        });
    };

    window.__deadZoneCalc = function (deadZonePercent) {
        // Pure calculation: returns pan coordinates without executing any events
        var markers = document.querySelectorAll('.marker');
        if (markers.length === 0)
            return JSON.stringify({ needsPan: false, reason: 'no-marker' });
        var marker = markers[markers.length - 1];
        var markerRect = marker.getBoundingClientRect();
        var markerCX = markerRect.left + markerRect.width / 2;
        var markerCY = markerRect.top + markerRect.height / 2;

        var mapEl = document.querySelector('#map');
        if (!mapEl)
            return JSON.stringify({ needsPan: false, reason: 'no-map' });
        var viewportEl = mapEl.parentElement || mapEl;
        var viewportRect = viewportEl.getBoundingClientRect();

        var effectiveLeft = viewportRect.left;
        var effectiveRight = viewportRect.right;
        var effectiveTop = viewportRect.top;
        var effectiveBottom = viewportRect.bottom;

        var questPanel = document.querySelector('div.items.scroll');
        if (questPanel) {
            var panelParent =
                questPanel.closest('.panel_right, .panel_left, .panel') ||
                questPanel.parentElement;
            var panelRect = panelParent
                ? panelParent.getBoundingClientRect()
                : questPanel.getBoundingClientRect();
            if (panelRect.width > 50 && panelRect.height > 50) {
                var panelCenterX = panelRect.left + panelRect.width / 2;
                var viewportCenterX =
                    viewportRect.left + viewportRect.width / 2;
                if (panelCenterX > viewportCenterX) {
                    effectiveRight = Math.min(effectiveRight, panelRect.left);
                } else {
                    effectiveLeft = Math.max(effectiveLeft, panelRect.right);
                }
            }
        }

        var effectiveWidth = effectiveRight - effectiveLeft;
        var effectiveHeight = effectiveBottom - effectiveTop;
        var inset = (100 - deadZonePercent) / 200;
        var boundLeft = effectiveLeft + effectiveWidth * inset;
        var boundRight = effectiveRight - effectiveWidth * inset;
        var boundTop = effectiveTop + effectiveHeight * inset;
        var boundBottom = effectiveBottom - effectiveHeight * inset;

        if (
            markerCX >= boundLeft &&
            markerCX <= boundRight &&
            markerCY >= boundTop &&
            markerCY <= boundBottom
        ) {
            return JSON.stringify({
                needsPan: false,
                reason: 'inside-boundary',
            });
        }

        var dx = 0,
            dy = 0;
        if (markerCX < boundLeft) dx = markerCX - boundLeft;
        else if (markerCX > boundRight) dx = markerCX - boundRight;
        if (markerCY < boundTop) dy = markerCY - boundTop;
        else if (markerCY > boundBottom) dy = markerCY - boundBottom;

        var startX = effectiveLeft + effectiveWidth / 2;
        var startY = effectiveTop + effectiveHeight / 2;
        var endX = startX - dx;
        var endY = startY - dy;

        return JSON.stringify({
            needsPan: true,
            reason: 'outside-boundary',
            dx: Math.round(dx),
            dy: Math.round(dy),
            startX: Math.round(startX),
            startY: Math.round(startY),
            endX: Math.round(endX),
            endY: Math.round(endY),
        });
    };
})();
