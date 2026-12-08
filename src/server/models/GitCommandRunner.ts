import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { HttpError } from '../errors/HttpError';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT_BYTES = 512 * 1024 * 1024;

/** Runs git without a shell so ref names can never be interpreted as shell syntax. */
export class GitCommandRunner {
  constructor(private readonly cwd: string) {}

  async run(args: string[]): Promise<string> {
    try {
      const { stdout } = await execFileAsync('git', ['-c', 'core.quotepath=false', '--no-pager', ...args], {
        cwd: this.cwd,
        maxBuffer: MAX_OUTPUT_BYTES,
        encoding: 'utf8',
      });
      return stdout;
    } catch (error) {
      const stderr = (error as { stderr?: string }).stderr?.trim();
      throw HttpError.badRequest(stderr || (error as Error).message);
    }
  }
}
