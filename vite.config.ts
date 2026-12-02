import {fileURLToPath} from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Actions provides owner/repository. This avoids hard-coded Pages paths.
const repository = process.env.GITHUB_REPOSITORY?.split('/').pop();
const base = process.env.GITHUB_PAGES === 'true'
  ? (repository ? `/${repository}/` : '/SBau-/')
  : '/';

export default defineConfig({
 base,
 plugins:[react()],
 build:{rollupOptions:{input:{
  app:fileURLToPath(new URL('./index.html',import.meta.url)),
  microsoftAuth:fileURLToPath(new URL('./microsoft-auth.html',import.meta.url)),
 }}},
});
