const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const scriptDirectory = path.join(__dirname, '../eft-where-am-i/assets/js/inject');

test('all WebView2 injection assets parse as JavaScript', () => {
    for (const fileName of fs.readdirSync(scriptDirectory)) {
        if (fileName.endsWith('.js')) {
            const source = fs.readFileSync(path.join(scriptDirectory, fileName), 'utf8');
            new vm.Script(source, { filename: fileName });
        }
    }
});

test('the floor calibration script applies the supplied scale and offset in both directions', () => {
    const source = fs.readFileSync(path.join(scriptDirectory, 'floor-calibration.js'), 'utf8');
    const window = {};
    const context = vm.createContext({ window });
    vm.runInContext(`(${source})(2.5, -3, 100, 200);`, context);

    const { x: pixelX, y: pixelY } = window.__gameToPixel(20, 30);
    assert.equal(pixelX, 150);
    assert.equal(pixelY, 110);

    const { x: gameX, y: gameY } = window.__pixelToGame(pixelX, pixelY);
    assert.equal(gameX, 20);
    assert.equal(gameY, 30);
});
