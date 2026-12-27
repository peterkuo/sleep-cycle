# 專案交接（sleep-cycle）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**
> **目前版本：`v001 · Beta`**（`version.js` 為 `const RELEASE = 'v001';`，頁首獨立純文字顯示 `v001 · Beta by TaiOne`）

## 目標與使用情境
- Top 100 公投榜 #041「健康健身與醫療照護」：**睡眠週期算盤 Sleep Cycle Calc**。
- 對標 Sleep Cycle / SleepyTime，將付費鎖住且常駐耗電的核心計算純化為 100% 純前端離線靜態工具：90 分鐘週期反推入睡／起床時間點、純內嵌 SVG 週期軸、RFC 5545 `.ics` 行事曆就寢提醒、可選分頁內倒數提醒與設定 JSON 備份。
- **裝置優先序**：全裝置工具（行動裝置優先，支援 `390×844` 直向、`844×390` 橫向與 `1280×800` 桌面 RWD）。
- **硬體需求**：無（零鏡頭／麥克風／感測器權限、零後端、零登入、零廣告）。
- **類型歸類**：**(C) 可泛化工具**（不標記 `data-region`）。

## 施工前查核與適用條件
- 查核日期：`2026-12-26`
- 規範依據：`webapp-kit/AGENTS.md`、`START.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`、`docs/TASTE.md`。
- 使用者當次授權：已明確授權直接完成實作、自動化驗收、本機 Git 首次提交、填妥 `tools/directory-names.json`、登記 Local `catalog.mjs` 與釋放鎖；**嚴禁**本對話執行 `gh repo create`、推送 GitHub 或修改 `webApps`。
- R053 分享歸類：帶參數計算／計畫型工具，於選定結果提醒卡提供「分享」按鈕，輸出完整文字摘要與 `#mode=...&time=...&latency=...&cycles=...` 深連結（不吐裸網址）。
- Siri 捷徑／多份安裝：不適用（無多份獨立資料帳本需求；已支援 `#mode=&time=&latency=&cycles=` 深連結）。
- R042 `by TaiOne`：頁首採純文字不可點擊 `v001 · Beta by TaiOne`。說明頁底部依 `template/index.html` 與 `publishing.md` 離線外部連結白名單僅保留精確前綴 `https://peterkuo.github.io/webApps/feedback/` 意見箱連結與 `MIT License`（避免違反 `verify.mjs` 禁止其餘外部 `href` 之規則）。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、響應式暮紙淺色／靜夜深色主題、核心 90 分鐘計算邏輯、SVG 週期軸、`.ics` 行事曆產生器、分頁內倒數＋Web Audio 柔和提示音、JSON 備份還原、全域錯誤逃生橫幅、Top Layer `#toast`（`popover="manual"`）。
- `locales.js`：完整 18 語系（含 `en`、`zh-TW`、`zh-CN` 及 `ar` RTL）與一致佔位符。
- `site.js`：SW 更新守衛（`canApplyUpdate()` 保護進行中倒數提醒）與 GoatCounter `/sleep-cycle/` 正式站單次瀏覽統計。
- `sw.js` / `download.js` / `versions.js` / `history/index.json`：沿用 `webapp-kit` 範本之瀏覽器／主畫面雙快取隔離、固定離線單檔下載、歷史版本按需載入（首版為 `[]`）。
- `localStorage` 鍵名：`sleep-cycle.language`、`sleep-cycle.state`（`schemaVersion: 1`，全程 `try/catch` 安全包裝，遇損毀 JSON 自動降級預設值）。
- `icons/app-180.png`、`icons/app-192.png`、`icons/app-512.png`：由 `tools/icons.mjs` 原創繪製之暮藍新月＋週期圓點圖示（後續勿覆蓋）。

## 單檔離線版產生與驗收、授權和素材來源
- `offline.html` 由 `node tools/prepare-preview.mjs`（呼叫 `tools/offline.mjs`）產製，保留全部核心計算、18 語系、主題、`.ics` 下載、JSON 備份還原與 `#feedback` 連結；無任何其他外部 `href`/`src`、無 `fetch(`、無 `serviceWorker`、無 `location.reload`。
- 授權與素材：MIT License（© 2026 TaiOne）；所有程式、SVG、PNG 圖示皆為自製，零外部 CDN 或第三方執行期套件。詳見 `docs/RIGHTS.md`。

