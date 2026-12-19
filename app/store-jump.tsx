'use client';
import { ExternalLink } from 'lucide-react';
import { sources } from '@/lib/price-sources';

// 一鍵跳轉：帶入關鍵字開各站搜尋（手機上蝦皮、momo、酷澎等連結通常會直接開 App）。
// 常用站放前面；有自動報價的站也列，方便看即時價格與優惠券。
const order = ['shopee', 'momo', 'pchome', 'coupang', 'watsons', 'cosmed', 'carrefour', 'px', 'costco', 'poya', 'yahoo', 'books', 'official'];
const label: Record<string, string> = { shopee: '蝦皮', momo: 'momo', pchome: 'PChome', costco: '好市多', official: '品牌官網', yahoo: 'Yahoo', books: '博客來' };
export default function StoreJump({ query }: { query: string }) {
  const list = order.map(id => sources.find(s => s.id === id)!).filter(Boolean);
  return <section className="jump-bar" aria-label="到各購物站看即時價格">
    <div className="jump-head"><b>到各站看即時價格</b><span>已帶入「{query}」，點一下直接開該站搜尋結果</span></div>
    <div className="jump-list">{list.map(s => <a key={s.id} href={s.url(query)} target="_blank" rel="noopener noreferrer" style={{ background: s.color }}>{label[s.id] || s.name}<ExternalLink size={13} /></a>)}</div>
  </section>;
}
