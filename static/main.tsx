// 靜態版（GitHub Pages）入口：只在瀏覽器執行同一個 app/page.tsx。
// 沒有伺服器，所以 /api/search（商家直接查詢）與 /api/index-search（同源後備）不可用，頁面會誠實顯示「未取得」。
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Home from '../app/page';
import '../app/globals.css';
createRoot(document.getElementById('root')!).render(<StrictMode><Home /></StrictMode>);
