// Draw predecoded video frames without seeking a video on every scroll tick.
window.createApnaFrameSequence = function ({ folder, context, onReady }) {
  const sheets = new Map();
  const decoded = new WeakSet();
  let failed = !context, last = -1;
  const totalFrames = 240, framesPerSheet = 8, sheetCount = 30;
  function load(index) {
    if (failed || index < 0 || index >= sheetCount || sheets.has(index)) return sheets.get(index);
    const image = new Image();
    image.decoding = 'async';
    image.onload = async () => {
      try { if (image.decode) await image.decode(); decoded.add(image); }
      catch { failed = true; }
      onReady();
    };
    image.onerror = () => { failed = true; onReady(); };
    sheets.set(index, image);
    image.src = folder + '/sheet-' + String(index + 1).padStart(2, '0') + '.jpg';
    return image;
  }
  function draw(time, forward = true) {
    if (failed) return false;
    const index = Math.max(0, Math.min(totalFrames - 1, Math.round(time * 24)));
    const sheet = Math.floor(index / framesPerSheet);
    for (const key of sheets.keys()) if (Math.abs(key - sheet) > 1) sheets.delete(key);
    const image = load(sheet);
    load(sheet + (forward ? 1 : -1));
    if (!image || !decoded.has(image)) return false;
    if (index !== last) {
      const tile = index % framesPerSheet;
      const w = image.naturalWidth / 4, h = image.naturalHeight / 2;
      const canvas = context.canvas;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      context.drawImage(image, (tile % 4) * w, Math.floor(tile / 4) * h, w, h, 0, 0, w, h);
      last = index;
    }
    return true;
  }
  load(0); load(1);
  return { draw, get failed() { return failed; } };
};
