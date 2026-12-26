/**
 * Tall pictures of layers, one under the other, opened into plain numbers a layer at a time. Runs off the page's
 * own thread (layers.worker.ts), so that a phone opens megabytes of photographs without the game standing still.
 */
export interface LayerJob {
  colour: string;
  mask: string;
  surface: string;
}
export interface Layer {
  of: 'colour' | 'surface';
  at: number;
  size: number;
  count: number;
  data: Uint8ClampedArray;
}

type Draw = { canvas: OffscreenCanvas | HTMLCanvasElement; c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D };
function board(size: number): Draw {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size });
  return { canvas, c: canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D };
}

export async function openLayers(job: LayerJob, give: (layer: Layer) => void | Promise<void>): Promise<void> {
  const open = async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return createImageBitmap(await r.blob());
  };
  const [colour, mask, surface] = await Promise.all([open(job.colour), open(job.mask), open(job.surface)]);
  const one = async (picture: ImageBitmap, of: Layer['of'], over?: ImageBitmap) => {
    const size = picture.width;
    const count = Math.round(picture.height / size);
    const a = board(size);
    const b = over && board(size);
    for (let at = 0; at < count; at++) {
      a.c.drawImage(picture, 0, at * size, size, size, 0, 0, size, size);
      const data = a.c.getImageData(0, 0, size, size).data;
      if (over && b) {
        b.c.drawImage(over, 0, at * over.width, over.width, over.width, 0, 0, size, size);
        const m = b.c.getImageData(0, 0, size, size).data;
        for (let i = 0; i < data.length; i += 4) data[i + 3] = m[i];
      }
      await give({ of, at, size, count, data });
    }
    picture.close();
    over?.close();
  };
  await one(colour, 'colour', mask);
  await one(surface, 'surface');
}
