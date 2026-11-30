import { readFile } from "node:fs/promises";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import "firebase/compat/app";
import "firebase/compat/storage";
import { afterAll, beforeAll, describe, it } from "vitest";

const projectId = "demo-memocard";
const bucket = "gs://demo-memocard.firebasestorage.app";
let testEnvironment: RulesTestEnvironment;

describe.skipIf(!process.env.FIREBASE_STORAGE_EMULATOR_HOST)("Cloud Storage Security Rules", () => {
  beforeAll(async () => {
    const rules = await readFile(new URL("../storage.rules", import.meta.url), "utf8");
    testEnvironment = await initializeTestEnvironment({
      projectId,
      storage: { rules },
    });
  });

  afterAll(async () => {
    if (testEnvironment) await testEnvironment.cleanup();
  });

  it("allows owners to upload and delete an avatar, but denies cross-user access", async () => {
    const ownerStorage = testEnvironment.authenticatedContext("owner").storage(bucket);
    const otherStorage = testEnvironment.authenticatedContext("other").storage(bucket);
    const ownerAvatar = ownerStorage.ref("users/owner/profile/avatar");

    await assertSucceeds(ownerAvatar.putString("avatar", "raw", {
      contentType: "image/png",
    }).then(() => undefined));
    await assertFails(otherStorage.ref("users/owner/profile/avatar").getDownloadURL());
    await assertFails(
      otherStorage.ref("users/owner/profile/other-avatar")
        .putString("avatar", "raw", { contentType: "image/png" })
        .then(() => undefined),
    );
    await assertSucceeds(ownerAvatar.delete());
  });

  it("rejects unsupported image types and files larger than 5 MB", async () => {
    const storage = testEnvironment.authenticatedContext("owner").storage(bucket);
    await assertFails(
      storage.ref("users/owner/profile/avatar")
        .putString("not-an-image", "raw", { contentType: "image/svg+xml" })
        .then(() => undefined),
    );
    await assertFails(
      storage.ref("users/owner/profile/large-avatar").put(
        new Uint8Array(5 * 1024 * 1024 + 1),
        { contentType: "image/png" },
      ).then(() => undefined),
    );
  });
});
