import { defineConfig } from 'vite';

export default defineConfig({
  // مسارات نسبية لتعمل على أي استضافة ثابتة (جذر أو مسار فرعي)
  base: './',
  server: {
    allowedHosts: true,
  },
  preview: {
    allowedHosts: true,
  },
});
