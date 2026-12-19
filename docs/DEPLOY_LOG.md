# 部署紀錄

## 2026-12-20 00:34（台灣時間）— 中止
- 執行者：Codex
- 預定部署 commit：b08fa2d53c6c5842d640326f62ab051d381e1cdc（已確認 main 未變）
- 網址：https://juanjuan-price-scout.auburnpixie16.chatgpt.site
- typecheck / test / build：同一提交前次通過，本次只複查發布條件。
- 未驗證項目：正式站手機及電腦的好價卡、來源狀態、圖片、牙膏搜尋、商家直接查詢、索引 API、舊紀錄與收藏。
- 原因：仍無 Sites 外掛，無法連結既有網站。網站和兩個報價來源的連線均遭代理拒絕（CONNECT tunnel failed, response 403）。已更新網域設定草稿，未發布或建立網站。

## 2026-12-20 00:13（台灣時間）— 中止
- 執行者：Codex
- 預定部署 commit：b08fa2d53c6c5842d640326f62ab051d381e1cdc
- 網址：https://juanjuan-price-scout.auburnpixie16.chatgpt.site
- typecheck / test / build：全部通過（三組測試）
- 本機檢查：首頁 HTTP 200，含「今日日用品好價」。/api/index-search 缺參數回傳 400，搜尋「牙膏」兩來源皆回傳 HTTP 200、unavailable、0 筆。直接連線兩來源均遭代理拒絕（CONNECT tunnel failed, response 403）。
- 未驗證項目：正式站手機與電腦的好價卡、來源狀態列、圖片、牙膏搜尋、商家直接查詢、索引 API、舊比價紀錄、最近搜尋與收藏。
- 中止原因：此環境沒有 Sites 外掛，專案未綁定 project_id，無法確認並連結既有網站。未建立網站，未發布。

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

## 2026-12-19 — 尚未部署
- 執行者：Claude
- V3 原始碼已推上 GitHub `main`；尚未發布到 ChatGPT Sites。
- 等待 Codex 依 `AGENTS.md` 發布。
