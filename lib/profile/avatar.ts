export const MAX_AVATAR_FILE_SIZE = 5 * 1024 * 1024;
const allowedAvatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function getAvatarFileValidationError(file: Pick<File, "type" | "size">) {
  if (!allowedAvatarTypes.has(file.type)) {
    return "請選擇 JPG、PNG 或 WebP 格式的圖片。";
  }
  if (file.size > MAX_AVATAR_FILE_SIZE) {
    return "圖片大小不可超過 5 MB。";
  }
  if (file.size === 0) {
    return "選擇的圖片是空檔案，請重新選擇。";
  }
  return null;
}
