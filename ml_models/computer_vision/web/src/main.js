import './style.css';

const byId = (id) => document.getElementById(id);
const photoMode = byId('photo-mode');
const videoMode = byId('video-mode');
const photoPanel = byId('photo-panel');
const videoPanel = byId('video-panel');
const chooseFile = byId('choose-file');
const fileInput = byId('file');
const cameraButton = byId('camera');
const viewerState = byId('viewer-state');
const mobileCount = byId('mobile-count');
const placeholder = byId('placeholder');
const placeholderText = byId('placeholder-text');
const preview = byId('preview');
const photo = byId('photo');
const video = byId('video');
const overlay = byId('overlay');
const count = byId('count');
const resultDetail = byId('result-detail');
const status = byId('status');
const context = overlay.getContext('2d');

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotoSize = 15_000_000;
const detectionInterval = 80;

let mode = 'photo';
let revision = 0;
let photoUrl;
let stream;
let animation;
let cameraPending = false;

function setStatus(message = '', error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

function setViewer(label, live = false) {
  viewerState.lastChild.textContent = ' ' + label;
  viewerState.classList.toggle('live', live);
}

function setCount(total, label) {
  count.textContent = total ?? '—';
  resultDetail.textContent = label;
  mobileCount.hidden = total === null || mode !== 'video';
  mobileCount.textContent = total === null ? '' : total + (total === 1 ? ' rostro' : ' rostros');
}

function clearOverlay() {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, overlay.width, overlay.height);
}

function showPreview(width, height, live) {
  preview.style.setProperty('--ratio', width / height);
  const scale = Math.min(1, 1280 / Math.max(width, height));
  overlay.width = Math.round(width * scale);
  overlay.height = Math.round(height * scale);
  photo.hidden = live;
  video.hidden = !live;
  preview.classList.toggle('mirrored', live);
  placeholder.hidden = true;
  preview.hidden = false;
}

function drawBoxes(detections, width, height) {
  clearOverlay();
  context.setTransform(overlay.width / width, 0, 0, overlay.height / height, 0, 0);
  const line = Math.max(2, Math.min(width, height) * 0.005);
  context.lineJoin = 'round';

  for (const { boundingBox: box } of detections) {
    const x = Math.max(0, box.originX);
    const y = Math.max(0, box.originY);
    const right = Math.min(width, box.originX + box.width);
    const bottom = Math.min(height, box.originY + box.height);
    if (right <= x || bottom <= y) continue;

    context.strokeStyle = '#10291f';
    context.lineWidth = line * 2.1;
    context.strokeRect(x, y, right - x, bottom - y);
    context.strokeStyle = '#c6f566';
    context.lineWidth = line;
    context.strokeRect(x, y, right - x, bottom - y);
  }
}

function stopCamera() {
  cancelAnimationFrame(animation);
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  cameraPending = false;
  cameraButton.textContent = 'Iniciar cámara';
}

function resetPreview() {
  revision++;
  stopCamera();
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = undefined;
  photo.removeAttribute('src');
  preview.hidden = true;
  placeholder.hidden = false;
  placeholderText.textContent = mode === 'photo' ? 'Tu imagen aparecerá aquí' : 'La cámara está apagada';
  clearOverlay();
  setViewer('En espera');
  setCount(null, 'Pendiente de analizar');
  setStatus();
}

function selectMode(next) {
  if (next === mode) return;
  mode = next;
  resetPreview();
  fileInput.value = '';
  photoMode.setAttribute('aria-pressed', String(mode === 'photo'));
  videoMode.setAttribute('aria-pressed', String(mode === 'video'));
  photoPanel.hidden = mode !== 'photo';
  videoPanel.hidden = mode !== 'video';
}

async function detectorFor(kind) {
  const { getFaceDetector } = await import('./detectors.js');
  return getFaceDetector(kind);
}

