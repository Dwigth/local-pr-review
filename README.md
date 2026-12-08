# Local PR Review

![Local PR Review: pestaña Files changed](docs/screenshot.png)

Revisa una rama local como si fuera un Pull Request de GitHub: pestañas **Commits** y **Files changed**,
vista unificada/dividida, árbol de archivos, "Viewed" por archivo y filtro por commit. Todo corre en tu máquina.

## Uso

```bash
npm install

# Desarrollo (API en :4317 + Vite en :5173)
REPO_PATH=/ruta/al/repo npm run dev        # abre http://127.0.0.1:5173

# Producción local (un solo servidor en :4317)
npm run build
npm start -- --repo /ruta/al/repo --port 4317
```

La ruta del repo también se puede cambiar desde el campo de la cabecera. Base y rama a comparar se eligen
en los selectores; el estado queda en la URL (`?repo=&base=&head=&tab=&commit=`).
Como en GitHub, el diff se calcula desde el merge-base de `base` y `head`.

## Arquitectura (MVC)

```
src/
  types/                 Tipos e interfaces compartidos (servidor y cliente)
  server/
    models/              GitRepository, PullRequest, DiffParser, CommitLogParser, GitCommandRunner
    controllers/         PullRequestController (valida entrada, delega a modelos, responde JSON)
    routes/              ApiRouter (endpoints -> acciones del controlador)
  client/
    models/              Lógica pura: API, árbol de archivos, split diff, resaltado, fechas
    controllers/         Store observable + PullRequestController y DiffViewController
    views/               Componentes React (solo presentación)
    styles/              Estilos tipo Primer (claro/oscuro según el sistema)
```

API: `GET /api/repository`, `/api/pull/summary`, `/api/pull/files` (`base`, `head`, `repo` opcional) y
`/api/commits/:sha`. El servidor escucha solo en `127.0.0.1` y ejecuta git sin shell.
