'use client';
import { useState } from 'react';
import { Package, Crown, ExternalLink, AlertTriangle } from 'lucide-react';
import type { Offer } from '@/lib/price-sources';
import { pickCheapest } from '@/lib/cheapest';

const fmt = (n: number) => new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 }).format(n);
const day = (iso?: string) => iso ? new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '未知';

/** 搜尋結果最上方：每個商家一張大卡（圖、商家、價格、是否需券），整張點下去就開商品頁。 */
export default function CheapestView({ offers, query, loading }: { offers: Offer[]; query: string; loading: boolean }) {
  const [noCoupon, setNoCoupon] = useState(false);
  const [by, setBy] = useState<'price' | 'unit'>('price');
  const { picks, unitAvailable } = pickCheapest(offers, query, { excludeConditional: noCoupon, by });
  if (!picks.length && loading) return <section className="panel cheap-panel"><h2 className="cheap-h">哪個站最便宜？</h2><p className="cheap-sub">查詢中…</p></section>;
  return <section className="panel cheap-panel" aria-labelledby="cheap-title">
    <div className="cheap-head">
      <div><h2 className="cheap-h" id="cheap-title">哪個站最便宜？</h2>
        <p className="cheap-sub">每個商家只列最便宜的一筆（近 7 天報價）。點卡片直接開商品頁。</p></div>
      <div className="cheap-ctrl">
        {unitAvailable && <div className="seg" role="group" aria-label="排序依據"><button className={by === 'price' ? 'on' : ''} onClick={() => setBy('price')}>看總價</button><button className={by === 'unit' ? 'on' : ''} onClick={() => setBy('unit')}>看單位價</button></div>}
        <label className="cheap-toggle"><input type="checkbox" checked={noCoupon} onChange={e => setNoCoupon(e.target.checked)} /> 不看需券／會員價</label>
      </div>
    </div>
    {!picks.length ? <div className="empty small"><h3>{noCoupon ? '排除需券價後沒有報價' : '近 7 天沒有符合的報價'}</h3><p>可以看下方完整列表（含較舊報價），或換個商品名稱。</p></div> :
      <div className="cheap-grid">{picks.map((p, i) => {
        const o = p.offer;
        const top = by === 'unit' ? i === 0 : o.price === picks[0].offer.price;
        return <a key={p.storeKey} className={'cheap-card' + (top ? ' best' : '')} href={o.url} target="_blank" rel="noopener noreferrer" aria-label={`${p.storeName} NT$ ${o.price}，開啟商品頁`}>
          {top && <span className="best-tag"><Crown size={14} /> {by === 'unit' ? '單位價最低' : '最便宜'}</span>}
          <div className="cheap-img">{o.image ? <img src={o.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : null}<Package size={36} className="ph" /></div>
          <div className="cheap-store" style={{ background: p.color }}>{p.storeName}</div>
          <div className="cheap-price">NT$ {fmt(o.price)}</div>
          {p.unit && <div className="cheap-unit">{p.unit.label}</div>}
          {p.conditions.length
            ? <div className="coupon need"><AlertTriangle size={14} /> 需{p.conditions.join('、').replace(/需/g, '')}・可能搶不到</div>
            : <div className="coupon ok">未標示需券</div>}
          <div className="cheap-title">{o.title}</div>
          <div className="cheap-meta"><span>更新 {day(o.provider ? o.updatedAt : o.checkedAt)}{p.count > 1 ? ` · 該站共 ${p.count} 筆` : ''}</span><span className="go">去買 <ExternalLink size={13} /></span></div>
        </a>;
      })}</div>}
    <p className="cheap-note">價格為資料源報價，未含運費；不同規格請看品名{unitAvailable ? '或切換「看單位價」' : ''}。資料源不提供優惠券資訊，是否需券只依品名判斷。</p>
  </section>;
}
