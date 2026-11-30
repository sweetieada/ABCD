## 變更摘要

<!-- 描述本次修改及使用者可見行為。 -->

## 對應 User Story

<!-- 例如：docs/requirements.md 的 User Story 1。 -->

## 對應 AC

<!-- 列出 AC 編號與對應範圍。 -->

## 測試案例及結果

| 指令／案例 | 結果 | 執行連結或說明 |
|---|---|---|
| `npm run lint` | <!-- 通過／失敗／未執行 --> | |
| `npm run typecheck` | <!-- 通過／失敗／未執行 --> | |
| `npm run test` | <!-- 通過／失敗／未執行 --> | |
| `npm run test:integration` | <!-- 通過／失敗／未執行 --> | |
| `npm run test:rules` | <!-- 通過／失敗／未執行 --> | |
| `npm run test:e2e` | <!-- 通過／失敗／未執行 --> | |
| `npm run build` | <!-- 通過／失敗／未執行 --> | |

## CI 執行紀錄

- Workflow run：
- 結果：

## 安全檢查

- [ ] Firestore Rules 驗證資料擁有者及欄位。
- [ ] 無密鑰、`.env*`、Firebase Service Account 檔案或使用者資料。
- [ ] AI API 僅在伺服器呼叫，測試以 mock／fixture 執行。
- [ ] 上傳及外部輸入仍有格式、大小與 Schema 驗證。
- [ ] 其他安全檢查結果：

## Breaking Changes 檢查

- [ ] 無 Breaking Changes。
- [ ] 有 Breaking Changes，遷移方式：

## 人工驗收結果

- 桌面：
- 手機：
- Firebase Emulator／資料持久化：
- 未通過項目：

## Approve／Request Changes 決策

- [ ] Approve
- [ ] Request Changes
- 審查者：
- 理由與待修項目：
