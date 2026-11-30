# LexiAI PR Review 報告

## 審查範圍

- 字卡管理、FSRS 翻卡、複習紀錄及固定主題字彙庫。
- AI 字卡生成已改為詞庫搜尋、預覽與匯入；AI 字彙教練及其 API 已移除。
- 主題詞庫共有 100 組、每組 50 張；資料存入使用者自己的 Firestore 路徑，Rules 不開放匿名或跨帳號存取。

## 驗證結果

| 項目 | 結果 | 證據／限制 |
|---|---|---|
| ESLint | 通過 | `npm run lint`。 |
| TypeScript | 通過 | `npm run typecheck`。 |
| Vitest | 通過，17 項 | `npm run test`；7 個 test files、17 項 tests，含目錄數量／唯一性、批次匯入重複處理。 |
| Playwright 測試載入 | 通過 | `npx playwright test --list`；11 個 E2E cases 可被發現。 |
| Playwright／Firebase Emulator | 未能執行 | `npm run test:e2e` 在 Emulator 啟動前因本機找不到 Java Runtime 而失敗，E2E 本身未執行。 |
| Firestore Rules Emulator | 未能執行 | Rules 權限測試尚未執行；需先安裝 Java。 |
| Production build | **失敗** | `npm run build` 已完成編譯、型別檢查及靜態頁面產生，之後 Next.js 16.4.3 的 `SecurityFatalError` 阻止 build，要求升級 Next.js。 |
| Firebase 正式專案 | 未部署／未寫入 | 本次 Rules 修改僅在工作區；尚未部署到正式 Firebase，亦未替任何帳號建立 100 組目錄文件。需部署 Rules 後，使用者首次開啟字彙庫才會建立個人目錄。 |
| 詞庫來源 | 已記錄 | `docs/vocabulary-catalog-source.md` 說明 ECDICT 來源、MIT 聲明、繁體轉換及上游資料授權／人工校對限制。 |

## 審查發現與待處理

1. **阻擋 production build：** Next.js 16.4.3 被目前安全防護判定有已知漏洞，build 停止。請先依官方升級建議升級 Next.js，再重新執行 production build。
2. **缺少 E2E 執行環境：** 本機未安裝 Java，Firebase Emulator 無法啟動。需在具備 Java 的環境執行 `npm run test:rules` 與 `npm run test:e2e`，確認新目錄 Rules、目錄載入、匯入與重複略過流程。
3. **尚未部署 Firestore Rules：** 正式專案部署後，登入者才能以自己的 UID 路徑同步詞庫。部署前需確認 Firebase 專案 ID 與規則內容。
4. **詞條品質限制：** ECDICT 自動關鍵字篩選及考試標籤不等於人工主題審訂；發布前仍建議人工抽查各主題關聯與翻譯。

## 審查決策

**Request Changes（暫定）。** 單元測試與靜態檢查通過；但 production build 被 Next.js 安全更新要求阻止，E2E／Rules Emulator 及正式 Rules 部署尚未驗證。這是本地審查紀錄，不是 GitHub 上的正式 PR Review。
