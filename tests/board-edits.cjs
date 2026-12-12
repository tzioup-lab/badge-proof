const assert = require("node:assert/strict");
const path = require("node:path");

const layout = (page, size = "58") => page.evaluate(size => {
  const layouts = JSON.parse(localStorage.getItem("badge-composer-layouts") || "{}");
  return layouts[size] || [];
}, size);

module.exports = async function checkBoardEdits(browser, base, ready) {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}});
  try {
    const page = await context.newPage();
    await page.goto(base);
    await ready(page);
    const undo = page.locator("#undo-board");
    const redo = page.locator("#redo-board");
    assert.equal(await undo.isEnabled(), false);
    await page.locator("#files").setInputFiles(path.join(__dirname, "fixtures/high-resolution.png"));
    await ready(page);
    const original = await layout(page);
    assert.equal(original.filter(Boolean).length, 1);
    await undo.click();
    assert.equal((await layout(page)).filter(Boolean).length, 0);
    assert.equal(await page.locator(".asset").count(), 1, "board undo preserves an imported library source");
    await redo.click();
    assert.deepEqual(await layout(page), original);

    await page.locator("#edit-design").click();
    await page.locator("#design-editor").waitFor();
    const canvas = page.locator("#editor-canvas");
    await canvas.scrollIntoViewIfNeeded();
    const {x, y, width, height} = await canvas.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + 25, y + height / 2 + 15, {steps: 6});
    await page.mouse.up();
    const cropped = await layout(page);
    assert.notEqual(cropped[0].x, original[0].x);
    assert.notEqual(cropped[0].y, original[0].y);
    await page.locator("#undo-editor").click();
    assert.deepEqual(await layout(page), original, "the whole crop drag takes one undo");
    await page.locator("#redo-editor").click();
    assert.deepEqual(await layout(page), cropped);
    await page.locator("#close-editor").click();

    await page.locator("#fill-background").check();
    await page.locator("#background-colour").fill("#345678");
    const filled = await layout(page);
    assert.equal(filled[0].background, "#345678");
    await page.locator("#search").fill("high");
    await page.keyboard.press("Control+z");
    assert.deepEqual(await layout(page), filled, "editing fields keep their own undo keys");
    await page.locator("#sheet .slot.selected").focus();
    await page.keyboard.press("Control+z");
    assert.equal((await layout(page))[0].background, "#000000");
    await page.keyboard.press("Meta+Shift+z");
    assert.deepEqual(await layout(page), filled);

    await page.locator("#add-page").click();
    const twoPages = await layout(page);
    assert.equal(twoPages.length, original.length * 2);
    await page.locator("#clear").click();
    assert.equal((await layout(page)).filter(Boolean).length, 0);
    await undo.click();
    assert.deepEqual(await layout(page), twoPages);
    await undo.click();
    assert.deepEqual(await layout(page), filled);
    await page.locator("#preset").selectOption("25");
    assert.equal(await undo.isEnabled(), false);
    assert.equal(await redo.isEnabled(), false);
    await page.locator("#preset").selectOption("58");
    assert.equal(await redo.isEnabled(), true);
    await page.locator("#remove").click();
    assert.equal(await redo.isEnabled(), false, "an alternate board edit drops the old redo path");
    await undo.click();
    assert.deepEqual(await layout(page), filled);
    await page.reload();
    await ready(page);
    assert.deepEqual(await layout(page), filled);
    assert.equal(await undo.isEnabled(), false, "changes persist while history is session-only");
  } finally {
    await context.close();
  }
};
