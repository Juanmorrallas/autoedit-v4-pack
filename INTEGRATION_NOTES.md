# AutoEdit V4.7 Pack — Guía de Integración a AutoEdit V3 (PC + DaVinci Resolve + RVM + MediaPipe)

Paquete completo de **12 escenas 2.5D**, **4 ambientes temáticos (`ThemeProfile`) + fondo real desenfocado (`backdropBlurUrl`)**, **6 Overlays Transparentes sobre cámara real** y **4 Efectos Conceptuales sobre Sujeto** en Remotion 4 + React 18 + TypeScript + Zod, base `1920×1080 @ 30 fps` escalable nativamente a `4K UHD (3840×2160)` y `Reels / Shorts (1080×1920)`.

---

## 1. Catálogo de Escenas 2.5D (`src/components/`, 01–13)

| # | Componente | Duración | Esquema Zod | Función `sfxCues` | Uso ideal |
|---|---|---:|---|---|---|
| 01 | `AnatomyBreakdown25D` | `300f` (10s) | `AnatomyBreakdown25DSchema` | `getAnatomyBreakdownSfxCues(fps?)` | Disección de 3 detalles técnicos sobre 1 PNG con líneas de 1px |
| 02 | `CauseEffectFlow25D` | `240f` (8s) | `CauseEffectFlow25DSchema` | `getCauseEffectFlowSfxCues(fps?)` | 3 golpes: problema + alerta roja, whip-pan flash 0.4s y caída de solución |
| 03 | `GearLoadout25D` | `270f` (9s) | `GearLoadout25DSchema` | `getGearLoadoutSfxCues(count?, fps?)` | Vitrina espacial 2.5D de 2–4 piezas con foco móvil y bokeh |
| 04 | `BigStatImpact25D` | `180f` (6s) | `BigStatImpact25DSchema` | `getBigStatImpactSfxCues(fps?)` | Golpe de cifra gigante con rodillo numérico, halftone y PNG en paralaje |
| 05 | `TimePassage25D` | `180f` (6s) | `TimePassage25DSchema` | `getTimePassageSfxCues(fps?)` | Tablero split-flap 2.5D inmersivo con aceleración y frenón editorial |
| 06 | `MultiStepPlan25D` | `270f` (9s) | `MultiStepPlan25DSchema` | `getMultiStepPlanSfxCues(fps?)` | Proceso en 3 pasos con viaje vertical o diagonal de cámara 2.5D |
| 07 | `ActionMechanism25D` | `240f` (8s) | `ActionMechanism25DSchema` | `getActionMechanismSfxCues(mode?, fps?)` | `linear-blueprint` (3 PNG en eje técnico con 0% solape) o `xray-scan` (1 PNG + escáner) |
| 08 | `SplitCompare25D` | `210f` (7s) | `SplitCompare25DSchema` | `getSplitCompareSfxCues(fps?)` | Pantalla dividida con cuchilla luminosa que corona al ganador |
| 09 | `HighlightProof25D` | `210f` (7s) | `HighlightProof25DSchema` | `getHighlightProofSfxCues(fps?)` | Placa editorial 3D translúcida con paneo macro y resaltador orgánico |
| 10 | `ChallengeProgress25D` | `210f` (7s) | `ChallengeProgress25DSchema` | `getChallengeProgressSfxCues(attempts?, fps?)` | Ruta `✕ → ✕ → ✓` con micro-vibración en fallos y apertura solar |
| 11 | `RouteMap25D` | `240f` (8s) | `RouteMap25DSchema` | `getRouteMapSfxCues(fps?)` | Mapa topográfico 2.5D inclinado con vuelo de cámara y pines 3D |
| 12 | `ChapterReveal25D` | `120f` (4s) | `ChapterReveal25DSchema` | `getChapterRevealSfxCues(fps?)` | Cortinilla de acto con número gigante halftone y barrido volumétrico |
| 13 | `ThemeShowcase25D` | `300f` (10s) | `ThemeShowcase25DSchema` | `getThemeShowcaseSfxCues(fps?)` | Demostración comparativa de los 4 `ThemeProfile` + `backdropBlurUrl` |

---

## 2. Catálogo de 6 Overlays Transparentes sobre Cámara Real (`src/overlays/`, 14–19)

Todos renderizan sobre **fondo 100% transparente por defecto** (`previewBackdropUrl` es `undefined` en producción).

