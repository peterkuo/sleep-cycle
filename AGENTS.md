# sleep-cycle 專案規則

此為獨立的 GitHub Pages 純靜態 Web App：**Sleep Cycle Calc／睡眠週期算盤**（9 人陪審團公投榜 #041）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。溝通使用繁體中文（台灣）。

## 本專案定位與設計原則

- **類型歸類**：**(C) 可泛化全球工具**（無硬法規／硬格式地區限制，公開清單不標記 `data-region`）。
- **80/20 核心**：以 90 分鐘平均睡眠週期（可於「？」調整 80–110 分）與入睡緩衝時間（預設 15 分）反推最佳入睡與起床時間點，提供 3 種模式（幾點起床／幾點入睡／現在就睡）、純內嵌 SVG 週期軸、RFC 5545 `.ics` 行事曆就寢提醒、可選分頁內倒數提醒（附柔和 Web Audio 提示音）與一鍵 JSON 設定備份還原。
- **視覺與品味**：對齊 `../webapp-kit/docs/TASTE.md`，無印風格低彩度暮紙淺色＋靜夜深色主題（跟隨系統或手動切換），等寬數字防抖動，零外部 CDN，零廉價 emoji 圖示。
- **分享歸類（R053）**：屬於「帶參數計算／計畫型工具」，於選定結果提醒卡提供「分享」按鈕，輸出完整文字摘要與 `#mode=...&time=...&latency=...&cycles=...` 深連結。
- **瀏覽器限制誠實告知**：純靜態網頁於 iOS Safari 鎖屏或關閉分頁後無法保證背景鬧鈴，因此預設提供可離線下載的 `.ics` 行事曆提醒（含 `VALARM` 與選用每日重複），並於介面明示限制。
- **目前發表標記**：`v001 · Beta`（`version.js` 嚴守 `v001`，`Beta` 與 `by TaiOne` 分別以獨立純文字顯示於頁首）。

## 交付與維護

- 每次改動交付內容前先核對 `origin/main` 與專案鎖，執行 `node tools/prepare-preview.mjs` 編版並重建 `offline.html`，通過 `node --test tools/verify.mjs` 與共用庫 `stability-lint.mjs`／`stability-smoke.mjs` 後再預覽。
- 本 App 首發採 **GH 單線發布解耦模式**：開發對話僅完成本機驗收、`git commit`、登記 Local `catalog.mjs` 與釋鎖，GitHub 建倉、推送與公開目錄投遞統一交由「GH 發布員」處理。
- 正式版（移除 `Beta`）前須通過 5 角色黑盒假人驗貨（Persona QA）。
- 嚴守 `docs/KNOWLEDGE.md` 四層結構，不覆蓋自訂 `icons/app-*.png`。
