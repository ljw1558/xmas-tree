'use strict';

importScripts('./tracker-core.js');
let model;
self.onmessage = async (event) => {
  const m = event.data;
  if (m.kind === 'init') {
    try {
      model = await openHandModel(m.assets);
      self.postMessage({ kind: 'ready' });
    } catch {
      self.postMessage({ kind: 'unavailable' });
    }
    return;
  }
  if (m.kind === 'frame') {
    try {
      const result = model.detectForVideo(m.image, m.time);
      self.postMessage({
        kind: 'hand',
        landmarks: result.landmarks[0] || null,
        world: result.worldLandmarks?.[0] || null,
        time: m.time,
      });
    } catch {
      self.postMessage({ kind: 'unavailable' });
    } finally {
      m.image.close();
    }
  }
};
