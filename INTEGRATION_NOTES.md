# AutoEdit V4.5 Pack — Guía de Integración a AutoEdit V3 (PC)

Paquete completo de **12 escenas 2.5D editoriales** + **4 atmósferas intercambiables (`moodPreset`)** en Remotion 4 + React 18 + TypeScript + Zod, base `1920×1080 @ 30 fps` escalable nativamente a `4K UHD (3840×2160)`.

---

## 1. Catálogo completo de las 12 escenas, esquemas Zod y `sfxCues`

| # | Componente | Archivo | Duración (30 fps) | Esquema Zod | Función `sfxCues` | Atmósfera demo | Uso ideal |
|---|---|---|---:|---|---|---|---|
| 01 | `AnatomyBreakdown25D` | `src/components/AnatomyBreakdown25D.tsx` | `300f` (`10.0s`) | `AnatomyBreakdown25DSchema` | `getAnatomyBreakdownSfxCues(fps?)` | `industrial-tech` | Disección de 3 detalles técnicos sobre 1 PNG con líneas guía de 1px |
| 02 | `CauseEffectFlow25D` | `src/components/CauseEffectFlow25D.tsx` | `240f` (`8.0s`) | `CauseEffectFlow25DSchema` | `getCauseEffectFlowSfxCues(fps?)` | `industrial-tech` | 3 golpes: problema + alerta roja, whip-pan flash 0.4s y caída pesada de solución |
| 03 | `GearLoadout25D` | `src/components/GearLoadout25D.tsx` | `270f` (`9.0s`) | `GearLoadout25DSchema` | `getGearLoadoutSfxCues(itemCount?, fps?)` | `industrial-tech` | Vitrina espacial 2.5D de 2–4 piezas con haz móvil y bokeh real |
| 04 | `BigStatImpact25D` | `src/components/BigStatImpact25D.tsx` | `180f` (`6.0s`) | `BigStatImpact25DSchema` | `getBigStatImpactSfxCues(fps?)` | `industrial-tech` | Golpe de cifra protagonista con rodillo numérico, halftone y PNG en paralaje |
| 05 | `TimePassage25D` | `src/components/TimePassage25D.tsx` | `180f` (`6.0s`) | `TimePassage25DSchema` | `getTimePassageSfxCues(fps?)` | `industrial-tech` | Tablero split-flap 2.5D inmersivo con aceleración, cambio azul→ámbar→noche y frenón |
| 06 | `MultiStepPlan25D` | `src/components/MultiStepPlan25D.tsx` | `270f` (`9.0s`) | `MultiStepPlan25DSchema` | `getMultiStepPlanSfxCues(fps?)` | `industrial-tech` | Proceso o estrategia en 3 pasos con viaje de cámara vertical o diagonal |
| 07 | `ActionMechanism25D` | `src/components/ActionMechanism25D.tsx` | `240f` (`8.0s`) | `ActionMechanism25DSchema` | `getActionMechanismSfxCues(mode?, fps?)` | `high-energy` | Física multipropósito: `assembly-snap`, `impact-clash` o `suction-pull` con 2–4 PNG |
| 08 | `SplitCompare25D` | `src/components/SplitCompare25D.tsx` | `210f` (`7.0s`) | `SplitCompare25DSchema` | `getSplitCompareSfxCues(fps?)` | `high-energy` | Pantalla dividida diagonal/vertical con cuchilla luminosa que corona al ganador |
| 09 | `HighlightProof25D` | `src/components/HighlightProof25D.tsx` | `210f` (`7.0s`) | `HighlightProof25DSchema` | `getHighlightProofSfxCues(fps?)` | `editorial-doc` | Recorte editorial 3D translúcido con paneo macro y resaltador orgánico animado |
| 10 | `ChallengeProgress25D` | `src/components/ChallengeProgress25D.tsx` | `210f` (`7.0s`) | `ChallengeProgress25DSchema` | `getChallengeProgressSfxCues(attempts?, fps?)` | `outdoor-field` | Ruta de intentos `✕ → ✕ → ✓` con micro-vibración en fallos y apertura solar en el éxito |
| 11 | `RouteMap25D` | `src/components/RouteMap25D.tsx` | `240f` (`8.0s`) | `RouteMap25DSchema` | `getRouteMapSfxCues(fps?)` | `outdoor-field` | Mapa topográfico 2.5D inclinado con vuelo de cámara, trazado luminoso y pines 3D |
| 12 | `ChapterReveal25D` | `src/components/ChapterReveal25D.tsx` | `120f` (`4.0s`) | `ChapterReveal25DSchema` | `getChapterRevealSfxCues(fps?)` | `editorial-doc` | Cortinilla de apertura de acto con número gigante halftone y barrido volumétrico |

