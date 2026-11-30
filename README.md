# Memory Card — AI 智慧字彙卡學習平台

Memory Card 是以 Next.js App Router、TypeScript 與 Firebase 建置的繁體中文字彙學習網站。資料庫沿用 Firebase Authentication 與 Cloud Firestore；字卡主題庫使用固定詞彙資料，不需要 AI API 金鑰。

## 目前功能

- 字卡管理：新增、搜尋、修改、刪除及 Firestore 持久化；英文、中文翻譯與詞性必填，例句選填。
- 智慧翻卡：上一張／下一張、翻面、Again／Hard／Good 評分、`ts-fsrs` 排程及複習歷史。
- 主題字彙庫：100 組主題、每組 50 張，提供主題搜尋、詞卡預覽與勾選匯入；匯入時略過目標字卡集已有的重複單字。
- 新帳號首次登入時建立含 20 張中級 TOEIC 商業英文卡的示範字卡集。
- 登入首頁時也會在個人 Firestore 建立國中、高中、IELTS 與高難度學術英文四組詞表參考字卡集（每組 20 張）；來源與整理方式見 [`docs/vocabulary-sources.md`](docs/vocabulary-sources.md)。
- 主題字彙庫首次開啟時會在登入者自己的 Firestore `users/{uid}/vocabularyCatalog` 建立 100 份主題文件；每份包含 50 張詞卡。資料來源、授權說明及限制見 [`docs/vocabulary-catalog-source.md`](docs/vocabulary-catalog-source.md)。
- 電子郵件／密碼與 Google 登入。

Dashboard、測驗、分析、個人檔案、設定及文件生成等頁面目前仍在專案中；**它們不屬於本次課堂核心驗收範圍，本文件不宣稱這些頁面已完整驗收**。各項 AC 與測試狀態請以 [`docs/requirements.md`](docs/requirements.md)、[`docs/test-matrix.md`](docs/test-matrix.md) 及 [`docs/review-report.md`](docs/review-report.md) 為準。

本次課堂驗收條件、測試對照表、團隊角色及 PR 審查報告位於 [`docs/`](docs/)。Pull Request 至 `main` 時會由 GitHub Actions 執行 lint、型別檢查、Vitest、Firestore Rules、Playwright E2E 與 production build。

目前尚未提供帳號刪除流程；安全刪除 Firebase Authentication 帳號及其全部資料需要伺服器端 Firebase Admin 權限。Firestore 的 FSRS 狀態儲存在字卡文件的 `fsrs` 欄位，複習歷史保存在字卡下的 `reviews` 子集合。

## 本機啟動

需求：Node.js 20+、npm。使用 Firebase Emulator 執行整合或 E2E 測試時另需 Java。

```bash
npm install
cp .env.example .env.local
npm run dev
```

填入 Firebase Console → 專案設定中的 Web App 設定。`NEXT_PUBLIC_FIREBASE_API_KEY` 是 Firebase Web SDK 使用的公開用戶端設定，不可在其中放入服務帳戶憑證。Google 登入需在 Firebase Authentication 啟用 Google provider，並將本機或部署網域加入 Authorized domains。

AI 字卡生成功能已由固定主題字彙庫取代，AI 字彙教練也已移除；本網站目前不需要 Anthropic API 金鑰。

## Firebase Emulator

本機 Emulator 測試使用 demo 專案，不會讀寫正式 Firebase。設定以下值後啟動：

```env
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
NEXT_PUBLIC_FIREBASE_API_KEY=demo-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-memocard
NEXT_PUBLIC_FIREBASE_APP_ID=demo-memocard-app
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-memocard.firebasestorage.app
```

```bash
npm run firebase:emulators
```

Emulator 資料存於 git 忽略的 `.firebase-data/`。部署前可用 `firebase deploy --only firestore:rules,firestore:indexes,storage --project <project-id>` 發佈 Firestore 與 Storage 規則；請先確認 Firebase CLI 登入的帳號、專案 ID 與變更內容。正式專案須先在 Firebase Console 啟用 Cloud Storage，並設定 `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`。

## 檢查與測試

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run test:rules
npm run test:e2e
```

`npm run test` 執行 Vitest 單元測試。`test:integration` 使用 Firebase Emulator 驗證 Firestore 與 Storage 權限；`test:e2e` 使用隔離的 Firebase Auth／Firestore／Storage Emulator 執行瀏覽器流程，需要 Java，Playwright 另需 Chromium：`npx playwright install --with-deps chromium`。`npm run test:all` 可在 Emulator 中執行完整 Vitest 測試。

## Vercel 部署

1. 將 repository 匯入 Vercel，Framework Preset 選 Next.js。
2. 在 Vercel 專案設定新增 Firebase Web App 環境變數：`NEXT_PUBLIC_FIREBASE_API_KEY`、`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`、`NEXT_PUBLIC_FIREBASE_PROJECT_ID`、`NEXT_PUBLIC_FIREBASE_APP_ID`、`NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`，並設定 `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false`。
3. 在 Firebase Authentication 的 Authorized domains 加入 Vercel 部署網域，並確認 Email/Password、Google provider 已啟用。
4. 確認目標 Firebase 專案並啟用 Cloud Storage 後，部署 `firestore.rules`、`firestore.indexes.json` 和 `storage.rules`。
5. 部署完成後，以新帳號測試登入、字卡讀寫、複習和權限隔離。

部署不會自動建立付費資源，也不會自動部署到 Vercel 或修改 Firebase 專案。
