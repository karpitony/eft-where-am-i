function installFloorCalibration(scaleX, scaleY, offsetX, offsetY) {
    window.__floorCalibration = {
        scaleX: scaleX,
        scaleY: scaleY,
        offsetX: offsetX,
        offsetY: offsetY,
    };
    window.__pixelToGame = function (px, py) {
        var cal = window.__floorCalibration;
        if (!cal || cal.scaleX === 0 || cal.scaleY === 0) return null;
        return {
            x: (px - cal.offsetX) / cal.scaleX,
            y: (py - cal.offsetY) / cal.scaleY,
        };
    };
    window.__gameToPixel = function (gx, gy) {
        var cal = window.__floorCalibration;
        if (!cal) return null;
        return {
            x: gx * cal.scaleX + cal.offsetX,
            y: gy * cal.scaleY + cal.offsetY,
        };
    };
}
