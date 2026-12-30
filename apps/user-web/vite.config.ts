import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@mithra/analytics-sdk': path.resolve(__dirname, '../../packages/analytics-sdk/src/index.ts'),
      '@mithra/api-client': path.resolve(__dirname, '../../packages/api-client/src/index.ts'),
      '@mithra/shared-utils': path.resolve(__dirname, '../../packages/shared-utils/src/index.ts'),
      '@mithra/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@mithra/types': path.resolve(__dirname, '../../packages/types/src/index.ts'),
      '@mithra/pure-vakya': path.resolve(__dirname, '../../engines/pure-vakya/typescript/src/index.ts'),
      '@mithra/astronomical-supplement': path.resolve(__dirname, '../../engines/astronomical-supplement/typescript/src/index.ts'),
    },
  },
  optimizeDeps: {
    exclude: ['@mithra/analytics-sdk', '@mithra/api-client', '@mithra/shared-utils', '@mithra/ui', '@mithra/types', '@mithra/pure-vakya', '@mithra/astronomical-supplement'],
  },
  server: {
    port: 5173,
    host: true,
  },
});
