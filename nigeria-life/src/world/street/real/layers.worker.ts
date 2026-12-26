import { openLayers, type LayerJob } from './layers';

const page = self as unknown as { onmessage: ((e: MessageEvent<LayerJob>) => void) | null; postMessage(m: unknown, move?: Transferable[]): void };
page.onmessage = (e) => {
  openLayers(e.data, (layer) => page.postMessage(layer, [layer.data.buffer as ArrayBuffer]))
    .then(() => page.postMessage('done'))
    .catch((why) => page.postMessage(String(why)));
};
