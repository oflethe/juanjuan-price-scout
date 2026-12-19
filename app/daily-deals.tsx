'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, ExternalLink, Plus, Package, AlertCircle, BadgePercent, ChevronDown, Info } from 'lucide-react';
import { indexes, sources, type Offer } from '@/lib/price-sources';
import { dailyGroups, itemsForGroup, type DailyGroup, type DailyItem } from '@/lib/daily-catalog';
import { loadDailyItems, type ItemLoad, type SourceState } from '@/lib/deal-service';
import { classifyDeal, sortDeals, sourceUpdated, tierLabel, windowLabel, type DealRow, type SortKey, type Tier, type WindowHours } from '@/lib/deals';
import { rankByUnit } from '@/lib/unit-spec';

export type AddFromDeal = (offer: Offer, ctx: { query: string; unitInfo?: string }) => void;

const fmt = (n: number) => new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 }).format(n);
const twTime = (iso?: string) => iso ? new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '未知';
const ago = (h?: number) => h === undefined ? '' : h < 1 ? '1 小時內' : h < 24 ? Math.floor(h) + ' 小時前' : Math.floor(h / 24) + ' 天前';
const storeName = (o: Offer) => o.storeName || sources.find(s => s.id === o.source)?.name || '其他商家';
const PAGE = 6;

function DealCard({ row, onAdd }: { row: DealRow; onAdd: AddFromDeal }) {
  const o = row.offer, provider = indexes.find(s => s.id === o.provider);
  const unitInfo = row.unit && row.spec ? row.unit.label + '（' + row.spec.basis + '）' : undefined;
  return <article className={'deal-card tier-' + row.tier}>
    <div className="product-img">{o.image ? <img src={o.image} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} /> : <Package size={30} />}</div>
    <div className="deal-body">
      <div className="deal-tags"><span className="offer-source">{storeName(o)}</span><span className={'tier-badge ' + row.tier}>{tierLabel[row.tier]}</span></div>
      <h3 title={o.title}>{o.title}</h3>
      <div className="deal-meta">品牌 {row.brand || '未知'} · 規格 {row.spec ? row.spec.basis.split(' = ')[0] : '未知'}{row.spec?.ply ? ' · ' + row.spec.ply + '層' : ''}</div>
      <div className="offer-price-line"><strong className="price">NT$ {fmt(o.price)}</strong>
        {row.discount && o.listPrice && <><del>NT$ {fmt(o.listPrice)}</del><span className="save">-{Math.round(row.discount.pct * 100)}% 省 {fmt(row.discount.save)}</span></>}
      </div>
      {row.unit && row.spec
        ? <div className="unit-line"><b>{row.unit.label}</b><span>{row.spec.basis}・純商品價，不含運費</span></div>
        : <div className="unit-line muted">{row.spec?.issues[0] || '規格未標示，無法換算單位價'}</div>}
      {row.spec && row.unit && row.spec.issues.length > 0 && <div className="unit-line muted">{row.spec.issues.join('；')}</div>}
      {row.conditions.length > 0 && <div className="cond-chips">{row.conditions.map(c => <span key={c}>⚠ {c}</span>)}</div>}
      {o.promoText && <div className="promo-text">促銷：{o.promoText}{o.promoEnd ? '（至 ' + twTime(o.promoEnd) + '）' : ''}</div>}
      {row.reasons.length > 0 && <div className="reason">{row.reasons.join('；')}</div>}
      <div className="deal-time">資料更新 {twTime(sourceUpdated(o))}{row.ageHours !== undefined ? '（' + ago(row.ageHours) + '）' : ''} · 來源 {provider ? <a href={provider.url} target="_blank" rel="noopener noreferrer">{provider.name}</a> : '商家頁面'}</div>
      <div className="offer-actions"><a href={o.url} target="_blank" rel="noopener noreferrer">商品頁 <ExternalLink size={14} /></a><button onClick={() => onAdd(o, { query: row.item.name, unitInfo })}><Plus size={15} /> 加入比價</button></div>
    </div>
  </article>;
}

function CardList({ rows, onAdd }: { rows: DealRow[]; onAdd: AddFromDeal }) {
  const [n, setN] = useState(PAGE);
  return <><div className="deal-grid">{rows.slice(0, n).map(r => <DealCard key={r.item.id + r.offer.id} row={r} onAdd={onAdd} />)}</div>
    {rows.length > n && <button className="more" onClick={() => setN(x => x + PAGE * 2)}>再顯示 {Math.min(PAGE * 2, rows.length - n)} 筆（共 {rows.length}）<ChevronDown size={16} /></button>}</>;
}

