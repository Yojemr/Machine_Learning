import { FaceDetector } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

const runtime = { wasmLoaderPath, wasmBinaryPath };
const models = {
  photo: { name: 'full_range', runningMode: 'IMAGE' },
  video: { name: 'short_range', runningMode: 'VIDEO' },
};
const detectors = new Map();

export function getFaceDetector(mode) {
  if (!detectors.has(mode)) {
    const { name, runningMode } = models[mode];
    const modelAssetPath = import.meta.env.BASE_URL + 'models/blaze_face_' + name + '.tflite';
    const pending = FaceDetector.createFromOptions(runtime, {
      baseOptions: { modelAssetPath, delegate: 'CPU' },
      runningMode,
      minDetectionConfidence: 0.5,
    }).catch((error) => {
      detectors.delete(mode);
      throw error;
    });
    detectors.set(mode, pending);
  }
  return detectors.get(mode);
}
