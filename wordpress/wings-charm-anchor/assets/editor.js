/* global wp */
(() => {
  const root = document.getElementById("wings-charm-anchor");
  if (!root) return;
  const config = JSON.parse(root.dataset.config);
  const $ = (selector) => root.querySelector(selector);
  const button = (action) => $(`[data-action="${action}"]`);
  const stage = $(".wings-anchor-stage");
  const canvas = $("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const picker = $("#wings-anchor-product");
  const search = $("#wings-anchor-search");
  const file = $('input[type="file"]');
  const status = $("[data-status]");
  const size = config.size;
  const defaultAnchor = config.designerAnchor;
  const scaleInput = $("#wings-anchor-scale");
  const defaultScale = config.scale.default;
  const targetX = (defaultAnchor.x / 100) * size;
  const targetY = (defaultAnchor.y / 100) * size;
  scaleInput.min = config.scale.min;
  scaleInput.max = config.scale.max;
  canvas.width = canvas.height = size;

  let selected = null;
  let anchor = { ...defaultAnchor };
  let scale = defaultScale;
  let bounds = null;
  let resizing = false;
  let history = [];
  let pixelsChanged = false;
  let loading = 0;
  let busy = false;
  let tool = "move";
  let pointer = null;

  function report(message, error = false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function render() {
    const fitted = fitScale(anchor);
    const width = 68 * fitted;
    canvas.style.width = `${width}%`;
    canvas.style.left = `${50 - (anchor.x * width) / 100}%`;
    canvas.style.top = `${50 - (anchor.y * width) / 100}%`;
    const visibleSize = `${Math.round(fitted * 100)}%`;
    scaleInput.value = scale;
    scaleInput.setAttribute("aria-valuetext", visibleSize);
    scaleInput.disabled = busy || canvas.hidden;
    $("[data-scale-value]").textContent = visibleSize;
    $("#wings-anchor-scale-limit").hidden =
      canvas.hidden || visibleSize === `${scale}%`;
    stage.dataset.tool = tool;
    $("[data-tool-help]").textContent = {
      move: "Drag the charm so its loop meets the center point.",
      remove:
        "Click a connected area of background color. Adjust tolerance for shadows or color variation.",
      erase: "Brush over any background that remains.",
    }[tool];
    for (const field of root.querySelectorAll("[data-for-tool]")) {
      field.hidden = field.dataset.forTool !== tool;
    }
    picker.disabled = search.disabled = busy || !config.charms.length;
    for (const action of ["media", "file", "reset"]) {
      button(action).disabled = busy || !selected;
    }
    button("undo").disabled = busy || !history.length;
    button("save").disabled = busy || canvas.hidden;
  }

  function list() {
    const query = search.value.trim().toLowerCase();
    const rows = config.charms.filter(({ id, name }) =>
      `${name} ${id}`.toLowerCase().includes(query),
    );
    const options = rows.map(
      ({ name, id, media }) =>
        new Option(`${name} (#${id})${media ? " · Saved" : ""}`, id),
    );
    if (selected && !rows.includes(selected)) {
      options.unshift(
        new Option(`${selected.name} (#${selected.id})`, selected.id),
      );
    }
    picker.replaceChildren(...options);
    if (selected) picker.value = selected.id;
  }

  function loadImage(url, position, changed, newScale = defaultScale) {
    const request = ++loading;
    pointer = null;
    history = [];
    anchor = { ...position };
    scale = newScale;
    bounds = null;
    resizing = false;
    pixelsChanged = changed;
    canvas.hidden = true;
    render();
    if (!url) {
      report(
        selected
          ? "Choose an image for this charm."
          : "No published charms found in the WooCommerce Charms category.",
      );
      return Promise.resolve();
    }
    report("Loading image…");
    const image = new Image();
    if (
      new URL(url, location.href).origin !== location.origin &&
      !url.startsWith("blob:")
    ) {
      image.crossOrigin = "anonymous";
    }
    image.src = url;
    return image
      .decode()
      .then(() => {
        if (request !== loading) return;
        const ratio = size / Math.max(image.naturalWidth, image.naturalHeight);
        const width = Math.round(image.naturalWidth * ratio);
        const height = Math.round(image.naturalHeight * ratio);
        context.clearRect(0, 0, size, size);
        context.drawImage(
          image,
          (size - width) / 2,
          (size - height) / 2,
          width,
          height,
        );
        bounds = artworkBounds();
        canvas.hidden = false;
        report(
          selected.media && !changed ? "Saved WebP and anchor loaded." : "",
        );
      })
      .catch(() => {
        if (request === loading)
          report(
            "This image could not be opened. Try choosing a local file.",
            true,
          );
      })
      .finally(() => {
        if (request === loading) render();
      });
  }

  function openCharm(id) {
    selected = config.charms.find((item) => item.id === id) || null;
    loadImage(
      selected?.image,
      selected?.attachment || defaultAnchor,
      false,
      selected?.scale,
    );
  }

  function remember(image = null) {
    history.push({ anchor: { ...anchor }, scale, image, pixelsChanged });
    if (history.length > 24) history.shift();
    while (history.filter((step) => step.image).length > 5) {
      history.splice(0, history.findIndex((step) => step.image) + 1);
    }
  }

  function markEdited() {
    report("Unsaved changes.");
    render();
  }

  function move(x, y) {
    anchor = {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    };
    markEdited();
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * size,
      y: ((event.clientY - rect.top) / rect.height) * size,
    };
  }

  function removeColor({ x, y }) {
    const image = context.getImageData(0, 0, size, size);
    const source = image.data;
    const start = Math.floor(y) * size + Math.floor(x);
    if (!source[start * 4 + 3]) return;
    const result = new ImageData(new Uint8ClampedArray(source), size, size);
    const [red, green, blue] = source.subarray(start * 4, start * 4 + 3);
    const tolerance = Number($("[data-tolerance]").value);
    const limit = tolerance * tolerance;
    const queue = new Uint32Array(size * size);
    let end = 0;

    function visit(pixel) {
      const index = pixel * 4;
      if (!result.data[index + 3]) return;
      const difference =
        (source[index] - red) ** 2 +
        (source[index + 1] - green) ** 2 +
        (source[index + 2] - blue) ** 2;
      if (difference > limit) return;
      result.data[index + 3] = 0;
      queue[end++] = pixel;
    }

    visit(start);
    for (let index = 0; index < end; index++) {
      const pixel = queue[index];
      const column = pixel % size;
      if (column > 0) visit(pixel - 1);
      if (column < size - 1) visit(pixel + 1);
      if (pixel >= size) visit(pixel - size);
      if (pixel < size * (size - 1)) visit(pixel + size);
    }
    remember(image);
    context.putImageData(result, 0, 0);
    bounds = artworkBounds(result.data);
    pixelsChanged = true;
    markEdited();
  }

  function erase(from, to) {
    const width = Number($("[data-brush]").value);
    context.save();
    context.globalCompositeOperation = "destination-out";
    context.beginPath();
    if (from.x === to.x && from.y === to.y) {
      context.arc(to.x, to.y, width / 2, 0, 2 * Math.PI);
      context.fill();
    } else {
      context.lineWidth = width;
      context.lineCap = "round";
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
    context.restore();
    pixelsChanged = true;
    markEdited();
  }

  async function webp(source, quality) {
    const blob = await new Promise((resolve) =>
      source.toBlob(resolve, "image/webp", quality),
    );
    if (blob?.type !== "image/webp")
      throw new Error("This browser cannot export WebP.");
    return blob;
  }

  async function saveResponse(response) {
    if (response.status === 413)
      throw new Error("The WebP upload exceeds the server limit (HTTP 413). Ask your host to raise the upload limit.");
    if (response.redirected && new URL(response.url).pathname.endsWith("/wp-login.php"))
      throw new Error("Your WordPress session expired. Sign in again and refresh this editor.");
    const result = await response.json().catch(() => null);
    if (result?.success === false && typeof result.data?.message === "string")
      throw new Error(result.data.message);
    if (response.ok && result?.success === true && result.data?.attachment)
      return result.data;
    throw new Error(
      `WordPress returned an unexpected response (HTTP ${response.status}). Check the product before trying again.`,
    );
  }

  function artworkBounds(pixels = context.getImageData(0, 0, size, size).data) {
    let left = size,
      right = 0,
      top = size,
      bottom = 0;
    let transparent = false;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (pixels[(y * size + x) * 4 + 3] === 0) {
          transparent = true;
          continue;
        }
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
    return right && transparent ? { left, right, top, bottom } : null;
  }

  function fitScale(position) {
    const requested = scale / 100;
    if (!bounds) return requested;
    const { left, right, top, bottom } = bounds;
    const sourceX = (position.x / 100) * size;
    const sourceY = (position.y / 100) * size;
    return Math.min(
      requested,
      targetX / Math.max(1, sourceX - left),
      (size - targetX) / Math.max(1, right - sourceX),
      targetY / Math.max(1, sourceY - top),
      (size - targetY) / Math.max(1, bottom - sourceY),
    );
  }

  function alignedImage(position) {
    if (!bounds) {
      throw new Error(
        "Leave some visible artwork and clear the background before saving.",
      );
    }
    const fitted = fitScale(position);
    const output = document.createElement("canvas");
    output.width = output.height = size;
    const drawing = output.getContext("2d");
    drawing.imageSmoothingQuality = "high";
    drawing.drawImage(
      canvas,
      targetX - (position.x / 100) * size * fitted,
      targetY - (position.y / 100) * size * fitted,
      size * fitted,
      size * fitted,
    );
    return output;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (busy || pointer || event.button !== 0) return;
    event.preventDefault();
    stage.focus();
    const start = point(event);
    if (tool === "remove") {
      removeColor(start);
      return;
    }
    pointer = {
      id: event.pointerId,
      tool,
      x: event.clientX,
      y: event.clientY,
      anchor: { ...anchor },
      point: start,
      width: canvas.getBoundingClientRect().width,
    };
    canvas.setPointerCapture(event.pointerId);
    if (pointer.tool === "erase") {
      remember(context.getImageData(0, 0, size, size));
      erase(start, start);
    } else {
      remember();
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointer?.id !== event.pointerId) return;
    if (pointer.tool === "erase") {
      const next = point(event);
      erase(pointer.point, next);
      pointer.point = next;
    } else {
      move(
        pointer.anchor.x - ((event.clientX - pointer.x) / pointer.width) * 100,
        pointer.anchor.y - ((event.clientY - pointer.y) / pointer.width) * 100,
      );
    }
  });
  canvas.addEventListener("lostpointercapture", () => {
    if (pointer?.tool === "erase") {
      bounds = artworkBounds();
      render();
    }
    pointer = null;
  });

  scaleInput.addEventListener("input", () => {
    if (!resizing) remember();
    resizing = true;
    scale = Number(scaleInput.value);
    markEdited();
  });
  scaleInput.addEventListener("change", () => {
    resizing = false;
  });

  stage.addEventListener("keydown", (event) => {
    if (busy || canvas.hidden) return;
    const delta = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    remember();
    const step = event.shiftKey ? 1 : 0.1;
    move(anchor.x + delta[0] * step, anchor.y + delta[1] * step);
  });

  button("undo").addEventListener("click", () => {
    const previous = history.pop();
    if (!previous) return;
    anchor = previous.anchor;
    scale = previous.scale;
    pixelsChanged = previous.pixelsChanged;
    if (previous.image) {
      context.putImageData(previous.image, 0, 0);
      bounds = artworkBounds(previous.image.data);
    }
    markEdited();
  });
  button("reset").addEventListener("click", () => openCharm(selected.id));

  search.addEventListener("input", list);
  picker.addEventListener("change", () => openCharm(Number(picker.value)));
  root.addEventListener("change", (event) => {
    if (event.target.name !== "wings-anchor-tool") return;
    tool = event.target.value;
    render();
  });
  button("file").addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    if (!file.files[0]) return;
    const url = URL.createObjectURL(file.files[0]);
    loadImage(url, defaultAnchor, true).finally(() => URL.revokeObjectURL(url));
    file.value = "";
  });
  button("media").addEventListener("click", () => {
    const frame = wp.media({
      title: "Choose charm artwork",
      button: { text: "Use this image" },
      library: { type: "image" },
      multiple: false,
    });
    frame.on("select", () => {
      const image = frame.state().get("selection").first().toJSON();
      loadImage(image.url, defaultAnchor, true);
    });
    frame.open();
  });

  button("save").addEventListener("click", async () => {
    busy = true;
    report("Updating the product image…");
    render();
    try {
      const body = new FormData();
      body.set("nonce", config.nonce);
      body.set("product", selected.id);
      body.set("media", selected.media);
      body.set("featured", selected.featured);
      const x = anchor.x.toFixed(4);
      const y = anchor.y.toFixed(4);
      body.set("x", x);
      body.set("y", y);
      body.set("scale", scale);
      const newArtwork = pixelsChanged || !selected.media;
      const images = [];
      if (
        newArtwork ||
        !selected.featured ||
        Number(x) !== selected.attachment.x ||
        Number(y) !== selected.attachment.y ||
        scale !== selected.scale
      ) {
        images.push({
          field: "product_image",
          canvas: alignedImage({ x: Number(x), y: Number(y) }),
          filename: `charm-${selected.id}-aligned.webp`,
        });
      }
      if (newArtwork)
        images.push({
          field: "artwork",
          canvas,
          filename: `charm-${selected.id}-source.webp`,
        });
      for (const image of images) {
        image.blob = await webp(image.canvas, 1);
        body.set(image.field, image.blob, image.filename);
      }
      let response = await fetch(config.url, { method: "POST", body });
      // Only retry a request the server rejected for its size.
      if (response.status === 413 && images.length) {
        let reduced = false;
        for (const image of images) {
          const compressed = await webp(image.canvas, 0.9);
          if (compressed.size < image.blob.size) {
            body.set(image.field, compressed, image.filename);
            reduced = true;
          }
        }
        if (reduced) response = await fetch(config.url, { method: "POST", body });
      }
      Object.assign(selected, await saveResponse(response));
      anchor = { ...selected.attachment };
      scale = selected.scale;
      history = [];
      pixelsChanged = false;
      list();
      report("Saved. The WooCommerce product image was updated.");
    } catch (error) {
      report(error.message, true);
    } finally {
      busy = false;
      render();
    }
  });

  openCharm(config.charms[0]?.id);
  list();
})();
