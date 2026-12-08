/** Runtime options for the local HTTP server. */
export interface ServerOptions {
  host: string;
  port: number;
  defaultRepoPath: string;
  clientDistPath: string;
}
