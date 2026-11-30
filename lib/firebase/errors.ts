const firebaseErrorMessages: Record<string, string> = {
  "auth/email-already-in-use": "這個電子郵件已註冊，請直接登入。",
  "auth/invalid-credential": "電子郵件或密碼不正確。",
  "auth/invalid-email": "請輸入有效的電子郵件地址。",
  "auth/operation-not-allowed": "此登入方式尚未在 Firebase 專案中啟用。",
  "auth/popup-blocked": "瀏覽器封鎖了登入視窗，請允許彈出式視窗後再試。",
  "auth/popup-closed-by-user": "登入視窗已關閉，尚未完成登入。",
  "auth/user-not-found": "電子郵件或密碼不正確。",
  "auth/unauthorized-domain": "目前網站網域尚未加入 Firebase 授權網域。",
  "auth/weak-password": "密碼強度不足，請使用至少 8 個字元。",
  "permission-denied": "資料存取遭拒，請確認 Firestore 安全規則已部署。",
  "firestore/permission-denied": "資料存取遭拒，請確認 Firestore 安全規則已部署。",
  "failed-precondition": "資料庫查詢索引尚未就緒，請確認 Firestore 索引已部署。",
  "firestore/failed-precondition": "資料庫查詢索引尚未就緒，請確認 Firestore 索引已部署。",
  "resource-exhausted": "資料庫請求頻率過高，請稍後再試。",
  "firestore/resource-exhausted": "資料庫請求頻率過高，請稍後再試。",
  "storage/unauthorized": "頭像存取遭拒，請確認 Storage 安全規則已部署。",
  "storage/quota-exceeded": "Storage 容量已滿，請稍後再試。",
  "storage/retry-limit-exceeded": "圖片上傳逾時，請檢查網路連線後再試。",
  unavailable: "目前無法連線到資料庫，請稍後再試。",
  "firestore/unavailable": "目前無法連線到資料庫，請稍後再試。",
};

export function getFirebaseErrorMessage(error: unknown) {
  if (error instanceof Error && !("code" in error)) {
    return error.message;
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  return firebaseErrorMessages[code] ?? "操作未完成，請確認 Firebase 設定與網路連線後再試。";
}
