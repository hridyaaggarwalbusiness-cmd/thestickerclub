// Keep the original image intact when displaying a cutout on another surface.
export function placementMask(image) {
  const scale = Math.min(
    1,
    900 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.max(
    1,
    Math.round(image.naturalWidth * scale),
  ));
  const h = (canvas.height = Math.max(
    1,
    Math.round(image.naturalHeight * scale),
  ));
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  const { data } = pixels;
  // Respect artwork that already has transparent corners.
  if ([0, w - 1, w * (h - 1), w * h - 1].every((i) => data[4 * i + 3] === 0))
    return "none";

  // Expand the printed outline slightly to close small gaps in the cut line.
  const solid = new Uint8Array(w * h);
  const radius = Math.max(1, Math.round(Math.min(w, h) / 120));
  for (let i = 0; i < solid.length; i++) {
    const p = i * 4;
    if (data[p + 3] < 128 || Math.min(data[p], data[p + 1], data[p + 2]) > 245)
      continue;
    const x = i % w;
    solid.fill(1, i - Math.min(radius, x), i + Math.min(radius, w - 1 - x) + 1);
  }
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < solid.length; i++)
    if (solid[i])
      for (let j = i - radius * w; j <= i + radius * w; j += w)
        if (j >= 0 && j < mask.length) mask[j] = 1;

  // Flood only the outside paper. White lettering and enclosed areas stay opaque.
  const queue = new Uint32Array(mask.length);
  let end = 0;
  function visit(i) {
    if (mask[i] === 0) {
      mask[i] = 2;
      queue[end++] = i;
    }
  }
  for (let x = 0; x < w; x++) {
    visit(x);
    visit(w * (h - 1) + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  for (let k = 0; k < end; k++) {
    const i = queue[k];
    if (i % w) visit(i - 1);
    if (i % w !== w - 1) visit(i + 1);
    visit(i - w);
    visit(i + w);
  }
  if (end === mask.length || !end) return "none";
  for (let i = 0; i < mask.length; i++) {
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = 0;
    data[4 * i + 3] = mask[i] === 2 ? 0 : 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return 'url("' + canvas.toDataURL() + '") center / contain no-repeat';
}
