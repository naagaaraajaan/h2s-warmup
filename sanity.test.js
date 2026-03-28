const fs = require('fs');
const assert = require('assert');
const path = require('path');

console.log("Running Minimal Automated Sanity Tests for Aushadhi Bridge...\n");

try {
    // 1. Structure Tests (HTML)
    const htmlPath = path.join(__dirname, 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');
    assert.ok(html.includes('id="prescription-img"'), 'Fail: HTML missing critical image upload input.');
    assert.ok(html.includes('id="lang-select"'), 'Fail: HTML missing vernacular language select.');
    assert.ok(html.includes('id="analyze-btn"'), 'Fail: HTML missing execution button.');
    console.log("✔️ HTML structural elements verified.");

    // 2. Styling Tests (CSS)
    const cssPath = path.join(__dirname, 'style.css');
    const css = fs.readFileSync(cssPath, 'utf-8');
    assert.ok(css.includes('--accent-green'), 'Fail: CSS missing primary theme variables.');
    console.log("✔️ CSS styling pipeline verified.");

    // 3. Logic & Schema Tests (JS)
    const jsPath = path.join(__dirname, 'main.js');
    const js = fs.readFileSync(jsPath, 'utf-8');
    // Ensure the Gemini prompt schema dictates the strict JSON response we need
    assert.ok(js.includes('"vernacular_instructions"'), 'Fail: Gemini schema missing vernacular translation instruction.');
    assert.ok(js.includes('"generic_equivalent"'), 'Fail: Gemini schema missing generic medicine extraction.');
    console.log("✔️ Javascript AI Prompt Schema structure verified.");

    console.log("\n✅ All Automated Sanity Tests Passed Successfully!");
} catch (error) {
    console.error("\n❌ Automated Test Failed: ", error.message);
    process.exit(1);
}
