# DermAI

Prototipo móvil educativo de recomendación de piel para L'Oréal Brandstorm 2027.

## Licencia

Este proyecto está disponible bajo la licencia MIT. Consulta [LICENSE](LICENSE).

## 1. Requisitos previos

Instala antes de comenzar:

- Node.js 20 o superior.
- npm.
- Python 3.11 o superior.
- Docker Desktop, solo si quieres usar contenedores.
- Expo Go en el teléfono, si quieres probar la app móvil.

Comprueba las versiones principales:

```bash
node --version
npm --version
python3 --version
```

## 2. Descargar el proyecto

Desde una terminal, entra en la carpeta principal:

```bash
cd /Users/dany/Desktop/DermAI
```

Si el proyecto está en otra ubicación, reemplaza esa ruta por la carpeta que contiene `spec.md`, `app/` y `backend/`.

## 3. Instalar la aplicación móvil

1. Entra en la carpeta de la app:

   ```bash
   cd app
   ```

2. Instala las dependencias:

   ```bash
   npm install
   ```

3. Comprueba que TypeScript no tenga errores:

   ```bash
   npm run typecheck
   ```

## 4. Ejecutar la app en el navegador

Desde `app/`, ejecuta:

```bash
npm run web
```

Abre esta dirección:

```text
http://localhost:8081
```

Para detener el servidor, pulsa `Ctrl+C` en la terminal.

## 5. Ejecutar la app en iPhone o Android

1. Instala Expo Go desde App Store o Google Play.

2. Desde `app/`, inicia Expo:

   ```bash
   npm start
   ```

3. Conecta el teléfono a la misma red Wi‑Fi que la computadora.

4. Escanea el código QR mostrado en la terminal:

   - iPhone: usa la cámara o el lector de Expo.
   - Android: escanea desde Expo Go.

Si el teléfono no encuentra el proyecto, inicia Expo en modo de red local:

```bash
npx expo start --lan
```

## 6. Instalar y ejecutar la API

La API es independiente de la app móvil.

1. Desde la raíz del proyecto, entra en backend:

   ```bash
   cd backend
   ```

2. Crea un entorno virtual:

   ```bash
   python3 -m venv .venv
   ```

3. Activa el entorno:

   En macOS o Linux:

   ```bash
   source .venv/bin/activate
   ```

   En Windows con PowerShell:

   ```powershell
   .venv\Scripts\Activate.ps1
   ```

4. Instala las dependencias:

   ```bash
   pip install -r requirements.txt
   ```

5. Inicia la API:

   ```bash
   uvicorn app.main:app --reload
   ```

6. Abre en el navegador:

   ```text
   http://localhost:8000/docs
   ```

Para detener el servidor, pulsa `Ctrl+C`.

Para salir del entorno virtual:

```bash
deactivate
```

## 7. Ejecutar la API con Docker

No necesitas un entorno virtual si usas Docker.

1. Abre Docker Desktop.

2. Desde la carpeta `backend/`, ejecuta:

   ```bash
   docker compose up --build
   ```

3. Abre:

   ```text
   http://localhost:8000/docs
   ```

4. Para detener los contenedores:

   ```bash
   docker compose down
   ```

## 8. Ejecutar las pruebas

### Pruebas de la app móvil

Desde `app/`:

```bash
npm run typecheck
```

Para generar la versión web compilada:

```bash
npx expo export --platform web
```

El resultado se guarda en `app/dist/`.

### Pruebas de la API

Desde `backend/` con el entorno virtual activo:

```bash
pytest -q
```

Las pruebas verifican que el servicio responda, que el protector solar sea compatible y que una reacción previa bloquee retinol y genere derivación.

## 9. Ejecutar app y API al mismo tiempo

Necesitas dos terminales.

Terminal 1:

```bash
cd /Users/dany/Desktop/DermAI/backend
source .venv/bin/activate
uvicorn app.main:app --reload
```

Terminal 2:

```bash
cd /Users/dany/Desktop/DermAI/app
npm run web
```

Direcciones:

- App: `http://localhost:8081`
- API: `http://localhost:8000`
- Documentación API: `http://localhost:8000/docs`

Nota: el flujo visual principal funciona con datos locales en la app. La API FastAPI se ejecuta por separado y puede integrarse posteriormente para usar las reglas desde el servidor.

## 10. Solución rápida de problemas

### Expo no abre

```bash
cd app
npx expo start --clear
```

### El teléfono no encuentra Expo

- Conecta ambos dispositivos a la misma Wi‑Fi.
- Desactiva temporalmente VPN.
- Ejecuta `npx expo start --lan`.
- Permite Node.js en el firewall.

### Falta una dependencia

```bash
cd app
npm install
```

### Falta una dependencia de Python

```bash
cd backend
source .venv/bin/activate
pip install -r requirements.txt
```

### Puerto ocupado

Para iniciar la API en otro puerto:

```bash
uvicorn app.main:app --reload --port 8001
```

## Alcance

- Orientación educativa sobre protector solar y retinol.
- Nunca diagnostica ni recomienda medicamentos recetados.
- Las fuentes y reglas son demostrativas y deben ser validadas antes de producción.
