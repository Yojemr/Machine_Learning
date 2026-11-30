# Visión artificial

Página de detección de rostros con dos modos. **Foto** analiza un archivo JPG, PNG o WebP. **Cámara en vivo** muestra el video con rectángulos y un conteo que se actualiza mientras la cámara esté encendida.

La inferencia ocurre en el navegador. El sitio sirve los modelos y el motor WebAssembly desde su propio dominio. Las fotos y los fotogramas permanecen en el dispositivo; la cámara se libera al detenerla, volver al modo Foto o abandonar la página.

## Demostración en Vercel

[Abrir el detector de rostros](https://machinelearning-vision.vercel.app/)

- **Foto** permite elegir una imagen y ver los rostros marcados y su conteo.
- **Cámara en vivo** usa el permiso de cámara del navegador y actualiza los rectángulos y el conteo mientras se reproduce el video. El botón **Detener cámara** libera la cámara.

## Ejecutar en local

Desde la raíz del repositorio, con Node.js 24 y pnpm:

```powershell
Set-Location .\ml_models\computer_vision\web
pnpm install --frozen-lockfile
pnpm dev
```

Abre la dirección local que muestra Vite. Para verificar la compilación de producción, ejecuta `pnpm build` y luego `pnpm preview`. El navegador requiere permiso para usar la cámara y la página debe abrirse por HTTPS o desde `localhost`.

## Desplegar en Vercel

En Vercel, importa el repositorio [Machine_Learning](https://github.com/Yojemr/Machine_Learning) como un proyecto independiente y configura:

| Ajuste | Valor |
| --- | --- |
| Root Directory | `ml_models/computer_vision/web` |
| Framework Preset | `Vite` |
| Node.js | `24.x` |
| Build Command | `pnpm build` |
| Output Directory | `dist` |

Verifica en la URL HTTPS una foto con rostros, una imagen sin rostros y la cámara en vivo. [Configuración de Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Modelos

| Modo | Variante |
| --- | --- |
| Foto | [BlazeFace Full-Range](https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Full-Range) |
| Cámara | [BlazeFace Short-Range](https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range) |

Los modelos se distribuyen con [licencia Apache 2.0](web/public/models/LICENSE.txt) y se ejecutan con [MediaPipe Tasks para web](https://developers.google.com/edge/mediapipe/solutions/vision/face_detector?tab=Web).
