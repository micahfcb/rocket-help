/**
 * The three baked pictures of the effects. They are inside the script file, so they cannot fail to arrive.
 * They hold data, not colours. The bakes are in ./bake.
 */
import {
  Data3DTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, RGBAFormat, ClampToEdgeWrapping,
} from "three";
import flameFile from "./maps/flame.webp?inline";
import noiseFile from "./maps/noise.webp?inline";
import spriteFile from "./maps/sprites.webp?inline";

/** Gray values of a picture, one byte for each pixel. */
async function gray(file: string): Promise<{ data: Uint8Array; width: number; height: number }> {
  const text = atob(file.slice(file.indexOf(",") + 1)), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  const picture = await createImageBitmap(new Blob([bytes], { type: "image/webp" }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const { width, height } = picture, data = new Uint8Array(width * height);
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = 1024;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  // In parts, because the whole flame loop would need a very tall canvas.
  for (let y = 0; y < height; y += 1024) {
    const rows = Math.min(1024, height - y);
    g.drawImage(picture, 0, -y);
    const part = g.getImageData(0, 0, width, rows).data;
    for (let i = 0, o = y * width; i < width * rows; i++) data[o + i] = part[i * 4];
  }
  picture.close();
  return { data, width, height };
}

/** Three planes below each other become one picture with three channels. Bottom row first. */
function pack(planes: { data: Uint8Array; width: number; height: number }): DataTexture {
  const { data, width } = planes, height = planes.height / 3, out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = (height - 1 - y) * width + x, to = (y * width + x) * 4;
    out[to] = data[from]; out[to + 1] = data[from + width * height]; out[to + 2] = data[from + 2 * width * height]; out[to + 3] = 255;
  }
  const t = new DataTexture(out, width, height, RGBAFormat);
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const [flameData, noiseData, spriteData] = await Promise.all([gray(flameFile), gray(noiseFile), gray(spriteFile)]);

export const FLAME_W = 128, FLAME_H = 256, FLAME_FRAMES = flameData.height / FLAME_H;
/** Heat of a flame. The third axis is time and repeats, so the graphics chip blends the frames. */
export const flameMap = (() => {
  const { data } = flameData, out = new Uint8Array(data.length);
  for (let f = 0; f < FLAME_FRAMES; f++) for (let y = 0; y < FLAME_H; y++) {
    const from = (f * FLAME_H + FLAME_H - 1 - y) * FLAME_W;
    out.set(data.subarray(from, from + FLAME_W), (f * FLAME_H + y) * FLAME_W);
  }
  const t = new Data3DTexture(out, FLAME_W, FLAME_H, FLAME_FRAMES);
  t.format = RedFormat; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.wrapR = RepeatWrapping; t.needsUpdate = true;
  return t;
})();
/** r soft clouds, g long threads along x, b cells. */
export const flowMap = pack(noiseData); flowMap.wrapS = flowMap.wrapT = RepeatWrapping;
/** 4 x 5 cells. r shape, g order of breaking up, b light from above. */
export const spriteMap = pack(spriteData);
export const SPRITE_COLUMNS = 4, SPRITE_ROWS = 5;
/** Names of the cells. */
export const CELL = {
  puff: 0, puffs: 4, wide: 4, wisp: 5, wisps: 2, glow: 7, drop: 8, sheet: 9, sheets: 2, drops: 11,
  star: 12, ring: 13, flash: 14, ember: 15, flake: 16, splat: 17, beam: 18, bow: 19,
  /** Not in the picture: the shader draws these from numbers. */
  stick: 20, sweet: 21, bubble: 22,
} as const;
