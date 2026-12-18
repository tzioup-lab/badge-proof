const assert = require("node:assert/strict");
const path = require("node:path");

async function designs(page) {
  const images = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 120;
    const context = canvas.getContext("2d");
    return Array.from({length: 60}, (_, index) => {
      context.fillStyle = `hsl(${index * 6} 60% 48%)`;
      context.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png").split(",")[1];
    });
  });
  return images.map((image, index) => ({
    name: `test-design-${String(index).padStart(2, "0")}.png`,
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64")
  }));
}

async function visibleThumbnails(page) {
  return page.locator("#assets").evaluate(grid => {
    const bounds = grid.getBoundingClientRect();
    return [...grid.querySelectorAll(".asset img")].filter(image => {
      const thumbnail = image.getBoundingClientRect();
      return thumbnail.top >= bounds.top && thumbnail.bottom <= bounds.bottom;
    }).length;
  });
}

async function checkToolbar(page, {width, height}) {
  await page.setViewportSize({width, height});
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const controls = await page.evaluate(() => {
    const ids = ["export", "print", "previous-page", "next-page", "help", "start-walkthrough", "settings"];
    return {
      scrolled: scrollY > 100,
      overflow: document.documentElement.scrollWidth > innerWidth,
      clipped: ids.filter(id => {
        const control = document.getElementById(id);
        const box = control.getBoundingClientRect();
        const topNode = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return box.top < 0 || box.bottom > innerHeight || !control.contains(topNode);
      })
    };
  });
  assert.equal(controls.scrolled, true);
  assert.equal(controls.overflow, false, "composer does not overflow a short or narrow window");
  assert.deepEqual(controls.clipped, [], "the labelled actions remain visible and unobscured while scrolled");
}

const commandGroups = {
  ".board-slot-actions": ["copy-slot", "paste-slot", "remove"],
  ".board-sheet-actions": ["undo-board", "redo-board", "clear"],
};

async function checkCommandIcons(page) {
  const workspaceCommands = [
    "start-walkthrough", "help", "settings", "previous-page", "next-page", "export", "print",
    "expand-gallery", "build-batch", "edit-design",
    ...Object.values(commandGroups).flat(),
  ];
  const namedCommands = page.getByRole("button", {name: /\p{L}/u});
  for (const id of workspaceCommands) {
    const command = page.locator("#" + id);
    const icon = command.locator('svg.command-icon[aria-hidden="true"]');
    assert.equal(await icon.count(), 1, id + " has one decorative icon");
    assert.equal(await icon.isVisible(), true, id + " displays its icon");
    assert.equal(await command.and(namedCommands).count(), 1, id + " has a readable accessible name");
  }
  for (const id of ["undo-editor", "redo-editor"]) {
    assert.equal(await page.locator('#' + id + ' svg.command-icon[aria-hidden="true"]').count(), 1,
      id + " keeps its icon while the editor is closed");
  }
}

async function checkBoardCommandWidth(page) {
  const clipped = await page.evaluate(ids => ids.filter(id => {
    const command = document.getElementById(id);
    const bounds = command.getBoundingClientRect();
    return !bounds.width || bounds.left < 0 || bounds.right > innerWidth || command.scrollWidth > command.clientWidth + 1;
  }), Object.values(commandGroups).flat());
  assert.deepEqual(clipped, [], "the labelled slot and sheet commands fit in the narrow viewport");
}

