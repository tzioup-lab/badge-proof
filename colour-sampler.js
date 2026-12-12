export function createColourSampler(dialog, screenUnavailable) {
  const canvas = dialog.querySelector("canvas");
  const context = canvas.getContext("2d", {willReadFrequently: true});
  const surface = canvas.parentElement;
  const marker = dialog.querySelector("[data-sample-marker]");
  const swatch = dialog.querySelector("[data-sample-swatch]");
  const value = dialog.querySelector("output");
  const screen = dialog.querySelector("[data-sample-screen]");
  const error = dialog.querySelector("[data-sample-error]");
  let session;

  function showColour(colour) {
    session.colour = colour;
    value.textContent = colour;
    swatch.style.backgroundColor = colour;
  }

  function move(x, y) {
    session.x = Math.min(canvas.width - 1, Math.max(0, x));
    session.y = Math.min(canvas.height - 1, Math.max(0, y));
    marker.style.left = (session.x + .5) / canvas.width * 100 + "%";
    marker.style.top = (session.y + .5) / canvas.height * 100 + "%";
    marker.hidden = false;
    const [red, green, blue] = context.getImageData(session.x, session.y, 1, 1).data;
    const colour = "#" + [red, green, blue].map(channel => channel.toString(16).padStart(2, "0")).join("");
    showColour(colour);
  }

  function close() {
    const {opener, screen: screenRequest} = session;
    session = undefined;
    screenRequest?.abort();
    dialog.close();
    canvas.width = canvas.height = 1;
    opener.focus({preventScroll: true});
  }

  function apply() {
    const {colour, onApply} = session;
    close();
    onApply(colour);
  }

  canvas.addEventListener("click", event => {
    const bounds = canvas.getBoundingClientRect();
    move(Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width),
      Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height));
  });
  canvas.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      apply();
      return;
    }
    const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? Math.max(10, Math.round(Math.max(canvas.width, canvas.height) / 20)) : 1;
    move(session.x + step * direction[0], session.y + step * direction[1]);
  });
  dialog.querySelector("[data-sample-apply]").addEventListener("click", apply);
  dialog.querySelector("[data-sample-cancel]").addEventListener("click", close);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  });
  screen.addEventListener("click", async () => {
    const active = session;
    active.screen = new AbortController();
    screen.disabled = true;
    error.textContent = "";
    try {
      const {sRGBHex} = await new window.EyeDropper().open({signal: active.screen.signal});
      if (session === active && dialog.open) {
        marker.hidden = true;
        showColour(sRGBHex);
      }
    } catch (reason) {
      if (session === active && dialog.open && reason.name !== "AbortError") error.textContent = screenUnavailable();
    } finally {
      if (session === active) screen.disabled = false;
    }
  });
  return function open(image, opener, onApply) {
    session = {opener, onApply};
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    surface.style.setProperty("--sample-width", canvas.width + "px");
    surface.style.setProperty("--sample-aspect", canvas.width / canvas.height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    move(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2));
    error.textContent = "";
    screen.hidden = typeof window.EyeDropper !== "function";
    screen.disabled = false;
    dialog.showModal();
    canvas.focus({preventScroll: true});
  };
}
