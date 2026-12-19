# AGENTS.md — 卷卷比價（給 Codex 與其他 AI 代理）

繁體中文（台灣）、新台幣 TWD、Asia/Taipei。專案背景與規則請先讀 `docs/AI_HANDOFF.md` 和 `README.md`。

## 專案規則（任何修改都要遵守）

- 架構：Vinext + Vite + Cloudflare Worker（Next.js App Router 風格）。Node >= 22.13。不要換框架或升級依賴，除非使用者同意。
- 不要更改 localStorage keys：`jj-recent-v1`、`jj-saved-v1`、`jj-entries-v1`（使用者的舊紀錄存在這裡）。
- 不得放入假商品、假價格、假折扣。`tests/fixtures/` 是測試專用假資料，正式頁面不得匯入。
- 沒有原價或促銷證據就不能標「特惠／折扣」；分級規則見 `docs/AI_HANDOFF.md`。
- 不要啟用付費 API 或付費雲端服務，不要填入憑證。
- 驗證指令：`npm run install:ci`、`npm run typecheck`、`npm test`、`npm run build`。
- `.sites-runtime/`、`.wrangler/`、`dist/`、`node_modules/`、`.env*` 不要 commit。

## 任務：發布到現有 ChatGPT Sites 網站

使用者說「依 AGENTS.md 發布」時，執行以下流程。

- 目標網站（現有，不要建立新網站）：https://juanjuan-price-scout.auburnpixie16.chatgpt.site
- 原始碼：此 repo 的 `main` 最新 commit。

1. 記下要部署的 commit（`git rev-parse HEAD`），先讀 `README.md` 和 `docs/AI_HANDOFF.md`。
2. 用 Sites 外掛流程安裝依賴（`npm run install:ci`），不要升級或更換依賴。
3. `npm run typecheck`、`npm test`、`npm run build` 全部通過才可發布。失敗就停下，把錯誤寫進部署紀錄（第 6 步），不要自行改程式。
4. 這份原始碼沒有綁定現有網站的 project_id。用 Sites 外掛連結到上面那個「現有」網站並更新它。**如果無法確認或連結到現有網站，停下來問使用者，不要建立新網站。**
5. 用 Sites 預覽確認後發布，再用手機與電腦尺寸檢查：
   - 首頁搜尋框下方有「今日日用品好價」，不打字就出現衛生紙、洗衣精等報價卡
   - 狀態列顯示「熱門連鎖比價」「ECPRO 電商博士」筆數
   - 商品圖片正常顯示
   - 搜尋「牙膏」時「商家直接查詢」與 `/api/index-search` 正常回應（先前開發環境無法驗證）
   - 「我的比價」舊紀錄、最近搜尋、收藏仍在
6. **寫部署紀錄**：在 `docs/DEPLOY_LOG.md` 最上方新增一段（格式見該檔），包含日期時間（台灣時間）、部署 commit、網址、每項檢查結果、未驗證項目、錯誤訊息。
   - 建立分支 `deploy-log/<YYYYMMDD-HHMM>`，只 commit `docs/DEPLOY_LOG.md` 與發布必需的設定檔（列出改了什麼），push 該分支。
   - **不要直接 push 到 `main`，不要開 PR**，除非使用者要求。
7. 在對話中簡短回報：成功或失敗、部署的 commit、分支名稱。
