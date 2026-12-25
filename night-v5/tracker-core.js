'use strict';

async function openHandModel(assetBase) {
  const base = new URL(assetBase);
  const { FilesetResolver, HandLandmarker } = await import(new URL('vision_bundle.mjs', base).href);
  const files = await FilesetResolver.forVisionTasks(new URL('wasm', base).href);
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('hand_landmarker.task', base).href, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.48,
    minHandPresenceConfidence: 0.48,
    minTrackingConfidence: 0.48,
  });
}
