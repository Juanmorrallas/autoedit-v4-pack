# AutoEdit V4.6 Pack — Guía de Integración a AutoEdit V3 (PC + DaVinci Resolve)

Paquete completo de **12 escenas 2.5D**, **4 ambientes temáticos (`ThemeProfile`) + fondo real desenfocado (`backdropBlurUrl`)** y **6 Overlays Transparentes sobre cámara real** en Remotion 4 + React 18 + TypeScript + Zod, base `1920×1080 @ 30 fps` escalable nativamente a `4K UHD (3840×2160)`.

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

## 3. Ambientes Temáticos (`ThemeProfile`) + `backdropBlurUrl`

- `base-studio`: negro arquitectónico `#07090C`, cenital neutra, `#FF2E2E`.
- `fishing-outdoor`: azul-verde abisal `#061317`, rayos solares + cáusticas animadas sutiles, `#E8A838`.
- `workshop-tech`: grafito oscuro `#0B0D10`, micro-retícula CAD de 1px, marcas de calibrador en bordes, `#FF5526`.
- `kinetic-sport`: obsidiana `#050507`, haz duro vertical, springs secos/rápidos, `#FF2E2E`.
- `backdropBlurUrl`: pasa cualquier frame real del episodio para darle `blur(36px)` al ~16% detrás del escenario sin estorbar al texto.

---

## 4. Copiar a tu PC (`C:\AutoEdit\remotion_studio`) y Exportar Overlays con Canal Alfa ProRes 4444 para DaVinci Resolve

### Paso 1: Copiar archivos
```powershell
New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\theme" | Out-Null
New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\overlays" | Out-Null

Copy-Item "src\theme\editorialV3.ts" "C:\AutoEdit\remotion_studio\src\theme\editorialV3.ts" -Force
Copy-Item "src\components\*.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
Copy-Item "src\components\index.ts" "C:\AutoEdit\remotion_studio\src\components\index.ts" -Force
Copy-Item "src\overlays\*.tsx" "C:\AutoEdit\remotion_studio\src\overlays\" -Force
Copy-Item "src\overlays\index.ts" "C:\AutoEdit\remotion_studio\src\overlays\index.ts" -Force
```

### Paso 2: Exportar cualquier overlay en **ProRes 4444 con canal alfa real** (1080p o 4K)
No pases `previewBackdropUrl` en tus props de producción; Remotion exportará transparencia nativa lista para arrastrar directo a la pista `V2` de DaVinci Resolve sobre tu video Canon/GoPro sin alterar el color de cámara:

```powershell
# Ejemplo 1080p ProRes 4444 con canal alfa real (.mov):
npx remotion render src/remotion/index.ts CameraLocStampOverlay out/loc_stamp_alpha.mov `
  --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png `
  --props='{"themeProfile":"fishing-outdoor","primaryText":"06:14 AM · PRESA SAN PANCHO","secondaryText":"12°C · 2,140M"}'

# Ejemplo 4K UHD (--scale=2) para transición óptica sobre un corte:
npx remotion render src/remotion/index.ts CinematicFlashCutOverlay out/flash_cut_4k_alpha.mov `
  --scale=2 --codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png `
  --props='{"themeProfile":"workshop-tech","cutFrame":45}'
```

**Tip en DaVinci Resolve:**
- Los `.mov` en `ProRes 4444` (`yuva444p10le`) traen **Straight/Premultiplied Alpha** nativo: solo arrástralos a `V2` encima de tus clips reales (`V1`).
- Para `CinematicFlashCutOverlay`, opcionalmente puedes cambiar el *Composite Mode* en DaVinci a `Screen` o `Add` para un glow aún más orgánico sobre las altas luces de tu Canon/GoPro.
