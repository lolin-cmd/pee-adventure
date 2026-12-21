import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages, in Capacitor
// (Android/iOS WebView) and from any static host.
export default defineConfig({ base: './' });
