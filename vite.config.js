import { defineConfig } from 'vite';
export default defineConfig(({ mode }) => ({
  base: process.env.TARGET_ANDROID === '1' ? '/' : mode === 'production' ? '/saputra-grup-production/' : '/',
}));
