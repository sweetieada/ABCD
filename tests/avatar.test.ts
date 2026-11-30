import { describe, expect, it } from "vitest";
import { getAvatarFileValidationError, MAX_AVATAR_FILE_SIZE } from "../lib/profile/avatar";

describe("avatar file validation", () => {
  it("accepts supported, non-empty image files within the size limit", () => {
    expect(getAvatarFileValidationError({ type: "image/png", size: 1024 })).toBeNull();
    expect(getAvatarFileValidationError({
      type: "image/jpeg",
      size: MAX_AVATAR_FILE_SIZE,
    })).toBeNull();
    expect(getAvatarFileValidationError({ type: "image/webp", size: 1024 })).toBeNull();
  });

  it("rejects unsupported image types, empty files, and images over 5 MB", () => {
    expect(getAvatarFileValidationError({ type: "image/svg+xml", size: 1024 }))
      .toContain("JPG、PNG 或 WebP");
    expect(getAvatarFileValidationError({ type: "image/png", size: 0 }))
      .toContain("空檔案");
    expect(getAvatarFileValidationError({
      type: "image/png",
      size: MAX_AVATAR_FILE_SIZE + 1,
    })).toContain("5 MB");
  });
});
