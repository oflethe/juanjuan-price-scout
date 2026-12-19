// 每日日用品好價：分類與查詢關鍵字設定檔。
// 新增品項只要在 dailyItems 加一筆；include / exclude 用來過濾資料源回傳的不相關商品（例如衛生紙架、面紙盒套）。
export type DailyGroup = '衛生清潔' | '洗衣清潔' | '個人清潔' | '廚房居家';
export const dailyGroups: DailyGroup[] = ['衛生清潔', '洗衣清潔', '個人清潔', '廚房居家'];

export type DailyItem = {
  id: string;
  name: string;
  group: DailyGroup;
  /** 送到資料源的查詢字；每個關鍵字 × 每個資料源 = 一次請求，請保持精簡。 */
  queries: string[];
  /** 商品名稱必須符合（任一）。 */
  include: RegExp;
  /** 商品名稱符合就排除（配件、收納、不同子類）。 */
  exclude?: RegExp;
  /** 核心品項：「全部」分頁首次載入只查這些。 */
  core?: boolean;
};

const accessories = /(客製|廣告|禮品|贈品達人|印刷|旅行|寵物|貓用|犬用|狗狗|ciao|架|收納|盒套|面紙套|支架|掛勾|置物|吊掛|分裝瓶|空瓶|按壓頭|壓頭|起泡瓶|貼紙|玩具|模型|試用包|旅行組)/;

export const dailyItems: DailyItem[] = [
  { id: 'tissue-draw', name: '抽取式衛生紙', group: '衛生清潔', core: true, queries: ['抽取式衛生紙'],
    include: /衛生紙|抽取式/, exclude: new RegExp(accessories.source + '|捲筒|廚房|濕紙巾|濕巾') },
  { id: 'tissue-roll', name: '捲筒衛生紙', group: '衛生清潔', queries: ['捲筒衛生紙'],
    include: /捲筒|捲衛生紙|滾筒衛生紙/, exclude: new RegExp(accessories.source + '|抽取|廚房|濕紙巾') },
  { id: 'kitchen-towel', name: '廚房紙巾', group: '衛生清潔', queries: ['廚房紙巾'],
    include: /廚房/, exclude: accessories },
  { id: 'wet-wipes', name: '濕紙巾', group: '衛生清潔', queries: ['濕紙巾'],
    include: /濕紙巾|濕巾/, exclude: new RegExp(accessories.source + '|加熱器|保溫') },
  { id: 'facial-tissue', name: '面紙', group: '衛生清潔', queries: ['盒裝面紙'],
    include: /面紙/, exclude: new RegExp(accessories.source + '|濕') },

  { id: 'laundry-liquid', name: '洗衣精', group: '洗衣清潔', core: true, queries: ['洗衣精'],
    include: /洗衣精|洗衣液|洗衣凝露/, exclude: new RegExp(accessories.source + '|洗衣機槽|膠囊|洗衣球|洗衣粉') },
  { id: 'laundry-pods', name: '洗衣膠囊', group: '洗衣清潔', queries: ['洗衣膠囊'],
    include: /膠囊|洗衣球|洗衣凝珠/, exclude: accessories },

  { id: 'toothpaste', name: '牙膏', group: '個人清潔', core: true, queries: ['牙膏'],
    include: /牙膏/, exclude: new RegExp(accessories.source + '|牙膏擠|擠牙膏|牙刷架') },
  { id: 'body-wash', name: '沐浴乳', group: '個人清潔', core: true, queries: ['沐浴乳'],
    include: /沐浴乳|沐浴露|沐浴精|沐浴膠/, exclude: accessories },
  { id: 'shampoo', name: '洗髮精', group: '個人清潔', queries: ['洗髮精'],
    include: /洗髮精|洗髮乳|洗髮露/, exclude: new RegExp(accessories.source + '|寵物|狗|貓') },
  { id: 'toothbrush', name: '牙刷', group: '個人清潔', queries: ['牙刷'],
    include: /牙刷/, exclude: new RegExp(accessories.source + '|刷頭|電動|牙刷架|消毒') },
  { id: 'hand-soap', name: '洗手乳', group: '個人清潔', queries: ['洗手乳'],
    include: /洗手乳|洗手慕斯|洗手液/, exclude: new RegExp(accessories.source + '|自動|感應|給皂機') },

  { id: 'dish-soap', name: '洗碗精', group: '廚房居家', core: true, queries: ['洗碗精'],
    include: /洗碗精|洗潔精|碗盤/, exclude: new RegExp(accessories.source + '|洗碗機') },
  { id: 'trash-bags', name: '垃圾袋', group: '廚房居家', queries: ['垃圾袋'],
    include: /垃圾袋/, exclude: new RegExp(accessories.source + '|垃圾桶|貓砂|貓|petkit|寵物|配件') },
  { id: 'cleaner', name: '清潔劑', group: '廚房居家', queries: ['清潔劑'],
    include: /清潔劑|清潔噴霧|去污/, exclude: accessories },
];

export const coreItems = dailyItems.filter(i => i.core);
export function itemsForGroup(group: DailyGroup | '全部') {
  return group === '全部' ? coreItems : dailyItems.filter(i => i.group === group);
}
export function matchesItem(title: string, item: DailyItem) {
  const t = title.normalize('NFKC').toLowerCase();
  return item.include.test(t) && !(item.exclude && item.exclude.test(t));
}
