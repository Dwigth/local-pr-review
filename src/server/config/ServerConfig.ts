import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ServerOptions } from '../../types';

/** Builds server options from CLI flags (--repo, --port) and env vars (REPO_PATH, PORT, HOST). */
export class ServerConfig {
  static fromEnvironment(argv = process.argv.slice(2), env = process.env): ServerOptions {
    const repo = ServerConfig.readFlag(argv, '--repo') ?? env.REPO_PATH ?? process.cwd();
    return {
      host: env.HOST ?? '127.0.0.1',
      port: Number(ServerConfig.readFlag(argv, '--port') ?? env.PORT ?? 4317),
      defaultRepoPath: resolve(repo),
      clientDistPath: fileURLToPath(new URL('../../../dist/client', import.meta.url)),
    };
  }

  private static readFlag(argv: string[], name: string): string | undefined {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
  }
}
