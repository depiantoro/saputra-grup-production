import { defineConfig } from 'vite';
export default defineConfig(({ mode }) => ({ base: mode === 'production' ? '/saputra-grup-production/' : '/' }));
