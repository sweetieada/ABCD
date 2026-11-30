# 主題字彙庫來源與授權

## 資料來源

- 詞典資料： [ECDICT](https://github.com/skywind3000/ECDICT)，取用其公開 CSV 詞典欄位中的英文詞頭、中文釋義、詞性線索與詞頻／考試標籤。
- 專案授權：ECDICT repository 根目錄的 [LICENSE](https://github.com/skywind3000/ECDICT/blob/master/LICENSE) 標示 MIT License。本專案保留來源連結及本說明，並建議發布者一併檢查詞典資料所彙整的上游詞典來源及其各自授權。
- 繁體轉換：使用 OpenCC `s2twp` 詞庫轉換為繁體中文；詞義與詞性可能仍需人工校對。

## 編製方式與限制

固定資料檔 `lib/firestore/topic-vocabulary.json` 有 25 個主題、4 個程度帶（A2、B1、B2、C1），合計 100 組；每組 50 張，跨組 5,000 個英文詞頭不重複。主題依詞頭、英文釋義關鍵字、詞頻與 ECDICT 考試標籤篩選；此為自動整理資料，不代表每個詞條都具備人工審訂的主題關聯或 CEFR 分級。

重建資料檔需取得相同格式的 ECDICT CSV，並安裝 Python `opencc-python-reimplemented`，再執行：

```bash
python3 scripts/build-vocabulary-catalog.py /path/to/ecdict.csv lib/firestore/topic-vocabulary.json
```

原始詞典 CSV 不應提交至此 repository。程式會在生成時檢查主題數、每組卡數與全域唯一性；如需公開發佈或作商業用途，請先確認詞典與上游資料的適用授權，並進行人工內容審核。

## Firestore 儲存範圍

使用者首次開啟主題字彙庫時，固定資料會複製至該使用者自己的 `users/{uid}/vocabularyCatalog/{topicId}` 文件，每份文件包含 50 張卡。Firestore Rules 限定帳號只能讀取自己的目錄，不提供匿名或跨帳號共用讀取，也不會向 Firestore 寫入全域公開集合。
