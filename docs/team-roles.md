# 課堂團隊角色與交付成果

五個角色依相同的需求文件、資料契約及測試矩陣協作；每個交付成果都應能透過檔案、測試或 PR 記錄驗證。

| 角色 | 工作範圍 | 可驗證交付成果 |
|---|---|---|
| Product & Spec Owner | 定義範圍、使用者故事、AC、驗收用語及未納入範圍；確認需求變更一致。 | `docs/requirements.md`；18 條 AC 與驗收結果紀錄。 |
| Context & Contract Architect | 維護 Firebase/Firestore 資料契約、Schema、授權邊界、AI API 契約與整合假設。 | `ARCHITECTURE.md`、Firestore Rules、Zod Schema；Rules/API 契約測試。 |
| Domain Full-Stack Orchestrator A | 負責字卡庫的表單、搜尋、CRUD、重複檢查及 Firestore 持久化。 | 字卡頁與 Firestore 操作；AC-01–06 對應 Vitest、Rules 或 Playwright 測試。 |
| Domain Full-Stack Orchestrator B | 負責 FSRS 翻卡學習、評分紀錄、AI 主題生成、Schema 驗證及草稿確認儲存。 | 學習與 AI 功能；AC-07–18 對應 Vitest、API 整合或 Playwright 測試。 |
| Integration & UX Guardian | 整合跨模組流程、檢查繁中 UI／錯誤與空狀態、執行測試、CI、PR 審查及人工驗收。 | `docs/test-matrix.md`、`.github/workflows/ci.yml`、`docs/review-report.md`、PR 測試紀錄。 |

此分工定義職責，不代表目前由五位實際人員完成或簽核；提交 PR 時須由團隊填寫實際負責人及審查結果。
