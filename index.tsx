import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// Self-hosted Rubik (same typeface previously loaded from Google Fonts —
// eliminates the render-blocking third-party stylesheet, zero visual change)
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/600.css';
import '@fontsource/rubik/700.css';
import '@fontsource/rubik/800.css';
import './src/index.css';
import { watchForStaleBuild } from './lib/staleBuild';

// A tab opened before a release reloads itself onto it (lib/staleBuild.ts).
watchForStaleBuild();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);