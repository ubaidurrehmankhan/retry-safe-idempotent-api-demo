import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite configuration for React 19 frontend.
 *
 * API MASTERY: Development Server Configuration
 *
 * BAD PRACTICE: Hardcoding API URLs or not configuring CORS properly
 * leads to connection issues between frontend and backend containers.
 *
 * GOOD PRACTICE: Use environment variables for API URL and configure
 * the dev server to listen on all interfaces (host: true) for Docker.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
