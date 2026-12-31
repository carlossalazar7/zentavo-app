# Zentavo para Android e iOS

App de finanzas personales en React Native (Expo SDK 58). La versión web sigue en
[zentavo](https://github.com/carlossalazar7/zentavo).

Los datos se guardan en el teléfono (SQLite). La app funciona sin internet.

## Levantar el proyecto en tu computadora

Necesitas [Git](https://git-scm.com) y [Node.js](https://nodejs.org) 22.13 o superior (la versión LTS sirve).

```bash
git clone https://github.com/carlossalazar7/zentavo-app.git
cd zentavo-app
npm install
npm start
```

`npm start` muestra un código QR. Con el teléfono en la misma red wifi que la computadora:

- **Expo Go** (lo más rápido): instálalo desde la tienda y escanea el código (en iPhone, con la cámara).
  Sirve solo mientras Expo Go sea compatible con SDK 58, y no incluye el widget.
  Si no conecta, prueba `npx expo start --tunnel`.
- **Android con todo, incluido el widget**: instala [Android Studio](https://developer.android.com/studio),
  conecta el teléfono por USB con la depuración activada (o abre un emulador) y ejecuta `npx expo run:android`.
  La primera compilación tarda bastante.

Para revisar el código: `npm test`, `npm run typecheck` y `npm run lint`.

Después de la primera instalación, sube `package-lock.json` al repositorio.

## IA (apagada por ahora)

La app sale sin IA porque cada uso tiene costo. No se muestran el asesor, la anotación con frases,
la lectura de tickets ni el diagnóstico, y no se piden cámara ni fotos. El código sigue en el
repositorio: para activarla, pon `EXPO_PUBLIC_ENABLE_AI=true` en `.env` y levanta la API.

```bash
cd server
cp .env.example .env     # pon tu GEMINI_API_KEY
npm install && npm run dev
```

En la raíz, copia `.env.example` a `.env` y pon la URL de la API en `EXPO_PUBLIC_API_URL`.
En un teléfono físico usa la IP de tu computadora, no `localhost`.

Antes de publicar, la API necesita protección (Firebase App Check): hoy solo limita por IP.

## Probar en tu teléfono Android

```bash
npx eas-cli@latest build --platform android --profile preview   # genera un APK
```

Para Google Play usa `--profile production`, que genera el archivo AAB.

## Carpetas

| Carpeta | Contenido |
| --- | --- |
| `src/app` | Pantallas (una por archivo) |
| `src/domain` | Cálculos y tipos, sin nada de la interfaz |
| `src/data` | SQLite: esquema, migraciones y repositorio |
| `src/ui` | Colores (claro y oscuro), tipografía y componentes |
| `src/widget` | Widgets de la pantalla de inicio (solo Android) |
| `server` | API que habla con Gemini |
| `tests` | Pruebas de cálculos y datos |

Los montos se guardan en centavos. Para cambiar el esquema se agrega una migración nueva en
`src/data/db.ts`; las anteriores no se editan.

## Identidad

Logo "La Z de monedas": cinco monedas vistas de lado forman la Z; la rosada es el centavo que anotas hoy.
Frase: "Tus centavos, en calma". Letra: Fredoka. Colores: uva `#5B3FD6`, lima `#D4F56A`, chicle `#FF8FA3`, tinta `#231A45`.

- `assets/`: logo en SVG, icono de la app, icono adaptable (con versión de un solo color) y arranque.
- `store/`: icono de 512×512 y gráfico de 1024×500 para Play Console.

Todas las imágenes salen de `python3 tools/brand.py`; para cambiar el dibujo o los colores se edita ese archivo.

## Política de privacidad

Google Play pide una dirección pública. La página está en `docs/privacidad.html`: en GitHub,
*Settings → Pages → Deploy from a branch → `main` / `docs`*, y queda en
<https://carlossalazar7.github.io/zentavo-app/privacidad.html>.

El texto se edita en `src/domain/privacy.ts` (lo usa también la app) y luego `npm run privacy`.
Antes de activar la IA hay que actualizarlo y volver a publicar.

## Revisión del código

`npm test`, `npm run typecheck` y `npm run lint` (reglas de Sonar) corren en cada push.

## Falta antes de publicar

- Activar la página de privacidad y llenar los formularios de Google Play.
- Probar en un teléfono real la huella, los avisos de pago y la importación del respaldo.
- Si se activa la IA: proteger la API y alojarla (por ejemplo, Cloud Run).
