import { resolve } from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { RepositoryRegistry } from '../server/models/RepositoryRegistry';
import { ContextMcpServer } from './ContextMcpServer';
import { ReviewContextService } from './ReviewContextService';

// stdout carries the MCP protocol: diagnostics go to stderr only.
const flag = process.argv.indexOf('--repo');
const defaultRepo = resolve(flag >= 0 && process.argv[flag + 1] ? process.argv[flag + 1]! : (process.env.REPO_PATH ?? process.cwd()));
const service = new ReviewContextService(new RepositoryRegistry(defaultRepo), defaultRepo);

await new ContextMcpServer(service).server.connect(new StdioServerTransport());
console.error(`local-pr-review MCP server ready (default repo: ${defaultRepo})`);
