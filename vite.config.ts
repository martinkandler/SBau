import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function prepareDemoAssets() {
  const archive = readFileSync(new URL('./demo-assets.json.gz', import.meta.url));
  const assets: Record<string, string> = JSON.parse(gunzipSync(archive).toString('utf8'));
  const directory = new URL('./src/demo-assets-generated/', import.meta.url);
  mkdirSync(directory, { recursive: true });

  for (const [fileName, content] of Object.entries(assets)) {
    if (!/^[\w.-]+\.(pdf|jpg|png|csv)$/i.test(fileName)) {
      throw new Error(`Ungültiger Musterdateiname: ${fileName}`);
    }
    writeFileSync(new URL(fileName, directory), Buffer.from(content, 'base64'));
  }
}

// GitHub Actions provides owner/repository. This avoids hard-coded Pages paths.
const repository = process.env.GITHUB_REPOSITORY?.split('/').pop();
const base = process.env.GITHUB_PAGES === 'true'
  ? (repository ? `/${repository}/` : '/SBau-/')
  : '/';

export default defineConfig(({ isPreview }) => {
  if (!isPreview) prepareDemoAssets();

  return {
    base,
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          app: fileURLToPath(new URL('./index.html', import.meta.url)),
          microsoftAuth: fileURLToPath(new URL('./microsoft-auth.html', import.meta.url)),
        },
      },
    },
  };
});
