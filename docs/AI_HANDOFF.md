# 卷卷比價 V3 交接紀錄（AI_HANDOFF）

最後更新：2026-12-19（Asia/Taipei）。基準：V2 commit `545efb32b66ac9614058491d7ff747d9a033406f`（交接 ZIP），本機 Git 第一個 commit 為 V2 原樣。

## V3 做了什麼

首頁搜尋框下方新增「今日日用品好價」區（`app/daily-deals.tsx`），不用輸入關鍵字即可瀏覽日用品報價。V2 搜尋、商家篩選、較舊報價提醒、加入比價、手動運費／折扣、localStorage（`jj-recent-v1`、`jj-saved-v1`、`jj-entries-v1`）都保留。

| 檔案 | 角色 |
|---|---|
| `lib/daily-catalog.ts` | 分類／品項／查詢關鍵字／include、exclude 過濾設定檔。新增品項只改這裡。 |
| `lib/unit-spec.ts` | 規格解析、單位價、同組排名（`parseSpec`、`unitPrice`、`rankByUnit`、`detectBrand`）。 |
| `lib/deals.ts` | 優惠分級（已確認／條件式／近期參考／待確認）、時效、排序。 |
| `lib/deal-service.ts` | 有限併發（3）、逾時、10 分鐘 TTL 快取（記憶體＋sessionStorage）、來源狀態。 |
| `app/daily-deals.tsx` | 首頁好價 UI。 |
| `app/page.tsx` | 只做小幅整合：導覽「日用品好價」、無查詢時顯示好價區、`addEntry` 可帶品項與單位價說明。 |
| `app/api/index-search/route.ts` | 加入 isolate 內 10 分鐘快取（保留原始更新時間）。 |
| `lib/price-sources.ts` / `lib/index-providers.ts` | `Offer` 新增選填 `promoText/promoStart/promoEnd`；正規化會讀常見促銷欄位（目前兩個 API 都沒有提供）。 |
| `tests/unit-spec.test.ts`、`tests/deals.test.ts` | 新測試；`tests/fixtures/` 為明確標示的假資料，正式頁面不匯入。 |
| `scripts/check-daily-live.ts` | 真實 API 實查腳本。 |
| `docs/live-check-2026-12-19.txt` | 2026-12-19 實查原始輸出。 |

## 規則（改動前請先讀）

- **時間分兩欄**：`updatedAt` = 資料源的報價更新時間；`checkedAt` = 本站抓取時間。時效判斷只看 `updatedAt`。快取命中不會刷新任何時間。
- **分級**（`classifyDeal`）：
  - 無更新時間、超過時效（預設 24h，可切 48h／7 天）、活動已過期、活動未開始 → `pending`（預設收合，不進排行）。
  - 原價 > 現價且折扣 1%–70% → 視為折扣；> 70% 視為虛高原價，不採用。
  - 有折扣或資料源促銷文字：如果有會員、信用卡、券、滿額、任選 N 件、App 等條件 → `conditional`；否則 → `confirmed`。
  - 其他 → `reference`（不顯示折扣字樣）。
  - 「6 款任選」是口味選擇，不算條件（已有測試）。
- **單位價**：只用標題明確寫出的數字。多個不同規格、多個不一致數量、`+` 組合、買一送一 → `comparable=false`，不排名。含贈品可算，但標示「未計入贈品」。
  - 分組鍵 = 品項 + 單位（抽／張／片(PC)／ml／g／顆／支）+ 衛生紙類的層數 + 盒裝／補充包。只有同組才互相排名。
  - 層數未標示的衛生紙自成一組，並標示「層數未標示」。
  - 家樂福的「100PC」歸入「片」單位，不與「抽」混比。
  - 單位價是純商品價，不含運費與折扣，不是實付價。
- 垃圾袋目前不換算（尺寸、張數、重量混用）。

## 資料源（2026-12-19 實測）

| 來源 | 端點 | 欄位 | 條款／限制 |
|---|---|---|---|
| 熱門連鎖比價 | `GET https://shop.penguindriver.com/api/search?q=` | `results[]`: id, name, price, origin_price, store, url, updated_at, cat, page；另有 `sponsor` 廣告欄位（本站不顯示） | CORS `*`；每次最多 20 筆；家樂福、PChome、Costco 等今日有更新。`llms.txt` 說明資料為每日價格紀錄；另有 `/deals.md`（降價 3% 以上或 30 天新低），尚未串接。 |
| ECPRO 電商博士 | `GET https://ecpro.tw/api/v1/products?q=` | `offers[]`: id, channel, title, price, list_price, url, image, store_domain, updated_at | CORS 開放；官方說明「供研究與一般用途免費使用，請註明來源 ecpro.tw；大量商業使用請來信洽談」。每次 10 筆（`max` 參數無效）；官網類資料常為 2026-07 的舊資料。`/api/v1/deals?type=discount` 實測對日用品與一般搜尋結果相同，未採用。 |

兩個 API 都**沒有**促銷期間、會員價或優惠券欄位。因此「已確認優惠」目前只能來自「原價 > 現價」。

蝦皮、屈臣氏、康是美：沒有可合法使用的公開報價 API，仍只提供搜尋入口。V3 沒有自動查價這三家。

## 實查結果（2026-12-19 23:22 台灣時間，`docs/live-check-2026-12-19.txt`）