**Motor base compartido (copiar junto con los 12 componentes):**
- `src/theme/editorialV3.ts` — motor de 4 atmósferas (`MOOD_PRESETS`), springs dinámicos, `resolveAssetUrl` y esquema paramétrico global (`parametricStageFields`).
- `src/components/Stage25D.tsx` — escenario 2.5D unificado (haz volumétrico por `moodPreset` y `lightOrigin`, partículas 3 planos, motion blur direccional, grano de sensor, viñeta y primitivas editoriales).
- `src/components/index.ts` — exportaciones consolidadas de todo el pack.

---

## 2. Sistema de 4 Atmósferas (`moodPreset`) + Props Paramétricas Globales

Todas las 12 escenas aceptan estas props en su esquema Zod:

- `moodPreset`:
  - `'industrial-tech'` (default): negro carbón `#07090C`, luz fría precisa, acento `#FF2E2E`.
  - `'outdoor-field'`: pizarra verde-agua `#091315 → #152B2E`, luz solar cenital ámbar `#F59E0B`, partículas orgánicas más fluidas.
  - `'high-energy'`: contraste duro `#050608`, viñeta intensa, reflejo lateral cortante y springs más rápidos/agresivos.
  - `'editorial-doc'`: tono cálido cinematográfico `#0E0C0A → #221C16`, grano fílmico más táctil, acento carmín/ámbar `#E05A3F`.
- `layout`: `'left' | 'right' | 'center' | 'diagonal' | 'split'`
- `cameraStyle`: `'push-in' | 'whip-pan' | 'orbit-drift' | 'vertical-glide'`
- `lightOrigin`: `'top-center' | 'top-left' | 'top-right' | 'rim-back'`
- `accentColor`: hex de 6 dígitos opcional
- `pacing`: `'snappy' | 'editorial' | 'dramatic'`

---

## 3. Pasos rápidos para enchufarlo en tu PC (`C:\AutoEdit\remotion_studio`)

1. **Copia el tema y todos los componentes** desde este repositorio hacia tu proyecto local:
   ```powershell
   New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\theme" | Out-Null
   Copy-Item "src\theme\editorialV3.ts" "C:\AutoEdit\remotion_studio\src\theme\editorialV3.ts" -Force
   Copy-Item "src\components\*.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\index.ts" "C:\AutoEdit\remotion_studio\src\components\index.ts" -Force
   ```

2. **Fuentes locales en `remotion_studio`:**
   - Instala una vez: `npm install @fontsource/inter @fontsource/instrument-serif @fontsource/jetbrains-mono`
   - Importa `src/remotion/fonts.ts` en tu `Root.tsx` local.

3. **Registra las 12 composiciones en tu `Root.tsx` local** tomando `src/remotion/Root.tsx` como referencia exacta (para 4K en tu PC basta `--scale=2` o `width={3840} height={2160}`).

4. **Conecta tus PNGs (Nano Banana 3 + rembg) y tus pistas `sfxCues`:**
   - Cada escena acepta rutas de `public/` (`./assets/...`), URLs `http://` o `data:image/png;base64,...`.
   - Usa `get*SfxCues(30)` para inyectar automáticamente `whoosh_whip`, `metal_snap`, `marker_stroke`, `fail_buzz`, `success_chime`, `route_ping` e `impact_sub` en el audio de AutoEdit V3.
