// Where the faces are in a picture. Worked out on this device: nothing is sent, and it can't tell who it is.
import { SIDE, type Face } from "./boxes.ts";
import { run } from "./run.ts";

// 0 to 1 of the picture's size, the surest first. Ask aiReady() first.
export async function findFaces(picture: HTMLCanvasElement | OffscreenCanvas): Promise<Face[]> {
  if (!picture.width || !picture.height) return [];
  const look = async (side: number) => {
    const s = side / Math.max(picture.width, picture.height), wide = Math.max(1, picture.width * s), high = Math.max(1, picture.height * s);
    const c = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE }), pen = c.getContext("2d", { willReadFrequently: true })!;
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, 0, 0, wide, high);
    const { data } = pen.getImageData(0, 0, SIDE, SIDE);
    c.width = c.height = 0;
    return run<Face[]>("faces", { rgba: data, wide, high }, [data.buffer]);
  };
  // It knows faces of up to half the picture. A face that fills it is found when the picture is made smaller.
  const found = await look(SIDE);
  return found.length ? found : look(SIDE / 3);
}
