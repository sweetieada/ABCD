# LexiAI 測試矩陣

測試資料僅使用固定詞彙檔、Vitest fixture 與 Firebase Emulator；不呼叫 Claude API。Firestore Rules、Auth 與瀏覽器流程使用隔離的 `demo-memocard` Emulator 專案。

| AC | 覆蓋情境 | 測試檔案 | 測試名稱 |
|---|---|---|---|
| AC-01 | 新增並重新載入確認持久化 | `e2e/auth-and-decks.spec.ts` | `creates, edits, and favorites a flashcard` |
| AC-02 | 缺少詞性時表單不送出 | `e2e/auth-and-decks.spec.ts` | `requires all three core card fields before creation` |
| AC-03 | 重複單字提示且只保留一張 | `e2e/auth-and-decks.spec.ts` | `creates, edits, and favorites a flashcard` |
| AC-04 | 更新中文翻譯並重新載入 | `e2e/auth-and-decks.spec.ts` | `creates, edits, and favorites a flashcard` |
| AC-05 | 確認刪除後清單不再顯示 | `e2e/auth-and-decks.spec.ts` | `creates, edits, and favorites a flashcard` |
| AC-06 | 跨 UID 讀寫遭 Rules 拒絕 | `tests/firestore.rules.test.ts` | `allows owners to create their profile and deck, but denies cross-user access`、`denies other accounts access to a user's vocabulary catalog` |
| AC-07 | 點擊翻卡並顯示中文 | `e2e/auth-and-decks.spec.ts` | `flips, advances, and records Again and Good study ratings` |
| AC-08 | 按下一張後索引前進 | `e2e/auth-and-decks.spec.ts` | `flips, advances, and records Again and Good study ratings` |
| AC-09 | 不認識評分並前進 | `e2e/auth-and-decks.spec.ts` | `flips, advances, and records Again and Good study ratings` |
| AC-10 | 完全記得評分並前進 | `e2e/auth-and-decks.spec.ts` | `flips, advances, and records Again and Good study ratings` |
| AC-11 | 無到期卡片顯示空狀態 | `e2e/auth-and-decks.spec.ts` | `shows an empty review state for a deck without cards` |
| AC-12 | 最後一張評分後顯示完成摘要 | `e2e/auth-and-decks.spec.ts` | `completes the final due card and shows the session summary` |
| AC-13 | 正好 100 組、每組 50 張、全域 5,000 詞不重複 | `tests/vocabulary-catalog.test.ts` | `contains 100 topics with 50 unique words in each topic and across the catalog` |
| AC-14 | 搜尋主題並顯示所選 50 張預覽 | `e2e/auth-and-decks.spec.ts` | `searches the topic catalog and previews the selected topic` |
| AC-15 | Firestore schema 不符時不接受目錄文件 | `tests/firestore.rules.test.ts` | `accepts only 50-card vocabulary topic documents` |
| AC-16 | 目錄讀取失敗顯示錯誤，不假裝成功 | `e2e/auth-and-decks.spec.ts` | `reports topic catalog load failures` |
| AC-17 | 選取 3 張後匯入目標字卡集並持久化 | `e2e/auth-and-decks.spec.ts` | `imports selected topic cards into the chosen deck` |
| AC-18 | 已存在單字不分大小寫略過，只寫入其他卡 | `tests/cards-import.test.ts`、`e2e/auth-and-decks.spec.ts` | `skips case-insensitive duplicates and writes remaining cards`、`skips existing words while importing a topic selection` |

## 指令與執行環境

- 單元測試：`npm run test`。
- Firestore Rules 整合測試：`npm run test:rules`，需要 Java 與 Firebase Emulator。
- 瀏覽器端到端測試：`npm run test:e2e`，需要 Java、Firebase Auth／Firestore Emulator 及 Playwright Chromium。
- Production build：`npm run build`。
- E2E 使用隔離 Emulator；主題資料同步和卡片匯入都以實際 Firestore Rules 驗證，不使用成功形狀的 mock。