## 預覽編號與本機／公開清單狀態
- 預覽版號：`v001`（頁首顯示 `v001 · Beta`）。
- `tools/directory-names.json`：已填妥 18 語系當地名稱（繁中：`睡眠週期算盤`，英文：`Sleep Cycle Calc`）。
- Local 測試清單（`webapp-kit/catalog.local`）：將登記 `sleep-cycle` 並刷新（私人網路位址不入 Git）。
- GitHub 公開 `webApps` 目錄：**待 GH 發布員單線建倉與投遞 `directory-queue`**。

## 預計 GitHub 儲存庫與發布規格（供 GH 發布員使用）
- 儲存庫：`<owner>/sleep-cycle`（公開、分支 `main`、Pages 來源 `main` 根目錄）
- 正式網址：`https://peterkuo.github.io/sleep-cycle/`
- GoatCounter 統計路徑：`/sleep-cycle/`（端點 `https://taione.goatcounter.com/count`，標題 `sleep-cycle`）
- 英文 About：`Calculate ideal bedtimes and wake-up windows from 90-minute sleep cycles with offline .ics bedtime reminders. Free, private, no ads.`
- 公開狀態：本機已完成首次 `git commit`（`main`），**尚未建立遠端儲存庫、尚未推送、尚未啟用 Pages**。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
（待本機清單登記後亦可從共用 `webApps.html` 檢視。）

## 已測項目與結果、實機待測項目
- 自動化驗收（2026-12-26，全數通過）：
  - `node tools/prepare-preview.mjs`：`Preview v001`（`offline.html` 同步重建）。
  - `node --check`：全數 `.js` 零語法錯誤。
  - `node --test tools/verify.mjs`：**19/19 PASS**（0 fail / 0 skip；涵蓋 18 語系、`directory-names.json`、單檔離線與白名單、SW 雙快取隔離、GoatCounter `/sleep-cycle/` 隔離、`preview.mjs` 放行清單、零孤兒控件）。
  - `node ../webapp-kit/tools/stability-lint.mjs sleep-cycle --strict`：**0 error(s), 0 warn(s)**。
  - `node ../webapp-kit/tools/stability-smoke.mjs sleep-cycle`：**5/5 gates PASS**（clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
  - 無頭 Edge/Chrome CDP 端對端驗證：0 `console.error` / 0 `pageerror` / 0 失敗請求；通過桌面 `1280×800`、手機 `390×844`、橫向 `844×390` 無水平溢位、全可見互動控件 `elementFromPoint` Hit-Test 與 ≥44px 觸控尺寸；驗證 90 分鐘計算（`07:00 → 23:15 / 21:45`、`23:00 → 06:45`、緩衝 `20m → 06:50`、`+15m → 07:05`）、`.ics` 與 JSON 匯出、倒數提醒啟停、Reset＋Undo、`de` 長字與 `ar` RTL、深色主題、`localStorage` 重載還原、`#mode=...` 深連結（含 `hashchange`）與 `file://` 直開 `offline.html`。並經截圖檢視修正手機窄螢幕 `<input type="time">` 顯示寬度（零裁切）。
  - 暫存驗證腳本 `_tmp_verify.mjs` 已刪除，無遺留暫存檔。
- 待實機驗證（後續由使用者／Beta 階段補測）：iPhone／iPad Safari 加入主畫面、`.ics` 匯入 Apple 行事曆並確認通知、Android Chrome 安裝與 Google 日曆匯入、實體裝置鎖屏倒數限制、Beta 轉正前 5 角色黑盒假人驗貨（Persona QA）。

## 已知限制與下一步
- 純靜態網頁無法於 iOS Safari 鎖屏或關閉分頁後保證背景鬧鈴，已在介面明示並提供 `.ics` 行事曆匯出作為可靠替代方案。
- 下一步：交由「**GH 發布員**」依序執行 `gh repo create sleep-cycle`、推送 `main`、啟用 Pages、線上驗收與投遞 `directory-queue`（`sleep-cycle`、`v001`、Beta 標籤）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T15:21:30.092Z
- **GitHub 儲存庫**：https://github.com/peterkuo/sleep-cycle（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/sleep-cycle/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs sleep-cycle --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
