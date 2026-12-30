import { db, id, unwrap } from "./data";
import { Row } from "./core";
export async function upload(uid: string, src: string) {
  const path = uid + "/" + id() + ".jpg",
    file = await (await fetch(src)).blob();
  unwrap(
    await db!.storage
      .from("moments")
      .upload(path, file, { contentType: "image/jpeg", cacheControl: "0" }),
  );
  return path;
}
export async function media(src: string) {
  if (src.startsWith("data:image/") || src.startsWith("/mom-")) return src;
  if (!db) throw Error();
  const blob = unwrap(
    await db.functions.invoke("moment-image", { body: { path: src } }),
  );
  if (!(blob instanceof Blob)) throw Error();
  return URL.createObjectURL(new Blob([blob], { type: "image/jpeg" }));
}
export function free(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}
export async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export function crop(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const iw =
      img instanceof HTMLVideoElement ? img.videoWidth : img.naturalWidth,
    ih = img instanceof HTMLVideoElement ? img.videoHeight : img.naturalHeight;
  const factor = Math.max(w / iw, h / ih),
    sw = w / factor,
    sh = h / factor;
  c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
export async function compose(
  video: HTMLVideoElement,
  front: boolean,
  first: string,
  selfie: boolean,
) {
  const canvas = document.createElement("canvas"),
    w = (canvas.width = selfie ? 420 : 1200),
    h = (canvas.height = selfie ? 420 : 1600);
  const c = canvas.getContext("2d")!;
  function frame(x: number, y: number, width: number, height: number) {
    c.save();
    if (front) {
      c.translate(x * 2 + width, 0);
      c.scale(-1, 1);
    }
    crop(c, video, x, y, width, height);
    c.restore();
  }
  if (first) {
    c.drawImage(await loadImage(first), 0, 0, w, h);
    c.beginPath();
    c.roundRect(45, 45, 342, 456, 44);
    c.strokeStyle = "#101010";
    c.lineWidth = 20;
    c.stroke();
    c.clip();
    frame(45, 45, 342, 456);
  } else frame(0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.88);
}
export async function gallery(file: File) {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src),
      c = document.createElement("canvas"),
      scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = img.naturalWidth * scale;
    c.height = img.naturalHeight * scale;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.88);
  } finally {
    free(src);
  }
}
export async function artwork(pair?: Row) {
  let canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#080808";
  c.fillRect(0, 0, 1080, 1920);
  c.textAlign = "center";
  await document.fonts.ready;
  c.drawImage(await loadImage("/logo.svg"), 475, 135, 130, 130);
  c.fillStyle = "#e8d5b5";
  c.font = '500 33px "Inter Variable"';
  c.fillText("N A M I O T   S P O T K A N I A", 540, 330);
  c.font = '500 92px "Lora Variable"';
  c.fillStyle = "#fff";
  c.fillText(pair ? "DAY " + pair.days : "BibleYet?", 540, 535);
  for (let i = 0; i < 2; i++) {
    const src = pair
      ? await media(pair.images[i])
      : ["/mom-0.webp", "/mom-3.webp"][i];
    try {
      const img = await loadImage(src);
      c.save();
      let x = 54 + i * 492;
      c.beginPath();
      c.roundRect(x, 640, 480, 800, 38);
      c.clip();
      crop(c, img, x, 640, 480, 800);
      c.restore();
    } finally {
      free(src);
    }
  }
  c.font = '500 54px "Inter Variable"';
  c.fillText(
    pair ? pair.names.join(" × ") : "Faith is better together.",
    540,
    1570,
    960,
  );
  c.font = '400 36px "Inter Variable"';
  c.fillStyle = "#e8d5b5";
  c.fillText("namiot-spotkania.online", 540, 1780);
  return new File(
    [
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject())),
      ),
    ],
    "moment.png",
    { type: "image/png" },
  );
}
