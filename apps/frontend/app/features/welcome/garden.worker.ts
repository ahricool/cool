import { buildGardenBatches } from './garden';

const batches = buildGardenBatches();
const transfer = batches.flatMap((batch) =>
  Object.values(batch)
    .filter(ArrayBuffer.isView)
    .map((view) => view.buffer),
);
self.postMessage(batches, { transfer });
