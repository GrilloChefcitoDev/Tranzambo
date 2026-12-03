# Zaravia — Grillo Studios × Clarity Studios

Plataforma creativa con ruleta multi-tema de ideas híbridas, exploración por temas relacionados, votación del 1 al 10, galería multimedia con likes y comentarios, juegos de ingenio y música ambiental por género.

## Despliegue en GitHub Pages

1. Sube todo el repositorio a GitHub en la rama `main`.
2. Ve a **Settings > Pages** y selecciona **GitHub Actions** en **Source**.
3. El flujo `.github/workflows/deploy.yml` compila automáticamente `npm run build:pages` y publica `./dist` sin errores de rutas.

## Despliegue en Vercel

1. Importa el repositorio desde GitHub en Vercel.
2. Vercel detecta automáticamente `vercel.json` (`npm run build:static` y salida `dist/`).

## Desarrollo local completo (con servidor Express + Gemini API)

```bash
npm install
cp .env.example .env
# Configura GEMINI_API_KEY en .env
npm run dev
```
