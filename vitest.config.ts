import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Node by default; DOM tests opt in with a `// @vitest-environment happy-dom` comment.
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    restoreMocks: true,
  },
});