| # | Overlay | Duración | Esquema Zod | Función `sfxCues` | Uso sobre Canon / GoPro |
|---|---|---:|---|---|---|
| 14 | `CameraLocStampOverlay` | `150f` (5s) | `CameraLocStampOverlaySchema` | `getCameraLocStampSfxCues(fps?)` | Sello mínimo de hora, lugar y telemetría en esquina |
| 15 | `CleanLowerThirdOverlay` | `150f` (5s) | `CleanLowerThirdOverlaySchema` | `getCleanLowerThirdSfxCues(fps?)` | Tercio inferior editorial con línea guía de 1px sin cajas |
| 16 | `HandDrawnCalloutOverlay` | `150f` (5s) | `HandDrawnCalloutOverlaySchema` | `getHandDrawnCalloutSfxCues(fps?)` | Círculo, flecha curva o subrayado orgánico por `(x, y)` con halation |
| 17 | `FloatingDatumTagOverlay` | `120f` (4s) | `FloatingDatumTagOverlaySchema` | `getFloatingDatumTagSfxCues(fps?)` | Dato puntual en esquina (`$180 MXN`, `35 GRAMOS`, `INTENTO 04`) |
| 18 | `ChallengeHudBarOverlay` | `180f` (6s) | `ChallengeHudBarOverlaySchema` | `getChallengeHudBarSfxCues(fps?)` | Barra de progreso ultra-sutil en borde superior/inferior |
| 19 | `CinematicFlashCutOverlay` | `90f` (3s) | `CinematicFlashCutOverlaySchema` | `getCinematicFlashCutSfxCues(cutFrame?, fps?)` | Transición óptica transparente light-leak + flash exacto en `cutFrame` |

---

## 3. Catálogo de 4 Efectos Conceptuales sobre Sujeto (`src/subject_fx/`, 20–23)

100% heredados de `editorialV3.ts` + `ThemeProfile` (negro arquitectónico `#07090C`, `#F5F7FA`, `#FF2E2E` o acento del tema activo; cero crema/beige) y compatibles con **YouTube `16:9`** y **Reels / Shorts `9:16`**.

| # | Componente | Duración | Esquema Zod | Función `sfxCues` | Capas clave |
|---|---|---:|---|---|---|
| 20 | `OrbitHeadWords25D` | `180f` (6s) | `OrbitHeadWords25DSchema` | `getOrbitHeadWordsSfxCues(fps?)` | `backgroundUrl` + `subjectCutoutUrl` + órbita 3D real (`z < 0` detrás con blur, `z >= 0` delante nítida) |
| 21 | `SpatialTiltCaptionsOverlay` | `180f` (6s) | `SpatialTiltCaptionsOverlaySchema` | `getSpatialTiltCaptionsSfxCues(fps?)` | Overlay 100% transparente por defecto + inclinación 3D + `safeZoneMode` (`youtube-16x9` / `reels-9x16`) |
| 22 | `BrandDepthCutout25D` | `150f` (5s) | `BrandDepthCutout25DSchema` | `getBrandDepthCutoutSfxCues(fps?)` | `Stage25D` oscuro de marca + `subjectCutoutUrl` monocromo/alto contraste + titular detrás y cinta arquitectónica delante/detrás |
| 23 | `FaceTrackHudOverlay` | `150f` (5s) | `FaceTrackHudOverlaySchema` | `getFaceTrackHudSfxCues(fps?)` | `trackPoints[]` (JSON MediaPipe) + mira abierta de 1px sin tapar ojos + cifra gigante detrás de `subjectCutoutUrl` |

---

## 4. Conexión en tu PC con Rotoscopía GPU (`RVM`) + Tracking `MediaPipe`

### A) Rotoscopía GPU (`RVM` — Robust Video Matting) → `subjectCutoutUrl`
- Exporta tu recorte de sujeto a la **misma resolución y encuadre full-frame** que el clip original (`1920×1080` en 16:9 o `1080×1920` en 9:16) con canal alfa real (`PNG` para frame congelado / `ProRes 4444` o `WebM VP9+alpha` cuando reemplaces `<Img>` por `<OffthreadVideo>` en secuencias animadas).
- Pasa el clip original a `backgroundUrl` y el recorte RVM a `subjectCutoutUrl`. Como ambos comparten el encuadre 1:1, las palabras orbitales (`OrbitHeadWords25D`), la cinta/titular (`BrandDepthCutout25D`) y la cifra trasera (`FaceTrackHudOverlay`) se ocluyen limpiamente detrás de tu cabeza sin desalineación.