async function analyzePhoto(file) {
  resetPreview();
  if (file.size === 0 || !imageTypes.includes(file.type) || file.size > maxPhotoSize) {
    setStatus('Elige una imagen JPG, PNG o WebP de hasta 15 MB.', true);
    return;
  }

  const request = revision;
  photoUrl = URL.createObjectURL(file);
  photo.src = photoUrl;
  setViewer('Analizando');
  setStatus('Analizando imagen…');

  try {
    await photo.decode();
    if (request !== revision) return;
    const width = photo.naturalWidth;
    const height = photo.naturalHeight;
    showPreview(width, height, false);

    const detector = await detectorFor('photo');
    if (request !== revision) return;
    const { detections } = detector.detect(photo);
    drawBoxes(detections, width, height);
    setCount(detections.length, 'En la imagen');
    setViewer('Imagen analizada');
    const total = detections.length;
    setStatus(total === 0 ? 'No se detectaron rostros en esta imagen.' :
      total === 1 ? 'Se detectó 1 rostro.' : 'Se detectaron ' + total + ' rostros.');
  } catch {
    if (request !== revision) return;
    const decoded = photo.naturalWidth > 0;
    setViewer('Sin resultado');
    setStatus(decoded ? 'El detector no pudo analizar la imagen. Intenta de nuevo.' :
      'La imagen no se pudo abrir. Elige otro archivo.', true);
  }
}

function cameraMessage(error) {
  switch (error.name) {
    case 'NotAllowedError':
      return 'Se denegó el acceso. Permite la cámara en el navegador y vuelve a intentarlo.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No se encontró una cámara disponible.';
    case 'NotReadableError':
      return 'La cámara está ocupada o el sistema bloqueó el acceso.';
    default:
      return 'No se pudo iniciar la cámara o el detector. Intenta de nuevo.';
  }
}

function followVideo(detector, request) {
  let lastFrame = -1;
  let lastDetection = -Infinity;
  let previousCount = -1;

  function frame(now) {
    if (request !== revision) return;
    if (video.readyState >= 2 && video.currentTime !== lastFrame &&
        now - lastDetection >= detectionInterval) {
      try {
        lastFrame = video.currentTime;
        lastDetection = now;
        const width = video.videoWidth;
        const height = video.videoHeight;
        const ratio = width / height;
        if (preview.hidden || Number(preview.style.getPropertyValue('--ratio')) !== ratio) {
          showPreview(width, height, true);
        }
        const { detections } = detector.detectForVideo(video, now);
        drawBoxes(detections, width, height);
        if (previousCount !== detections.length) {
          previousCount = detections.length;
          setCount(previousCount, 'En tiempo real');
        }
      } catch {
        resetPreview();
        setStatus('La detección en vivo se interrumpió. Vuelve a iniciar la cámara.', true);
        return;
      }
    }
    animation = requestAnimationFrame(frame);
  }

  animation = requestAnimationFrame(frame);
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus('Para usar la cámara, abre la página mediante HTTPS o desde localhost.', true);
    return;
  }

  resetPreview();
  const request = revision;
  cameraPending = true;
  cameraButton.textContent = 'Cancelar';
  setStatus('Esperando acceso a la cámara…');

  try {
    const camera = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    });
    if (request !== revision) {
      camera.getTracks().forEach((track) => track.stop());
      return;
    }

    stream = camera;
    for (const track of camera.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (request !== revision) return;
        resetPreview();
        setStatus('La cámara se desconectó.', true);
      }, { once: true });
    }
    video.srcObject = camera;
    await video.play();
    if (request !== revision) return;
    showPreview(video.videoWidth, video.videoHeight, true);
    setViewer('Cámara activa');
    setStatus('Cargando el detector…');

    const detector = await detectorFor('video');
    if (request !== revision) return;
    cameraPending = false;
    cameraButton.textContent = 'Detener cámara';
    setViewer('En vivo', true);
    setStatus('Detección en vivo activada.');
    followVideo(detector, request);
  } catch (error) {
    if (request !== revision) return;
    resetPreview();
    setStatus(cameraMessage(error), true);
  }
}

photoMode.addEventListener('click', () => selectMode('photo'));
videoMode.addEventListener('click', () => selectMode('video'));
chooseFile.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const [file] = fileInput.files;
  fileInput.value = '';
  if (file) void analyzePhoto(file);
});
cameraButton.addEventListener('click', () => {
  if (stream || cameraPending) {
    resetPreview();
    setStatus('Cámara apagada.');
  } else {
    void startCamera();
  }
});
window.addEventListener('pagehide', resetPreview);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (stream || cameraPending)) resetPreview();
});