| 品項 | 去重後相關筆數 | 24h 已確認／條件式／參考／待確認 | 7 天內 | 可換算單位價 |
|---|---|---|---|---|
| 抽取式衛生紙 | 26（penguin 20、ecpro 7） | 0／0／17／9 | 20 | 22/26 |
| 捲筒衛生紙 | 6 | 0／0／4／2 | 4 | 3/6 |
| 廚房紙巾 | 10 | 0／0／4／6 | 4 | 7/10 |
| 濕紙巾 | 10 | **1**／0／0／9 | 1 | 8/10 |
| 面紙 | 3 | 0／0／1／2 | 1 | 3/3 |
| 洗衣精 | 29 | 0／0／15／14 | 21 | 23/29 |
| 洗衣膠囊 | 13 | 0／0／6／7 | 7 | 9/13 |
| 牙膏 | 25 | 0／0／6／19 | 20 | 17/25 |
| 沐浴乳 | 10 | 0／0／2／8 | 6 | 10/10 |
| 洗髮精 | 27 | 0／0／13／14 | 20 | 22/27 |
| 牙刷 | 10 | 0／0／1／9 | 2 | 2/10 |
| 洗手乳 | 9 | 0／0／0／9 | 2 | 5/9 |
| 洗碗精 | 9（penguin **0 筆**，只有 ecpro 舊資料） | 0／0／0／9 | 0 | 7/9 |
| 垃圾袋 | 8（penguin 0 筆，含寵物用品，已加排除） | 0／0／0／8 | 0 | 不換算 |
| 清潔劑（當時查「浴室清潔劑」，之後改為「清潔劑」） | 10 | 0／0／0／10 | 2 | 10/10 |

唯一的「已確認優惠」：好市多 Costco 舒潔 淨99抗菌濕紙巾 15張 × 36入，NT$519（原價 NT$649，-20%），換算 NT$96.11／100張。

這只是當天的測試紀錄，不代表之後的資料量。

## 已驗證／未驗證

已驗證：
- `npm run typecheck`
- `npm test`：3 個測試檔
- `npm run build`
- Playwright 桌機 1366×900、iPhone 13、iPad 首頁測試：
  - 首次載入 10 個 API 請求
  - 分類切換、每單位價分組、7 天時效、加入比價（帶單位價與報價日）
  - V2 搜尋「牙膏」29 筆
  - V2 商家篩選、最近搜尋／收藏／舊比價紀錄（NT$350）保留
  - 無水平溢出、無 JS 錯誤

未驗證／限制：
- 開發沙盒中，本機 workerd 的對外 DNS 無法經過代理，所以同源 `/api/index-search`、`/api/search` 在沙盒內回傳「無法連線」（錯誤狀態正確）。部署到 Cloudflare 後的行為沿用 V2，但本次未重新部署驗證。
- 沙盒擋下 PChome 圖片主機（`cs-a.ecimg.tw`），所以截圖中商品圖顯示為預設圖示。正式環境未驗證。
- 未部署、未更新現有 ChatGPT Sites 私站（依指示）。
- iPhone 13 首屏可看到搜尋、好價標題與分類；第一張價格卡約需往下捲一點。iPad／桌機首屏可見價格。

## V3.1（2026-12-20）：哪個站最便宜、拍條碼、以圖搜圖

- `lib/cheapest.ts` + `app/cheapest-view.tsx`：搜尋結果最上方，每個商家一張大卡（圖、商家、價格、單位價、是否需券），整張卡連到商品頁。只用近 7 天且與關鍵字相關的報價；可切「看單位價」（查詢屬於日用品品項時），可勾「不看需券／會員價」。資料源不提供優惠券資訊，「需券」只依品名或促銷文字判斷。
- `lib/barcode.ts` + `app/search-tools.tsx`：「拍條碼找」開相機拍照，用瀏覽器 BarcodeDetector 或 ZXing（`@zxing/browser`，按下才載入）解碼，驗證 EAN/UPC 檢查碼，再查 Open Food Facts／Open Beauty Facts／Open Products Facts（免費、CORS 開放）取得品名後自動搜尋。
  - **限制（2026-12-20 實測）**：這些資料庫的台灣商品很少（Beauty 約 20 筆、Products 約 4 筆），查不到時會提供「用 Google 查這個條碼」。實測 4710114871279 → 「Kleenex Teddy soft」，但比價資料源只有 3 筆舊報價。
- 「以圖搜圖」：連到 Google 智慧鏡頭（免費），找到品名後回來搜尋。站內圖片辨識需付費視覺 API，未經使用者同意不啟用。
- 搜尋結果上方「到各站看即時價格」（`app/store-jump.tsx`）：13 站一鍵帶關鍵字開搜尋頁（手機通常直接開 App）。
- ECPRO 改用 `?compare=` 取得約 20 筆候選（原 `?q=` 約 10 筆），失敗時退回 `?q=`。
- 2026-12-20 實測：PChome 公開搜尋 API v4.3 回 403、v3.3 回 404，也沒有 CORS 標頭，所以「商家直接查詢」在 Worker 版大概也失效；靜態版（`globalThis.__JJ_STATIC__`）不呼叫 `/api/search`。不繞過封鎖。
- 熱門連鎖比價 `/api/product/{id}` 有 `last_90_days`（min/max/avg），可用於「90 天低價」標示，尚未串接。

## 後續建議（依優先序）

1. 熱門連鎖比價 `/deals.md`、`/api/product/{id}`（90 天最低／平均）：若條款允許，可作為「資料源標示降價」證據，並明確標示是資料源的說法。
2. 同款自動識別（條碼／型號），取代目前的標題規格解析。
3. 每日定時更新＋價格歷史（需要 Cloudflare Cron + D1；要先經使用者同意部署架構）。
4. 降價通知、家庭補貨清單。
5. 蝦皮／屈臣氏／康是美：只考慮官方聯盟或 feed；不爬蟲、不繞過登入或 CAPTCHA。
