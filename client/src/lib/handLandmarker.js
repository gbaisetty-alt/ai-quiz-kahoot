const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const options = (delegate) => ({
  baseOptions: { modelAssetPath: MODEL_URL, delegate },
  runningMode: 'VIDEO',
  numHands: 2,
  minHandDetectionConfidence: 0.6,
  minHandTrackingConfidence: 0.5,
});

let promise = null;

export function getHandLandmarker() {
  if (!promise) {
    promise = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
      try {
        return await HandLandmarker.createFromOptions(fileset, options('GPU'));
      } catch {
        return await HandLandmarker.createFromOptions(fileset, options('CPU'));
      }
    })();
    promise.catch(() => {
      promise = null;
    });
  }
  return promise;
}
