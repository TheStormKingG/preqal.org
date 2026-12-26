/* TEMPORARY: a private preview build with no address bar of its own. */
import path from "node:path"; import process from "node:process"; import { defineConfig } from 'vite'; import react from '@vitejs/plugin-react';
const root = process.cwd(); const out = path.resolve(root, process.env.PREVIEW_OUT || 'zz-dist');
export default defineConfig({ root, base:'./', publicDir:false, envDir:'/tmp/noenv',
 define:{'process.env.API_KEY':'""','process.env.GEMINI_API_KEY':'""','import.meta.env.VITE_SUPABASE_URL':'"https://placeholder.supabase.co"','import.meta.env.VITE_SUPABASE_ANON_KEY':'"placeholder"'},
 resolve:{alias:[{find:/.*\/pages\/MDST$/,replacement:root+'/pages/NotFound.tsx'},{find:/.*\/pages\/SEOHealth$/,replacement:root+'/pages/NotFound.tsx'},{find:'@',replacement:root}],dedupe:['react','react-dom','react-is']},
 plugins:[{name:'preview',enforce:'pre',
  transformIndexHtml:{order:'pre',handler:()=>`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Preqal website preview</title><meta name="claude:search" content="Private preview of the preqal.org website with the brand font on every page, a softer glow on Templates, and pull down to refresh."><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"></head><body><div id="root"></div><script type="module" src="/index.tsx"></script></body></html>`},
  transform(c,id){
   if(id.endsWith('/App.tsx')) return c.replace('BrowserRouter as Router','MemoryRouter as Router').replace('<Router>',"<Router initialEntries={[(window as any).__p || '/']}>");
   if(id.endsWith('/components/SlideDeck.tsx')) return c.replace('window.location.reload();','(window as any).__refresh();');
   if(id.endsWith('/index.tsx')&&!id.includes('node_modules')) return c.replace('root.render(','let __k = 0; const __r = () => root.render(').replace('<App />','<App key={__k} />')+"\n__r(); (window as any).__refresh = () => setTimeout(() => { rootElement.style.visibility='hidden'; __k++; __r(); setTimeout(() => { rootElement.style.visibility=''; }, 350); }, 250);";
   if(id.endsWith('/RouteSwipe.tsx')) return c.replace('const { pathname } = useLocation();','const { pathname } = useLocation(); (window as any).__p = pathname;').replace('window.location.pathname','(window as any).__p').replaceAll('navigate(BOTTOM_NAV_ROUTES[next]);','{ (window as any).__p = BOTTOM_NAV_ROUTES[next]; navigate(BOTTOM_NAV_ROUTES[next]); }');
  }},react()],
 build:{outDir:out,emptyOutDir:true,assetsInlineLimit:0,chunkSizeWarningLimit:9000,rollupOptions:{output:{inlineDynamicImports:true,entryFileNames:'app.js',assetFileNames:'[name][extname]'}}} });
