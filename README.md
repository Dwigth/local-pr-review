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

## Tests

```bash
npm test            # Vitest: modelos, API con un repo git temporal y vistas (happy-dom)
npm run test:watch
```

## Agrupar por contexto

En **Files changed**, el selector **Files / Contexts** agrupa el diff por *contextos*. Un contexto tiene un
**título**, una **descripción** y una **lista de archivos**; está pensado para que cada criterio de evaluación
(o de aceptación) de un ticket agrupe los archivos que lo implementan y explique el trabajo hecho en ellos.
Los archivos que ningún contexto menciona aparecen al final en *Files without context*.

La descripción admite párrafos, listas `- `, `**negrita**`, `` `código` `` y referencias al código. Una oración
escrita como enlace apunta a las líneas del diff con una flecha ([LeaderLine](https://anseki.github.io/leader-line/)):
al pasar el cursor se previsualiza y al hacer clic queda fijada (se expande el archivo y se desplaza hasta
el código; `Esc` la quita). Si el código está fuera de pantalla, la oración
muestra `↓ code` o `↑ code` para indicar hacia dónde está.

```markdown
[add() ahora lanza TypeError si un argumento no es número](src/math.js#L2-L4).
[Se eliminó sub()](src/math.js#old-L5-L7) y [main usa mul()](src/main.js#L3).
- Cubierto por `src/math.test.js`
```

`#L10` / `#L10-L20` son líneas de la versión nueva; `#old-L5` de la anterior (líneas eliminadas); sin
ancla apunta al archivo. Un `` `ruta` `` en código que coincide con un archivo del diff también es referencia.

Los contextos se guardan por rama a comparar en `.git/local-pr-review/contexts/<rama>.json` (fuera del
working tree). Se editan desde la interfaz (**New**, lápiz, papelera) o como JSON (**JSON**), y una
herramienta externa puede generarlos a partir del ticket:

```bash
curl -X PUT -H 'Content-Type: application/json' \
  'http://127.0.0.1:4317/api/pull/contexts?head=feature/ticket-42&repo=/ruta/al/repo' \
  -d '{"contexts":[{"title":"AC-1: …","description":"…","files":["src/math.js"]}]}'
```

`id` es opcional (se genera a partir del título). PUT reemplaza todos los contextos de la rama.

## Contextos desde Claude (MCP, skill y agente)

Quien implementó el ticket, persona o IA, ya conoce los criterios de aceptación y el código. Un servidor MCP
permite que Claude (u otro cliente MCP) lea el PR y guarde los contextos directamente, sin que la app esté
abierta; la app los muestra en cuanto se abre.

```bash
npm install
./scripts/install-claude.sh        # MCP local-pr-review + skill review-contexts + agente review-context-writer
```

El script registra el servidor para todos tus proyectos (`claude mcp add --scope user`) y enlaza la skill y
el agente en `~/.claude`. Reinicia Claude Code y, en el repo de la rama a revisar, pide por ejemplo
*"crea los contextos de revisión de esta rama a partir de SHORT-17.md"*, o usa el comando
`/mcp__local-pr-review__create_review_contexts`. `./scripts/install-claude.sh --uninstall` lo deshace.

| Tool | Qué hace |
|---|---|
| `get_pull_request` | Commits, archivos cambiados y los rangos de líneas visibles en el diff, y contextos existentes |
| `get_file_diffs` | Diff de varios archivos con números de línea antiguos y nuevos, para citar `#L…` y `#old-L…` |
| `get_contexts` | Contextos guardados de la rama (JSON) |
| `save_contexts` | Valida contra el diff (archivos y líneas fuera del diff, archivos sin contexto) y guarda; `dry_run` solo valida, `mode: "upsert"` conserva los demás contextos |

`repo` es opcional (por defecto, el directorio donde corre el servidor), igual que `head` (la rama actual) y
`base` (main/master/develop). Para otro cliente MCP: `npx tsx src/mcp/main.ts --repo /ruta/al/repo`.

## Arquitectura (MVC)

```
src/
  types/                 Tipos e interfaces compartidos (servidor y cliente)
  mcp/                   Servidor MCP (stdio) y ReviewContextService: leer el PR y validar/guardar contextos
  server/
    models/              GitRepository, PullRequest, DiffParser, CommitLogParser, GitCommandRunner, ContextStore
    controllers/         PullRequestController y ContextController (validan entrada, delegan, responden JSON)
    routes/              ApiRouter (endpoints -> acciones del controlador)
  client/
    models/              Lógica pura: API, árbol de archivos, split diff, resaltado, fechas
    controllers/         Store observable + PullRequestController y DiffViewController
    views/               Componentes React (solo presentación)
    styles/              Estilos tipo Primer (claro/oscuro según el sistema)
```

API: `GET /api/repository`, `/api/pull/summary`, `/api/pull/files` (`base`, `head`, `repo` opcional),
`/api/commits/:sha` y `GET`/`PUT /api/pull/contexts` (`head`, `repo` opcional). El servidor escucha solo en `127.0.0.1` y ejecuta git sin shell.
