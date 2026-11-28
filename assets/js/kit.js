/* ==========================================================================
   noClue — Reality Check
   Attendee kit: draws the card in the browser and copies the post text.
   No uploads, no storage, no network calls after the assets load.
   ========================================================================== */

(() => {
  "use strict";

  const canvas = document.getElementById("kitCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const INK = "#0b0b0b";
  const PAPER = "#f4f1e7";
  const BLUE = "#0447ff";
  const ORANGE = "#ff5a1f";
  const MUTED = "#625d52";

  const CITIES = {
    delhi: {
      name: "Delhi",
      short: "DEL",
      date: "29 Nov 2026",
      capDate: "29 NOV 2026",
      theme: "Pilot to Product",
      capTheme: "PILOT TO PRODUCT",
      seed: 11,
    },
    bangalore: {
      name: "Bangalore",
      short: "BLR",
      date: "6 Dec 2026",
      capDate: "6 DEC 2026",
      theme: "Shipped Live",
      capTheme: "SHIPPED LIVE",
      seed: 29,
    },
    pune: {
      name: "Pune",
      short: "PUN",
      date: "4 Dec 2026",
      capDate: "4 DEC 2026",
      theme: "Breaking Point",
      capTheme: "BREAKING POINT",
      seed: 43,
    },
  };

  const SIZES = {
    square: { w: 1080, h: 1080, label: "Feed", dims: "1080 × 1080", file: "feed" },
    story: { w: 1080, h: 1920, label: "Story", dims: "1080 × 1920", file: "story" },
    wide: { w: 1200, h: 675, label: "Wide", dims: "1200 × 675", file: "wide" },
  };

  const state = {
    city: "delhi",
    size: "square",
    name: "",
    role: "",
    photo: null,
    focus: { x: 0.5, y: 0.5 },
  };

  const imgs = { white: null, grain: null };
  let photoUrl = "";

  /* ---------------------------------------------------------------- helpers */
  const display = (size) => `900 ${size}px Archivo, Helvetica, Arial, sans-serif`;
  const mono = (size, weight = 500) => `${weight} ${size}px "JetBrains Mono", monospace`;

  function trackedWidth(c, text, spacing) {
    let width = 0;
    for (const ch of text) width += c.measureText(ch).width + spacing;
    return Math.max(0, width - spacing);
  }

  function drawTracked(c, text, x, y, spacing, align = "left") {
    const width = trackedWidth(c, text, spacing);
    let cursor = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
    for (const ch of text) {
      c.fillText(ch, cursor, y);
      cursor += c.measureText(ch).width + spacing;
    }
    return width;
  }

  function monoText(c, text, x, y, size, color, tracking = 0.12, align = "left", alpha = 1) {
    c.save();
    c.font = mono(size);
    c.fillStyle = color;
    c.globalAlpha = alpha;
    drawTracked(c, text, x, y, tracking * size, align);
    c.restore();
  }

  function fitSize(c, text, maxWidth, start, min, fontFor, tracking = 0) {
    let size = start;
    while (size > min) {
      c.font = fontFor(size);
      if (trackedWidth(c, text, -size * tracking) <= maxWidth) return size;
      size -= 2;
    }
    return min;
  }

  function wrapText(c, text, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (c.measureText(test).width <= maxWidth || !line) {
        line = test;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawBlock(c, text, x, baseline, maxWidth, maxLines, start, min, color) {
    let size = start;
    let lines = [];
    for (; size >= min; size -= 2) {
      c.font = display(size);
      lines = wrapText(c, text, maxWidth);
      if (lines.length <= maxLines) break;
    }
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,.;:]+$/, "") + "…";
    }
    const lineHeight = size * 0.94;
    c.fillStyle = color;
    lines.forEach((line, index) => c.fillText(line, x, baseline + index * lineHeight));
    return baseline + lines.length * lineHeight;
  }

  function drawLogo(c, img, x, y, height) {
    if (!img) return;
    const width = (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
    c.drawImage(img, x, y, height * width, height);
  }

  function mulberry32(seed) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ photo */
  function drawPhoto(c, img, x, y, w, h, focus) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const target = w / h;
    const source = iw / ih;
    let sw;
    let sh;
    let sx;
    let sy;

    if (source > target) {
      sh = ih;
      sw = ih * target;
      sx = (iw - sw) * focus.x;
      sy = 0;
    } else {
      sw = iw;
      sh = iw / target;
      sx = 0;
      sy = (ih - sh) * focus.y;
    }

    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = INK;
    c.fillRect(x, y, w, h);

    if ("filter" in c) c.filter = "grayscale(1) contrast(1.08)";
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    if ("filter" in c) c.filter = "none";

    c.globalCompositeOperation = "color";
    c.globalAlpha = 0.92;
    c.fillStyle = BLUE;
    c.fillRect(x, y, w, h);

    c.globalCompositeOperation = "multiply";
    c.globalAlpha = 0.14;
    c.fillStyle = INK;
    c.fillRect(x, y, w, h);

    c.globalCompositeOperation = "screen";
    c.globalAlpha = 0.08;
    c.fillStyle = PAPER;
    c.fillRect(x, y, w, h);
    c.restore();
  }

  /* ------------------------------------------------------------ brand panel */
  function drawBrandPanel(c, x, y, w, h, city) {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = INK;
    c.fillRect(x, y, w, h);

    const rnd = mulberry32(city.seed);
    const step = Math.max(10, Math.round(w / 19));
    for (let yy = y + step; yy < y + h - step; yy += step) {
      for (let xx = x + step; xx < x + w - step; xx += step) {
        const r = rnd();
        if (r > 0.965) {
          c.fillStyle = BLUE;
          c.fillRect(xx, yy, step * 0.62, step * 0.62);
        } else if (r > 0.93) {
          c.fillStyle = ORANGE;
          c.fillRect(xx, yy, step * 0.44, step * 0.44);
        } else if (r > 0.6) {
          c.fillStyle = "rgba(244,241,231,.15)";
          c.fillRect(xx, yy, step * 0.18, step * 0.18);
        }
      }
    }

    // Ghost city code, so a card without a photo still belongs to a room.
    const ghost = fitSize(
      c,
      city.short,
      w * 0.74,
      Math.round(w * 0.46),
      40,
      (size) => display(size),
      0.04
    );
    c.save();
    c.font = display(ghost);
    c.fillStyle = "rgba(244,241,231,.13)";
    c.globalAlpha = 1;
    drawTracked(c, city.short, x + w / 2, y + h * 0.4, -ghost * 0.04, "center");
    c.restore();

    const logoHeight = Math.max(30, Math.round(w * 0.16));
    const logoX = x + Math.round(w * 0.1);
    const logoY = y + h - Math.round(h * 0.07) - logoHeight;
    drawLogo(c, imgs.white, logoX, logoY, logoHeight);
    monoText(
      c,
      "REALITY CHECK / 2026",
      logoX,
      logoY - Math.round(logoHeight * 0.8),
      Math.max(11, Math.round(w * 0.03)),
      PAPER,
      0.16,
      "left",
      0.6
    );
    c.restore();
  }

  /* ------------------------------------------------------------------ grain */
  function drawGrain(c, w, h) {
    if (!imgs.grain) return;
    const pattern = c.createPattern(imgs.grain, "repeat");
    if (!pattern) return;
    c.save();
    c.globalAlpha = 0.1;
    c.globalCompositeOperation = "multiply";
    c.fillStyle = pattern;
    c.fillRect(0, 0, w, h);
    c.restore();
  }

  /* -------------------------------------------------------------- placeholders */
  function dashedName(c, x, y, w, h) {
    c.save();
    c.setLineDash([9, 9]);
    c.lineWidth = 2;
    c.strokeStyle = "rgba(11,11,11,.3)";
    c.strokeRect(x, y, w, h);
    c.setLineDash([]);
    c.font = mono(19, 600);
    c.fillStyle = "rgba(11,11,11,.4)";
    drawTracked(c, "YOUR NAME", x + 18, y + h / 2 + 7, 3.4);
    c.restore();
  }

  /* ----------------------------------------------------------------- layouts */
  function drawSquare(c, city, preview) {
    const W = 1080;
    const H = 1080;
    const PAD = 56;
    const BAR = 96;

    c.fillStyle = INK;
    c.fillRect(0, 0, W, BAR);
    drawLogo(c, imgs.white, PAD, (BAR - 34) / 2, 34);
    monoText(c, "ATTENDEE PASS", W - PAD, 57, 18, PAPER, 0.18, "right", 0.78);

    const panelX = 636;
    const panelY = BAR;
    const panelW = W - panelX;
    const panelH = H - BAR;
    if (state.photo) drawPhoto(c, state.photo, panelX, panelY, panelW, panelH, state.focus);
    else drawBrandPanel(c, panelX, panelY, panelW, panelH, city);
    c.fillStyle = INK;
    c.fillRect(panelX - 2, panelY, 2, panelH);

    const x = PAD;
    const maxW = panelX - PAD - 36;

    monoText(c, "REALITY CHECK / " + city.name.toUpperCase(), x, 174, 18, BLUE, 0.16);

    const citySize = fitSize(
      c,
      city.name.toUpperCase(),
      maxW,
      224,
      88,
      (size) => display(size),
      0.035
    );
    c.font = display(citySize);
    c.fillStyle = INK;
    drawTracked(c, city.name.toUpperCase(), x, 394, -citySize * 0.035);

    monoText(c, city.capTheme, x, 442, 21, INK, 0.15, "left", 0.76);

    c.fillStyle = INK;
    c.fillRect(x, 480, maxW, 2);

    let cursor = 690;
    if (state.name) {
      cursor = drawBlock(c, state.name, x, cursor, maxW, 2, 86, 42, INK);
    } else if (preview) {
      dashedName(c, x, 616, Math.min(maxW, 460), 96);
      cursor = 712;
    }

    if (state.role) {
      c.save();
      c.font = mono(21);
      c.fillStyle = MUTED;
      const lines = wrapText(c, state.role, maxW);
      lines.slice(0, 2).forEach((line, index) => c.fillText(line, x, cursor + 16 + index * 28));
      c.restore();
    }

    c.fillStyle = INK;
    c.fillRect(x, 900, maxW, 2);
    c.font = display(40);
    c.fillStyle = INK;
    c.fillText(city.capDate, x, 958);
    monoText(c, "BUILDWITHNOCLUE.DEV", x + maxW, 956, 15, BLUE, 0.1, "right");
    monoText(c, "LESS TALK. MORE BUILD.", x, 998, 14, MUTED, 0.16);
  }

  function drawStory(c, city, preview) {
    const W = 1080;
    const PAD = 64;
    const panelX = PAD;
    const panelY = 240;
    const panelW = W - PAD * 2;
    const panelH = 680;

    if (state.photo) drawPhoto(c, state.photo, panelX, panelY, panelW, panelH, state.focus);
    else drawBrandPanel(c, panelX, panelY, panelW, panelH, city);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(panelX, panelY, panelW, panelH);

    const x = PAD;
    const maxW = W - PAD * 2;

    monoText(c, "REALITY CHECK / " + city.name.toUpperCase(), x, 1002, 20, BLUE, 0.16);

    const citySize = fitSize(
      c,
      city.name.toUpperCase(),
      maxW,
      190,
      80,
      (size) => display(size),
      0.035
    );
    c.font = display(citySize);
    c.fillStyle = INK;
    drawTracked(c, city.name.toUpperCase(), x, 1152, -citySize * 0.035);

    monoText(c, city.capTheme, x, 1200, 23, INK, 0.15, "left", 0.76);

    c.fillStyle = INK;
    c.fillRect(x, 1238, maxW, 2);

    let cursor = 1362;
    if (state.name) {
      cursor = drawBlock(c, state.name, x, cursor, maxW, 2, 92, 44, INK);
    } else if (preview) {
      dashedName(c, x, 1292, Math.min(maxW, 520), 104);
      cursor = 1390;
    }

    if (state.role) {
      c.save();
      c.font = mono(23);
      c.fillStyle = MUTED;
      const lines = wrapText(c, state.role, maxW);
      lines.slice(0, 2).forEach((line, index) => c.fillText(line, x, cursor + 18 + index * 31));
      c.restore();
    }

    c.fillStyle = INK;
    c.fillRect(x, 1582, maxW, 2);
    c.font = display(40);
    c.fillStyle = INK;
    c.fillText(city.capDate, x, 1640);
    monoText(c, "BUILDWITHNOCLUE.DEV", x + maxW, 1638, 16, BLUE, 0.1, "right");
  }

  function drawWide(c, city, preview) {
    const W = 1200;
    const H = 675;
    const PAD = 48;
    const BAR = 78;

    c.fillStyle = INK;
    c.fillRect(0, 0, W, BAR);
    drawLogo(c, imgs.white, PAD, (BAR - 28) / 2, 28);
    monoText(c, "ATTENDEE PASS", W - PAD, 47, 15, PAPER, 0.18, "right", 0.78);

    const panelX = 684;
    const panelY = BAR;
    const panelW = W - panelX;
    const panelH = H - BAR;
    if (state.photo) drawPhoto(c, state.photo, panelX, panelY, panelW, panelH, state.focus);
    else drawBrandPanel(c, panelX, panelY, panelW, panelH, city);
    c.fillStyle = INK;
    c.fillRect(panelX - 2, panelY, 2, panelH);

    const x = PAD;
    const maxW = panelX - PAD - 30;

    monoText(c, "REALITY CHECK / " + city.name.toUpperCase(), x, 130, 15, BLUE, 0.16);

    const citySize = fitSize(
      c,
      city.name.toUpperCase(),
      maxW,
      150,
      64,
      (size) => display(size),
      0.035
    );
    c.font = display(citySize);
    c.fillStyle = INK;
    drawTracked(c, city.name.toUpperCase(), x, 272, -citySize * 0.035);

    monoText(c, city.capTheme, x, 306, 16, INK, 0.15, "left", 0.76);

    c.fillStyle = INK;
    c.fillRect(x, 334, maxW, 2);

    let cursor = 420;
    if (state.name) {
      cursor = drawBlock(c, state.name, x, cursor, maxW, 2, 52, 30, INK);
    } else if (preview) {
      dashedName(c, x, 382, Math.min(maxW, 330), 62);
      cursor = 432;
    }

    if (state.role) {
      c.save();
      c.font = mono(16);
      c.fillStyle = MUTED;
      const lines = wrapText(c, state.role, maxW);
      lines.slice(0, 1).forEach((line) => c.fillText(line, x, cursor + 14));
      c.restore();
    }

    c.fillStyle = INK;
    c.fillRect(x, 556, maxW, 2);
    c.font = display(30);
    c.fillStyle = INK;
    c.fillText(city.capDate, x, 606);
    monoText(c, "BUILDWITHNOCLUE.DEV", x + maxW, 604, 12, BLUE, 0.1, "right");
  }

  /* ------------------------------------------------------------------ render */
  function drawCard(c, sizeKey, preview) {
    const size = SIZES[sizeKey];
    const city = CITIES[state.city];
    c.save();
    c.textBaseline = "alphabetic";
    c.fillStyle = PAPER;
    c.fillRect(0, 0, size.w, size.h);
    if (sizeKey === "square") drawSquare(c, city, preview);
    else if (sizeKey === "story") drawStory(c, city, preview);
    else drawWide(c, city, preview);
    drawGrain(c, size.w, size.h);
    c.restore();
  }

  let frame = 0;

  function paint() {
    const size = SIZES[state.size];
    if (canvas.width !== size.w || canvas.height !== size.h) {
      canvas.width = size.w;
      canvas.height = size.h;
    }
    drawCard(ctx, state.size, true);
    canvas.setAttribute(
      "aria-label",
      `Attendee card preview: ${CITIES[state.city].name}, ${CITIES[state.city].date}` +
        (state.name ? `, ${state.name}` : "")
    );
  }

  function render() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  }

  function renderNow() {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    paint();
  }

  /* ---------------------------------------------------------------- statuses */
  const statusEl = document.getElementById("kitStatus");
  let statusTimer = 0;
  function setStatus(text, hold = 3200) {
    if (!statusEl) return;
    statusEl.textContent = text;
    window.clearTimeout(statusTimer);
    if (text) statusTimer = window.setTimeout(() => (statusEl.textContent = ""), hold);
  }

  /* ------------------------------------------------------------------- copy */
  function copyText(text) {
    return new Promise((resolve, reject) => {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(resolve, () => fallbackCopy(text, resolve, reject));
      } else {
        fallbackCopy(text, resolve, reject);
      }
    });
  }

  function fallbackCopy(text, resolve, reject) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    try {
      document.execCommand("copy") ? resolve() : reject(new Error("copy blocked"));
    } catch (error) {
      reject(error);
    }
    field.remove();
  }

  /* --------------------------------------------------------------- templates */
  const TEMPLATES = {
    before: (city) =>
      `I'm going to Reality Check ${city.name} on ${city.date}. A room for the people who have to make AI work in the real world. buildwithnoclue.dev`,
    day: (city) =>
      `At Reality Check ${city.name} today. ${city.theme}. Less talk, more build. buildwithnoclue.dev`,
    after: (city) =>
      `Reality Check ${city.name} is done. Less talk, more build is easy to say and hard to do. buildwithnoclue.dev`,
  };

  function updateTemplates(force) {
    Object.keys(TEMPLATES).forEach((key) => {
      const field = document.querySelector(`[data-moment="${key}"]`);
      if (!field) return;
      if (!force && field.dataset.dirty === "1") return;
      field.value = TEMPLATES[key](CITIES[state.city]);
    });
  }

  /* ---------------------------------------------------------------- download */
  function download(sizeKey) {
    return new Promise((resolve) => {
      const size = SIZES[sizeKey];
      const off = document.createElement("canvas");
      off.width = size.w;
      off.height = size.h;
      const c = off.getContext("2d");
      if (!c) return resolve(false);
      drawCard(c, sizeKey, false);
      off.toBlob(
        (blob) => {
          if (!blob) return resolve(false);
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `reality-check-${state.city}-${size.file}.png`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
          resolve(true);
        },
        "image/png",
        1
      );
    });
  }

  /* ------------------------------------------------------------------- photo */
  const photoInput = document.getElementById("kitPhoto");
  const photoName = document.getElementById("kitPhotoName");
  const photoRemove = document.getElementById("kitPhotoRemove");
  const cropRow = document.getElementById("kitCropRow");
  const hintDefault = photoName ? photoName.textContent : "";

  function normalizeImage(img) {
    const max = 1800;
    const longest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (longest <= max) return img;
    const scale = max / longest;
    const scaled = document.createElement("canvas");
    scaled.width = Math.round((img.naturalWidth || img.width) * scale);
    scaled.height = Math.round((img.naturalHeight || img.height) * scale);
    const scaledCtx = scaled.getContext("2d");
    if (scaledCtx) scaledCtx.drawImage(img, 0, 0, scaled.width, scaled.height);
    return scaled;
  }

  function setPhoto(img, label) {
    state.photo = normalizeImage(img);
    if (photoName) photoName.textContent = label || "Photo added. It stays on this device.";
    if (photoRemove) photoRemove.hidden = false;
    if (cropRow) cropRow.hidden = false;
    render();
  }

  function clearPhoto() {
    if (photoUrl) {
      URL.revokeObjectURL(photoUrl);
      photoUrl = "";
    }
    state.photo = null;
    if (photoInput) photoInput.value = "";
    if (photoName) photoName.textContent = hintDefault;
    if (photoRemove) photoRemove.hidden = true;
    if (cropRow) cropRow.hidden = true;
    render();
  }

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) {
        setStatus("That file is not an image.");
        return;
      }
      if (file.size > 18 * 1024 * 1024) {
        setStatus("That photo is too large. Try one under 18 MB.");
        return;
      }
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      photoUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        setPhoto(img, file.name.length > 42 ? file.name.slice(0, 39) + "…" : file.name);
        setStatus("Photo added. It never leaves this device.");
      };
      img.onerror = () => setStatus("That photo could not be read. Try a PNG or JPEG.");
      img.src = photoUrl;
    });
  }

  if (photoRemove) photoRemove.addEventListener("click", clearPhoto);

  $$(".kit-focus button").forEach((button) => {
    button.addEventListener("click", () => {
      const parts = (button.dataset.focus || "0.5,0.5").split(",");
      state.focus = { x: Number(parts[0]), y: Number(parts[1]) };
      $$(".kit-focus button").forEach((other) =>
        other.setAttribute("aria-pressed", String(other === button))
      );
      render();
    });
  });

  /* ------------------------------------------------------------- persistence */
  let saveTimer = 0;
  function save() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          "rc-kit-v1",
          JSON.stringify({ city: state.city, name: state.name, role: state.role })
        );
      } catch (error) {
        /* private mode */
      }
    }, 400);
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem("rc-kit-v1") || "null");
      if (!saved) return;
      if (CITIES[saved.city]) state.city = saved.city;
      if (typeof saved.name === "string") state.name = saved.name;
      if (typeof saved.role === "string") state.role = saved.role;
    } catch (error) {
      /* ignore */
    }
  }

  /* --------------------------------------------------------------- wiring up */
  function wire() {
    const nameInput = document.getElementById("kitName");
    const roleInput = document.getElementById("kitRole");

    if (nameInput) {
      nameInput.value = state.name;
      nameInput.addEventListener("input", () => {
        state.name = nameInput.value.slice(0, 40);
        render();
        save();
      });
    }

    if (roleInput) {
      roleInput.value = state.role;
      roleInput.addEventListener("input", () => {
        state.role = roleInput.value.slice(0, 48);
        render();
        save();
      });
    }

    $$('input[name="city"]').forEach((radio) => {
      radio.checked = radio.value === state.city;
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        state.city = radio.value;
        updateTemplates(false);
        render();
        save();
      });
    });

    $$('input[name="size"]').forEach((radio) => {
      radio.checked = radio.value === state.size;
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        state.size = radio.value;
        const dims = document.getElementById("kitDims");
        if (dims) dims.textContent = SIZES[state.size].dims;
        render();
      });
    });

    $$(".kit-copy").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.copy;
        const field = document.querySelector(`[data-moment="${key}"]`);
        if (!field) return;
        copyText(field.value).then(
          () => {
            button.textContent = "Copied";
            button.classList.add("is-done");
            setStatus("Post text copied to the clipboard.");
            window.setTimeout(() => {
              button.textContent = "Copy";
              button.classList.remove("is-done");
            }, 2200);
          },
          () => setStatus("Copy was blocked. Select the text and copy it manually.")
        );
      });
    });

    $$("[data-moment]").forEach((field) => {
      field.addEventListener("input", () => {
        field.dataset.dirty = "1";
      });
    });

    function needsName() {
      if (state.name.trim()) return false;
      const field = document.getElementById("kitName");
      if (field) field.focus();
      setStatus("Add your name first, then download.");
      return true;
    }

    const downloadBtn = document.getElementById("kitDownload");
    if (downloadBtn) {
      downloadBtn.addEventListener("click", async () => {
        if (needsName()) return;
        setStatus("Making the PNG…", 60000);
        const ok = await download(state.size);
        setStatus(ok ? "Downloaded. Check your downloads folder." : "The PNG could not be made. Try a smaller photo.");
      });
    }

    const allBtn = document.getElementById("kitDownloadAll");
    if (allBtn) {
      allBtn.addEventListener("click", async () => {
        if (needsName()) return;
        setStatus("Making three files…", 60000);
        let done = 0;
        for (const key of ["square", "story", "wide"]) {
          const ok = await download(key);
          if (ok) done += 1;
          await new Promise((resolve) => window.setTimeout(resolve, 500));
        }
        setStatus(
          done === 3
            ? "Three files downloaded. Your browser may ask to allow multiple downloads."
            : "Some files could not be made. Try each size on its own.",
          6000
        );
      });
    }
  }

  /* -------------------------------------------------------------------- boot */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(src));
      img.src = src;
    });
  }

  async function fontsReady() {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load("900 100px Archivo"),
        document.fonts.load("500 40px \"JetBrains Mono\""),
        document.fonts.load("600 40px \"JetBrains Mono\""),
      ]);
      await document.fonts.ready;
    } catch (error) {
      /* draw with the fallback */
    }
  }

  async function boot() {
    restore();
    wire();
    updateTemplates(true);
    if (document.getElementById("kitDims")) {
      document.getElementById("kitDims").textContent = SIZES[state.size].dims;
    }

    const [white, grain] = await Promise.allSettled([
      loadImage("assets/img/brand/noclue-white.png"),
      loadImage("assets/img/grain.webp"),
    ]);
    imgs.white = white.status === "fulfilled" ? white.value : null;
    imgs.grain = grain.status === "fulfilled" ? grain.value : null;

    await fontsReady();
    renderNow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
