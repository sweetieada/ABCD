import { expect, test } from "@playwright/test";

async function registerUser(page: import("@playwright/test").Page, prefix: string) {
  const email = `${prefix}-${Date.now()}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("顯示名稱").fill("E2E 學習者");
  await page.getByLabel("電子郵件").fill(email);
  await page.getByLabel("密碼（至少 8 個字元）").fill("e2e-test-password");
  await page.getByRole("button", { name: "使用電子郵件建立帳號" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function selectToeicDeck(page: import("@playwright/test").Page) {
  await page.getByLabel("選擇字卡集").selectOption({ label: "TOEIC 商業英文 — 中級" });
}

test("register, manage a deck, and sign in again", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = "e2e-test-password";

  await page.goto("/signup");
  await page.getByLabel("顯示名稱").fill("E2E 學習者");
  await page.getByLabel("電子郵件").fill(email);
  await page.getByLabel("密碼（至少 8 個字元）").fill(password);
  await page.getByRole("button", { name: "使用電子郵件建立帳號" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /早安，E2E/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "個人檔案" })).toBeVisible();
  await expect(page.getByRole("link", { name: "AI 字彙教練" })).toHaveCount(0);
  const featuredWord = page.locator(".random-word-word");
  const currentFeaturedWord = await featuredWord.textContent();
  await expect(featuredWord).toBeVisible();
  await page.getByRole("button", { name: /前往下一個隨機單字/ }).click();
  await expect(featuredWord).not.toHaveText(currentFeaturedWord ?? "");
  await expect(page.getByRole("complementary").getByText("E2E 學習者")).toBeVisible();
  await expect(page.getByRole("heading", { name: "最近使用的字卡集" })).toBeVisible();
  await expect(page.getByText("TOEIC 商業英文 — 中級")).toBeVisible();

  await page.getByRole("link", { name: "個人檔案" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "複習單字統計" })).toBeVisible();
  await expect(page.locator(".stat-card").filter({ hasText: "今天" })).toContainText("0");
  await page.getByRole("link", { name: "返回首頁" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByLabel("牌組名稱").fill("E2E 英文單字");
  await page.getByLabel("描述（選填）").fill("端對端測試建立");
  await page.getByRole("button", { name: "建立牌組" }).click();
  const deck = page.locator(".deck-row").filter({ hasText: "E2E 英文單字" });
  await expect(deck).toBeVisible();

  await deck.getByRole("button", { name: "編輯" }).click();
  await page.getByLabel("牌組名稱").fill("E2E 更新後牌組");
  await page.getByRole("button", { name: "儲存變更" }).click();
  await expect(page.getByRole("heading", { name: "E2E 更新後牌組" })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.locator(".deck-row")
    .filter({ hasText: "E2E 更新後牌組" })
    .getByRole("button", { name: "刪除" })
    .click();
  await expect(page.getByRole("heading", { name: "TOEIC 商業英文 — 中級" })).toBeVisible();

  await page.getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("電子郵件").fill(email);
  await page.getByLabel("密碼").fill(password);
  await page.getByRole("button", { name: "使用電子郵件登入" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /早安，E2E/ })).toBeVisible();
});

test("creates, edits, and favorites a flashcard", async ({ page }) => {
  await registerUser(page, "cards");

  await page.goto("/cards");
  const deckFilter = page.getByLabel("篩選字卡集");
  await expect(deckFilter.getByRole("option", { name: "國中核心英文" })).toBeAttached();
  await expect(deckFilter.getByRole("option", { name: "高中進階英文" })).toBeAttached();
  await expect(deckFilter.getByRole("option", { name: "IELTS 學術字彙" })).toBeAttached();
  await expect(deckFilter.getByRole("option", { name: "高難度學術英文" })).toBeAttached();
  await deckFilter.selectOption("");
  await expect(page.getByRole("button", { name: "加入字卡庫" })).toBeEnabled();
  await page.getByLabel("新增至字卡集").selectOption({ index: 1 });
  await page.getByLabel(/英文單字/).fill("e2e-vocabulary");
  await page.getByLabel(/中文翻譯/).fill("端對端測試詞彙");
  await page.getByLabel(/詞性/).fill("noun");
  await page.getByRole("button", { name: "加入字卡庫" }).click();

  const card = page.locator(".word-row").filter({ hasText: "e2e-vocabulary" });
  await expect(card).toBeVisible();
  await expect(page.locator(".word-row").filter({ hasText: "e2e-vocabulary" })).toHaveCount(1);

  await page.getByLabel(/英文單字/).fill("e2e-vocabulary");
  await page.getByLabel(/中文翻譯/).fill("重複單字");
  await page.getByLabel(/詞性/).fill("noun");
  await page.getByRole("button", { name: "加入字卡庫" }).click();
  await expect(page.locator("p.notice[role=status]")).toHaveText("這個字卡集已有相同單字。");
  await expect(page.locator(".word-row").filter({ hasText: "e2e-vocabulary" })).toHaveCount(1);

  await card.getByRole("button", { name: "收藏 e2e-vocabulary" }).click();
  await expect(card.getByRole("button", { name: "取消收藏 e2e-vocabulary" })).toBeVisible();
  await card.getByRole("button", { name: "編輯 e2e-vocabulary" }).click();
  await page.getByLabel(/中文翻譯/).fill("已更新的端對端詞彙");
  await page.getByRole("button", { name: "儲存變更" }).click();
  await expect(card).toContainText("已更新的端對端詞彙");

  await page.reload();
  const persistedCard = page.locator(".word-row").filter({ hasText: "e2e-vocabulary" });
  await expect(persistedCard).toContainText("已更新的端對端詞彙");

  page.once("dialog", (dialog) => dialog.accept());
  await persistedCard.getByRole("button", { name: "刪除 e2e-vocabulary" }).click();
  await expect(persistedCard).toHaveCount(0);
});

test("requires all three core card fields before creation", async ({ page }) => {
  await registerUser(page, "required-card-fields");
  await page.goto("/cards");

  await page.getByLabel(/英文單字/).fill("missing-part-of-speech");
  await page.getByLabel(/中文翻譯/).fill("缺少詞性");
  await page.getByRole("button", { name: "加入字卡庫" }).click();

  const isPartOfSpeechValid = await page.getByLabel(/詞性/)
    .evaluate((element) => element instanceof HTMLInputElement && element.validity.valid);
  expect(isPartOfSpeechValid).toBe(false);
  await expect(page.locator(".word-row").filter({ hasText: "missing-part-of-speech" })).toHaveCount(0);
});

test("flips, advances, and records Again and Good study ratings", async ({ page }) => {
  await registerUser(page, "study-ratings");
  await page.goto("/study");
  await selectToeicDeck(page);
  await expect(page.locator(".study-progress-row strong")).toContainText("/ 20");
  const firstWord = await page.locator(".study-card-front strong").textContent();

  await page.getByRole("button", { name: "翻開查看單字解釋" }).click();
  await expect(page.locator(".study-card-meaning")).toBeVisible();
  await page.getByRole("button", { name: "翻回單字正面" }).click();
  await page.getByRole("button", { name: "下一張" }).click();
  await expect(page.locator(".study-card-front strong")).not.toHaveText(firstWord ?? "");

  await page.getByRole("button", { name: "翻開查看單字解釋" }).click();
  await page.getByRole("button", { name: /不認識/ }).click();
  await expect(page.locator(".study-progress-row strong")).toContainText("2");
  await page.getByRole("button", { name: "翻開查看單字解釋" }).click();
  await page.getByRole("button", { name: /完全記得/ }).click();
  await expect(page.locator(".study-progress-row strong")).toContainText("3");
});

test("shows an empty review state for a deck without cards", async ({ page }) => {
  await registerUser(page, "empty-study");
  await page.getByLabel("牌組名稱").fill("空白學習測試");
  await page.getByRole("button", { name: "建立牌組" }).click();
  await page.goto("/study");
  await selectToeicDeck(page);
  await page.getByLabel("選擇字卡集").selectOption({ label: "空白學習測試" });

  await expect(page.getByRole("heading", { name: "目前沒有到期的單字" })).toBeVisible();
});

test("completes the final due card and shows the session summary", async ({ page }) => {
  await registerUser(page, "last-study-card");
  await page.goto("/study");
  await selectToeicDeck(page);
  await expect(page.locator(".study-progress-row strong")).toContainText("/ 20");
  for (let index = 0; index < 19; index += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.locator(".study-progress-row strong")).toContainText("20");
  await page.getByRole("button", { name: "翻開查看單字解釋" }).click();
  await page.getByRole("button", { name: /完全記得/ }).click();

  await expect(page.getByRole("heading", { name: "今天的複習完成了！" })).toBeVisible();
  await expect(page.getByText("你剛剛完成 1 張字卡複習")).toBeVisible();
  await page.goto("/profile");
  await expect(page.locator(".stat-card").filter({ hasText: "今天" })).toContainText("1");
  await page.goto("/dashboard");
  await expect(page.locator(".goal-number strong")).toHaveText("1");
});

test("uploads, displays, and removes a profile photo", async ({ page }) => {
  await registerUser(page, "profile-avatar");
  await page.goto("/profile");
  await page.locator('input[type="file"]').setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=",
      "base64",
    ),
  });

  await expect(page.getByRole("status")).toHaveText("大頭照已更新。");
  await expect(page.getByRole("img", { name: "E2E 學習者的大頭照" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.locator(".account-avatar img")).toBeVisible();

  await page.goto("/profile");
  await page.getByRole("button", { name: "移除大頭照" }).click();
  await expect(page.getByRole("status")).toHaveText("已移除大頭照。");
  await expect(page.getByRole("img", { name: "E2E 學習者的大頭照" })).toHaveCount(0);
});

test("searches the topic catalog and previews the selected topic", async ({ page }) => {
  await registerUser(page, "topic-search");
  await page.goto("/generate");
  await expect(page.getByRole("heading", { name: "主題字彙庫" })).toBeVisible();
  await expect(page.locator(".catalog-topic-button")).toHaveCount(100);

  await page.getByLabel("搜尋主題").fill("多益");
  await expect(page.locator(".catalog-topic-button")).toHaveCount(4);
  await page.getByRole("button", { name: /多益商務溝通｜中級/ }).click();
  await expect(page.locator(".catalog-card-row")).toHaveCount(50);
  await expect(page.getByRole("heading", { name: "多益商務溝通｜中級" })).toBeVisible();
});

test("reports topic catalog load failures", async ({ page }) => {
  await registerUser(page, "topic-load-failure");
  await page.route("**/google.firestore.v1.Firestore/**", (route) => route.abort());
  await page.goto("/generate");

  await expect(page.getByRole("alert")).toBeVisible();
});

test("imports selected topic cards and skips existing words", async ({ page }) => {
  await registerUser(page, "topic-import");
  await page.goto("/generate");
  await page.getByLabel("搜尋主題").fill("多益");
  await page.getByRole("button", { name: /多益商務溝通｜中級/ }).click();
  const rows = page.locator(".catalog-card-row");
  await expect(rows).toHaveCount(50);
  const importedWord = await rows.nth(0).locator("strong").textContent();
  expect(importedWord).toBeTruthy();
  for (let index = 0; index < 3; index += 1) {
    await rows.nth(index).locator("input").check();
  }
  await page.getByLabel("加入至我的字卡集").selectOption({
    label: "TOEIC 商業英文 — 中級",
  });
  await page.getByRole("button", { name: "加入 3 張字卡" }).click();
  await expect(page.getByRole("status")).toContainText("已將 3 張字卡加入");

  await rows.nth(0).locator("input").check();
  await rows.nth(1).locator("input").check();
  await rows.nth(2).locator("input").check();
  await page.getByRole("button", { name: "加入 3 張字卡" }).click();
  await expect(page.getByRole("status")).toContainText("略過 3 張重複單字");

  await page.goto("/cards");
  await expect(page.locator(".word-row").filter({ hasText: importedWord ?? "" })).toBeVisible();
});

test("shows an error for invalid credentials", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("電子郵件").fill(`missing-${Date.now()}@example.com`);
  await page.getByLabel("密碼").fill("wrong-password");
  await page.getByRole("button", { name: "使用電子郵件登入" }).click();

  await expect(page.locator("p.notice[role=alert]")).toHaveText("電子郵件或密碼不正確。");
  await expect(page).toHaveURL(/\/login$/);
});

test("falls back to Google redirect when the browser blocks popups", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "open", { value: () => null });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "使用 Google 登入" }).click();

  await expect(page).toHaveURL(/127\.0\.0\.1:9099\/emulator\/auth\/handler/);
});