### B) Tracking facial `MediaPipe` → `trackPoints` (`FaceTrackHudOverlay`)
Guarda la salida de `MediaPipe Face Detection` normalizada `(0–1)` en JSON y pásala directo a `trackPoints` (recuerda poner `syncDemoCameraMotion: false` cuando el video de fondo ya tiene movimiento real de cámara):

```json
{
  "themeProfile": "base-studio",
  "aspectMode": "16:9",
  "backgroundUrl": "./clips/toma_canon.mp4",
  "subjectCutoutUrl": "./clips/toma_rvm_alpha.mov",
  "behindValue": "98.4%",
  "behindMicroLabel": "PRECISIÓN REAL",
  "syncDemoCameraMotion": false,
  "trackPoints": [
    { "frame": 0, "x": 0.492, "y": 0.418, "confidence": 0.98 },
    { "frame": 15, "x": 0.501, "y": 0.422, "confidence": 0.99 },
    { "frame": 30, "x": 0.512, "y": 0.415, "confidence": 0.99 }
  ]
}
```

### C) Alternar entre YouTube (`16:9`) y Reels / Shorts (`9:16`)
Todos los componentes de `src/subject_fx/` aceptan `aspectMode: '16:9' | '9:16'` (y `SpatialTiltCaptionsOverlay` expone además `safeZoneMode: 'youtube-16x9' | 'reels-9x16'` para dejar libre el 17% derecho y 23% inferior de los botones de Instagram Reels/Shorts):

```powershell
# YouTube 16:9 (4K UHD con --scale=2):
npx remotion render src/remotion/index.ts OrbitHeadWords25D out/orbit_yt_4k.mp4 `
  --scale=2 --props='{"aspectMode":"16:9","themeProfile":"base-studio"}'

# Instagram Reels / YouTube Shorts 9:16 (1080x1920):
npx remotion render src/remotion/index.ts SpatialTiltCaptionsOverlay out/captions_reels_alpha.mov `
  --width=1080 --height=1920 `
  --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png `
  --props='{"aspectMode":"9:16","safeZoneMode":"reels-9x16","themeProfile":"base-studio"}'
```

---

## 5. Ambientes Temáticos (`ThemeProfile`) + `backdropBlurUrl`

- `base-studio`: negro arquitectónico `#07090C`, cenital neutra, `#FF2E2E`.
- `fishing-outdoor`: azul-verde abisal `#061317`, rayos solares + cáusticas animadas sutiles, `#E8A838`.
- `workshop-tech`: grafito oscuro `#0B0D10`, micro-retícula CAD de 1px, marcas de calibrador en bordes, `#FF5526`.
- `kinetic-sport`: obsidiana `#050507`, haz duro vertical, springs secos/rápidos, `#FF2E2E`.
- `backdropBlurUrl`: pasa cualquier frame real del episodio para darle `blur(36px)` al ~16% detrás del escenario sin estorbar al texto.

---

## 6. Copiar a tu PC (`C:\AutoEdit\remotion_studio`) y Exportar Canal Alfa ProRes 4444

```powershell
New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\theme" | Out-Null
New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\overlays" | Out-Null
New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\subject_fx" | Out-Null

Copy-Item "src\theme\editorialV3.ts" "C:\AutoEdit\remotion_studio\src\theme\editorialV3.ts" -Force
Copy-Item "src\components\*.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
Copy-Item "src\components\index.ts" "C:\AutoEdit\remotion_studio\src\components\index.ts" -Force
Copy-Item "src\overlays\*.tsx" "C:\AutoEdit\remotion_studio\src\overlays\" -Force
Copy-Item "src\overlays\index.ts" "C:\AutoEdit\remotion_studio\src\overlays\index.ts" -Force
Copy-Item "src\subject_fx\*.tsx" "C:\AutoEdit\remotion_studio\src\subject_fx\" -Force
Copy-Item "src\subject_fx\index.ts" "C:\AutoEdit\remotion_studio\src\subject_fx\index.ts" -Force
```

**Export ProRes 4444 con canal alfa real para DaVinci Resolve (pista `V2` sobre Canon/GoPro):**
```powershell
npx remotion render src/remotion/index.ts CameraLocStampOverlay out/loc_stamp_alpha.mov `
  --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png `
  --props='{"themeProfile":"fishing-outdoor","primaryText":"06:14 AM · PRESA SAN PANCHO","secondaryText":"12°C · 2,140M"}'
```
