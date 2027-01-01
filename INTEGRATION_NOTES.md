# AutoEdit V4 Pack — Guía de Integración a AutoEdit V3 (PC)

Paquete de expansión 2.5D editorial (Remotion 4 + React 18 + TypeScript + Zod), base `1920×1080 @ 30 fps` escalable nativamente a `4K UHD (3840×2160)`.

---

## 1. Inventario de los 6 componentes, esquemas Zod y `sfxCues`

| # | Componente | Archivo | Duración (30 fps) | Esquema Zod | Función `sfxCues` | Uso ideal |
|---|---|---|---:|---|---|---|
| 01 | `AnatomyBreakdown25D` | `src/components/AnatomyBreakdown25D.tsx` | `300f` (`10.0s`) | `AnatomyBreakdown25DSchema` | `getAnatomyBreakdownSfxCues(fps?)` | Disección de 3 zonas técnicas sobre 1 PNG protagonista con líneas de 1px |
| 02 | `CauseEffectFlow25D` | `src/components/CauseEffectFlow25D.tsx` | `240f` (`8.0s`) | `CauseEffectFlow25DSchema` | `getCauseEffectFlowSfxCues(fps?)` | Giro narrativo **PERO / POR LO TANTO** conectando 2 PNG con rack focus y estela luminosa |
| 03 | `GearLoadout25D` | `src/components/GearLoadout25D.tsx` | `270f` (`9.0s`) | `GearLoadout25DSchema` | `getGearLoadoutSfxCues(itemCount?, fps?)` | Vitrina espacial 2.5D de 2–4 piezas con haz de luz móvil y bokeh |
| 04 | `BigStatImpact25D` | `src/components/BigStatImpact25D.tsx` | `180f` (`6.0s`) | `BigStatImpact25DSchema` | `getBigStatImpactSfxCues(fps?)` | Golpe de cifra protagonista con rodillo numérico, halftone sutil y PNG en paralaje |
| 05 | `TimePassage25D` | `src/components/TimePassage25D.tsx` | `180f` (`6.0s`) | `TimePassage25DSchema` | `getTimePassageSfxCues(fps?)` | Salto de tiempo con transición atmosférica de color/luz y reloj interpolado |
| 06 | `MultiStepPlan25D` | `src/components/MultiStepPlan25D.tsx` | `270f` (`9.0s`) | `MultiStepPlan25DSchema` | `getMultiStepPlanSfxCues(fps?)` | Estrategia o proceso en 3 pasos con viaje de cámara vertical o diagonal |

**Motor base compartido (copiar junto con los 6 componentes):**
- `src/theme/editorialV3.ts` — paleta, tipografía mixta (`*palabra*` en cursiva serif de acento), springs por `pacing`, `resolveAssetUrl` y esquema paramétrico global (`parametricStageFields`).
- `src/components/Stage25D.tsx` — escenario 2.5D (haz cenital volumétrico, partículas en 3 planos, motion blur direccional, viñeta óptica, grano de sensor y primitivas tipográficas).
- `src/components/index.ts` — exportaciones consolidadas de todo el pack.

---

## 2. Props paramétricas globales (anti-repetición para AutoEdit V3)

Todas las 6 escenas aceptan estas props en su esquema Zod para variar automáticamente cada video sin repetir encuadres:

- `layout`: `'left' | 'right' | 'center' | 'diagonal' | 'split'`
- `cameraStyle`: `'push-in' | 'whip-pan' | 'orbit-drift' | 'vertical-glide'`
- `lightOrigin`: `'top-center' | 'top-left' | 'top-right' | 'rim-back'`
- `accentColor`: hex de 6 dígitos (default `'#FF2E2E'`)
- `pacing`: `'snappy' | 'editorial' | 'dramatic'`
- `mirror` *(en Anatomy, CauseEffect, GearLoadout y MultiStep)*: `boolean` para invertir dirección/lados al instante.

---

## 3. Pasos rápidos para enchufarlo en tu PC (`C:\AutoEdit\remotion_studio`)

1. **Copia el tema y los componentes** desde este repositorio hacia tu proyecto local:
   ```powershell
   # Desde la carpeta donde clonaste autoedit-v4-pack:
   New-Item -ItemType Directory -Force "C:\AutoEdit\remotion_studio\src\theme" | Out-Null

   Copy-Item "src\theme\editorialV3.ts" "C:\AutoEdit\remotion_studio\src\theme\editorialV3.ts" -Force
   Copy-Item "src\components\Stage25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\AnatomyBreakdown25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\CauseEffectFlow25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\GearLoadout25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\BigStatImpact25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\TimePassage25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   Copy-Item "src\components\MultiStepPlan25D.tsx" "C:\AutoEdit\remotion_studio\src\components\" -Force
   ```

2. **Asegura las fuentes editoriales** en tu `remotion_studio`:
   - Instala una vez: `npm install @fontsource/inter @fontsource/instrument-serif @fontsource/jetbrains-mono`
   - Importa `src/remotion/fonts.ts` en tu `Root.tsx` local (o mantén tus Google Fonts cargados si ya los usas en V3).

3. **Registra las 6 composiciones en tu `Root.tsx` local** (toma `src/remotion/Root.tsx` como referencia exacta):
   - Base `width={1920}` `height={1080}` `fps={30}` (para render 4K en tu PC simplemente pasa `--scale=2` o cambia `width={3840} height={2160}`; `useEditorialScale()` reescala todo nativamente sin pérdida).

4. **Conecta los `assetUrl` de Nano Banana 3 + rembg y los `sfxCues`**:
   - Cada escena acepta rutas locales de `public/` (`./assets/...` resueltas automáticamente con `staticFile()`), URLs `http://` o `data:image/png;base64,...`.
   - Llama a `get*SfxCues(30)` para obtener `{ id, frame, timeSec, kind, intensity, label }[]` e inyectar tus whooshes, clicks y sub-impacts directo en la pista de audio de AutoEdit V3.
