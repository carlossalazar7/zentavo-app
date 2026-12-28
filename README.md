# Zentavo para Android e iOS

App de finanzas personales en React Native (Expo SDK 58). La versión web sigue en
[zentavo](https://github.com/carlossalazar7/zentavo).

Los datos se guardan en el teléfono (SQLite). Solo las funciones de IA usan internet.

## Empezar

Necesitas Node 22 o superior.

```bash
npm install
npx expo install --fix   # ajusta versiones a las de tu SDK
npm test
npm start                # abre en un emulador o teléfono
```

Después de la primera instalación, sube `package-lock.json` al repositorio.

## IA (opcional)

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
| `src/ui` | Colores, tipografía y componentes |
| `server` | API que habla con Gemini |
| `tests` | Pruebas de cálculos y datos |

Los montos se guardan en centavos. Para cambiar el esquema se agrega una migración nueva en
`src/data/db.ts`; las anteriores no se editan.

## Falta antes de publicar

- Icono y pantalla de inicio propios.
- Proteger la API y alojarla (por ejemplo, Cloud Run).
- Política de privacidad y formularios de Google Play.
- Selector de fecha nativo (hoy la fecha se escribe).
