# 部署紀錄

最新的放最上面。每次發布（成功或失敗）都新增一段。

格式：

```
## YYYY-MM-DD HH:MM（台灣時間）— 成功 / 失敗 / 中止
- 執行者：Codex / 使用者 / Claude
- 部署 commit：<完整 hash>
- 網址：https://juanjuan-price-scout.auburnpixie16.chatgpt.site
- typecheck / test / build：通過 / 失敗（錯誤摘要）
- 檢查：
  - 今日日用品好價：✅ / ❌（說明）
  - 資料來源狀態列：✅ / ❌
  - 商品圖片：✅ / ❌
  - 搜尋「牙膏」、商家直接查詢、/api/index-search：✅ / ❌
  - 舊比價紀錄／最近搜尋／收藏：✅ / ❌
- 未驗證項目：
- 錯誤訊息或備註：
```

---

## 2026-12-20 01:10（台灣時間）— 成功（GitHub Pages 靜態版）
- 執行者：Claude（GitHub Actions `Deploy static site to GitHub Pages`）
- 部署 commit：b6794ff67faac6da4dc504591368ea26c61b44f1
- 網址：https://oflethe.github.io/juanjuan-price-scout/
- typecheck / test / build:static：通過（GitHub Actions）
- 檢查（Playwright，桌機 1366×900 與 iPhone 13）：
  - 今日日用品好價：✅ 首次載入 6 張卡片
  - 資料來源狀態列：✅ 熱門連鎖比價 62 筆、ECPRO 39 筆
  - 搜尋「洗衣精」：✅ 30 筆（近 7 天 21 筆）
  - JS 錯誤：無
- 未驗證項目：商品圖片（開發環境擋圖片主機）。
- 備註：靜態版沒有伺服器，「商家直接查詢」與 /api/index-search 不可用。ChatGPT Sites 私站尚未更新（見上方 2026-12-19 紀錄）。

## 2026-12-19 — 尚未部署
- 執行者：Claude
- V3 原始碼已推上 GitHub `main`；尚未發布到 ChatGPT Sites。
- 等待 Codex 依 `AGENTS.md` 發布。
