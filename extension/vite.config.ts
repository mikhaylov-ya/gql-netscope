import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import webExtension from 'vite-plugin-web-extension';

export default defineConfig({
  plugins: [
    preact(),
    webExtension({
      manifest: './src/manifest.json',
      additionalInputs: ['src/devtools/index.html', 'src/devtools/panel.html'],
    }),
  ],
  build: {
    target: 'esnext',
    minify: false, // Disable minify for now to simplify debugging
  },
});