module.exports = async function checkWorkspace(browser, base, artifacts) {
  const context = await browser.newContext({viewport: {width: 1280, height: 720}});
  const page = await context.newPage();
  const ready = () => page.locator("main:not([inert])").waitFor();
  try {
    await page.goto(base);
    await ready();
    for (const [group, ids] of Object.entries(commandGroups)) {
      for (const id of ids) {
        assert.equal(await page.locator(group + " #" + id).count(), 1, id + " is in its command group");
      }
    }
    assert.equal(await page.locator("#remove").isEnabled(), false);
    assert.equal(await page.locator("#clear").isEnabled(), false);
    await page.locator("#files").setInputFiles(await designs(page));
    await ready();
    assert.equal(await page.locator(".asset").count(), 60);
    assert.equal(await page.locator("#remove").isEnabled(), true);
    assert.equal(await page.locator("#clear").isEnabled(), true);
    await checkCommandIcons(page);
    await page.locator("#add-page").click();
    assert.equal(await page.locator("#remove").isEnabled(), false, "an empty slot cannot be cleared");
    assert.equal(await page.locator("#clear").isEnabled(), true, "placements on other pages can still be cleared");
    await page.locator("#previous-page").click();
    await page.locator(".slot").nth(2).click();
    const libraryCount = await visibleThumbnails(page);
    const expand = page.locator("#expand-gallery");
    const gallery = page.locator("#library-gallery[open]");
    await expand.focus();
    await expand.press("Enter");
    await gallery.waitFor();
    assert.equal(await page.locator("#search").evaluate(node => node === document.activeElement), true);
    assert.ok(await visibleThumbnails(page) >= Math.max(libraryCount * 2, 16));
    assert.match(await page.locator("#gallery-placement").innerText(), /3/);
    await page.screenshot({path: path.join(artifacts, "expanded-gallery.png")});

    await page.locator("#search").fill("test-design-23");
    await page.locator("#size-filter").selectOption("58");
    const quantity = page.locator("input[data-quantity]");
    await quantity.fill("3");
    await page.keyboard.press("Escape");
    await page.locator("#library-browsing-home #assets").waitFor();
    assert.equal(await expand.evaluate(node => node === document.activeElement), true);
    assert.equal(await page.locator("#search").inputValue(), "test-design-23");
    assert.equal(await page.locator("#size-filter").inputValue(), "58");
    assert.equal(await quantity.inputValue(), "3");
    await expand.click();
    await gallery.locator(".asset").click();
    await page.locator("#library-browsing-home #assets").waitFor();
    assert.equal(await page.locator(".slot.selected").getAttribute("aria-label"), "Emplacement 3");
    assert.equal(await page.locator(".asset[aria-pressed=true]").getAttribute("title"), "test-design-23.png");
    assert.equal(await quantity.inputValue(), "3");

    await checkToolbar(page, {width: 1280, height: 720});
    await page.screenshot({path: path.join(artifacts, "workspace-scrolled.png")});
    await checkToolbar(page, {width: 320, height: 568});
    await checkBoardCommandWidth(page);
    await page.screenshot({path: path.join(artifacts, "workspace-scrolled-mobile.png")});
    await page.locator("#help").click();
    await page.locator("#help-settings").click();
    assert.equal(await page.locator("#app-help").evaluate(node => node.open), false);
    await page.locator("#app-settings[open]").waitFor();
    for (const id of ["export-backup", "pick-backup", "protect-storage", "check-updates"]) {
      assert.equal(await page.locator(`#app-settings #${id}`).isVisible(), true);
    }
    await page.locator("#language").selectOption("en");
    assert.equal(await page.locator("#app-settings-title").innerText(), "Settings");
    await page.locator("#close-settings").click();
    assert.equal(await page.locator("#start-walkthrough").and(page.getByRole("button", {name: "Guided walkthrough"})).count(), 1);
    await checkCommandIcons(page);
    await checkBoardCommandWidth(page);
    await expand.click();
    await gallery.waitFor();
    const overflow = await gallery.evaluate(node => node.scrollWidth > node.clientWidth);
    assert.equal(overflow, false, "expanded gallery fits the narrow viewport");
    await page.locator("#close-gallery").click();
    console.log("PASS: fixed workspace actions and bilingual icons, scoped board controls, expanded 60-design gallery, preserved filters and board selection, bilingual Settings.");
  } finally {
    await context.close();
  }
};