export default function DailyDeals({ onAdd }: { onAdd: AddFromDeal }) {
  const [group, setGroup] = useState<DailyGroup | '全部'>('全部');
  const [itemId, setItemId] = useState('all');
  const [windowH, setWindowH] = useState<WindowHours>(24);
  const [store, setStore] = useState('all');
  const [sort, setSort] = useState<SortKey>('recommended');
  const [loads, setLoads] = useState<Record<string, ItemLoad>>({});
  const [loading, setLoading] = useState<string[]>([]);
  const [showPending, setShowPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const busy = useRef(new Set<string>());

  const items = useMemo(() => itemsForGroup(group), [group]);
  const load = useCallback(async (list: DailyItem[], force = false) => {
    const todo = list.filter(i => force || !busy.current.has(i.id));
    if (!todo.length) return;
    todo.forEach(i => busy.current.add(i.id));
    setLoading(old => [...new Set([...old, ...todo.map(i => i.id)])]);
    await loadDailyItems(todo, { force, onItem: l => { setLoads(old => ({ ...old, [l.item.id]: l })); setLoading(old => old.filter(x => x !== l.item.id)); } });
    setNow(Date.now());
  }, []);
  useEffect(() => { void load(items.filter(i => !loads[i.id])); }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const viewItems = items.filter(i => itemId === 'all' || i.id === itemId);
  const rows = useMemo(() => viewItems.flatMap(i => (loads[i.id]?.offers ?? []).map(o => classifyDeal(o, i, now, windowH))), [viewItems, loads, now, windowH]);
  const stores = [...new Map(rows.map(r => [r.offer.storeName || r.offer.source, storeName(r.offer)])).entries()];
  const filtered = rows.filter(r => store === 'all' || (r.offer.storeName || r.offer.source) === store);
  const by = (t: Tier) => sortDeals(filtered.filter(r => r.tier === t), sort);
  const confirmed = by('confirmed'), conditional = by('conditional'), reference = by('reference'), pending = by('pending');
  const active = [...confirmed, ...conditional, ...reference];
  const isLoading = viewItems.some(i => loading.includes(i.id));
  const srcState: SourceState[] = indexes.map(src => {
    const st = viewItems.map(i => loads[i.id]?.sources.find(s => s.provider === src.id)).filter(Boolean) as SourceState[];
    const count = st.reduce((n, s) => n + s.count, 0), ok = st.some(s => s.status !== 'unavailable');
    return { provider: src.id, status: !st.length ? 'loading' : ok ? (count ? 'ok' : 'empty') : 'unavailable', count, message: '', fetchedAt: st.find(s => s.fetchedAt)?.fetchedAt, cached: st.length > 0 && st.every(s => s.cached) };
  });
  const allDown = srcState.every(s => s.status === 'unavailable');
  const fetchedAt = srcState.map(s => s.fetchedAt).filter(Boolean).sort().pop();

  const ranked = sort === 'unit' ? rankByUnit(active, r => r) : null;

  return <section className="panel deals-panel" id="daily-deals" aria-labelledby="deals-title">
    <div className="section-head">
      <div><h2 id="deals-title"><span className="mini-icon"><BadgePercent size={19} /></span> 今日日用品好價</h2>
        <p>不用搜尋，直接看補貨用品。只列{windowLabel[windowH]}更新的報價；價格為資料源報價，非結帳價。</p></div>
      <button className="outline" onClick={() => void load(viewItems, true)} disabled={isLoading}><RefreshCw size={16} className={isLoading ? 'spin' : ''} />{isLoading ? '更新中' : '重新整理'}</button>
    </div>

    <p className="deal-mobile-note">只列{windowLabel[windowH]}更新的報價；非結帳價。</p>
    <div className="tabs deal-tabs" role="tablist">{(['全部', ...dailyGroups] as const).map(g => <button key={g} role="tab" aria-selected={group === g} className={group === g ? 'selected' : ''} onClick={() => { setGroup(g); setItemId('all'); setStore('all'); }}>{g}</button>)}</div>
    <div className="item-chips">{[{ id: 'all', name: group === '全部' ? '五大常用品' : '全部品項' }, ...items].map(i => <button key={i.id} className={itemId === i.id ? 'selected' : ''} onClick={() => setItemId(i.id)}>{i.name}{i.id !== 'all' && loads[i.id] ? <small> {loads[i.id].offers.length}</small> : null}</button>)}</div>

    <div className="deal-controls">
      <label>時效<select value={windowH} onChange={e => setWindowH(Number(e.target.value) as WindowHours)}>{([24, 48, 168] as WindowHours[]).map(w => <option key={w} value={w}>{windowLabel[w]}{w === 24 ? '（預設）' : '（參考）'}</option>)}</select></label>
      <label>平台<select value={store} onChange={e => setStore(e.target.value)}><option value="all">所有平台</option>{stores.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>
      <label>排序<select value={sort} onChange={e => setSort(e.target.value as SortKey)}><option value="recommended">優惠優先</option><option value="price">價格低到高</option><option value="unit">每單位價（同規格比）</option><option value="newest">最新更新</option><option value="store">依平台</option></select></label>
    </div>

    <div className="auto-status">{srcState.map(s => { const src = indexes.find(x => x.id === s.provider)!; return <a key={s.provider} href={src.url} target="_blank" rel="noopener noreferrer" className={'status ' + (isLoading && s.status === 'loading' ? 'pending' : s.status === 'ok' ? 'good' : s.status === 'empty' ? '' : s.status === 'loading' ? 'pending' : 'unavailable')}><i />{src.name} · {s.status === 'loading' ? '查詢中' : s.status === 'unavailable' ? '無法連線' : s.count + ' 筆'}{s.cached ? '（快取）' : ''}</a>; })}
      {fetchedAt && <span className="status"><i />抓取時間 {twTime(fetchedAt)}</span>}</div>

    {isLoading && !rows.length ? <div className="empty"><div className="empty-icon"><RefreshCw size={26} className="spin" /></div><h3>正在取得日用品報價…</h3><p>一次只查少量品項，結果會陸續出現。</p></div>
      : allDown && !rows.length ? <div className="empty"><div className="empty-icon"><AlertCircle size={27} /></div><h3>資料來源目前無法連線</h3><p>沒有取得任何報價，因此不顯示價格。稍後再試，或直接用上方搜尋。</p><button className="outline" onClick={() => void load(viewItems, true)}><RefreshCw size={16} />重新查詢</button></div>
      : ranked ? <>
        <div className="deal-note"><Info size={16} />單位價只在「同品項、同單位、同層數／包裝」內排名；純商品價，不含運費與折扣。</div>
        {ranked.groups.map(g => <div key={g.key} className="tier-block"><h3 className="tier-title">{viewItems.find(i => g.key.startsWith(i.id + '|'))?.name}・{g.label} <small>{g.rows.length} 筆</small></h3><CardList rows={g.rows} onAdd={onAdd} /></div>)}
        {ranked.unranked.length > 0 && <div className="tier-block"><h3 className="tier-title">無法換算，需手動確認規格 <small>{ranked.unranked.length} 筆</small></h3><CardList rows={ranked.unranked} onAdd={onAdd} /></div>}
        {!active.length && <div className="empty small"><h3>{windowLabel[windowH]}沒有可比較的報價</h3></div>}
      </> : <>
        <div className="tier-block"><h3 className="tier-title"><span className="tier-badge confirmed">已確認優惠</span> 有原價或促銷證據 <small>{confirmed.length} 筆</small></h3>
          {confirmed.length ? <CardList rows={confirmed} onAdd={onAdd} /> : <div className="empty small"><h3>目前沒有確認的特惠</h3><p>{windowLabel[windowH]}的報價都沒有可信原價或促銷資訊。以下為近期參考價，不代表折扣。</p></div>}</div>
        {conditional.length > 0 && <div className="tier-block"><h3 className="tier-title"><span className="tier-badge conditional">條件式優惠</span> 需會員、券、指定卡或滿額 <small>{conditional.length} 筆</small></h3><CardList rows={conditional} onAdd={onAdd} /></div>}
        <div className="tier-block"><h3 className="tier-title"><span className="tier-badge reference">近期參考價</span> 無折扣證據，僅供比價 <small>{reference.length} 筆</small></h3>
          {reference.length ? <CardList rows={reference} onAdd={onAdd} /> : <div className="empty small"><h3>{windowLabel[windowH]}沒有更新的報價</h3><p>{windowH < 168 ? <>可以<button className="link-btn" onClick={() => setWindowH(windowH === 24 ? 48 : 168)}>改看{windowLabel[windowH === 24 ? 48 : 168]}的參考價</button>。</> : '請稍後重新整理或使用上方搜尋。'}</p></div>}</div>
      </>}

    {pending.length > 0 && <div className="tier-block pending-block">
      <button className="pending-toggle" onClick={() => setShowPending(x => !x)} aria-expanded={showPending}><span className="tier-badge pending">待確認</span> 舊報價、日期不明或活動過期 {pending.length} 筆，不列入排行 <ChevronDown size={16} /></button>
      {showPending && <CardList rows={pending} onAdd={onAdd} />}
    </div>}
    <p className="disclaimer">資料來源：<a href="https://shop.penguindriver.com/api" target="_blank" rel="noopener noreferrer">熱門連鎖比價</a>、<a href="https://ecpro.tw/ai" target="_blank" rel="noopener noreferrer">ECPRO 電商博士</a>。「資料更新」為資料源的報價時間，「抓取時間」為本站讀取時間。蝦皮、屈臣氏、康是美目前沒有可靠自動報價，請用下方商家入口確認。</p>
  </section>;
}
