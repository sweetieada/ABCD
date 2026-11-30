import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { z } from "zod";
import { getFirestoreDb } from "@/lib/firebase/client";

const userSettingsSchema = z.object({
  dailyGoal: z.number().int().min(1).max(200),
  newWordsPerDay: z.number().int().min(1).max(100),
  speechRate: z.number().min(0.5).max(1.5),
  theme: z.enum(["light", "dark", "system"]),
});

export type UserSettings = z.infer<typeof userSettingsSchema>;

export const defaultUserSettings: UserSettings = {
  dailyGoal: 20,
  newWordsPerDay: 10,
  speechRate: 1,
  theme: "system",
};

function settingsRef(uid: string) {
  return doc(getFirestoreDb(), "users", uid, "settings", "preferences");
}

export async function getUserSettings(uid: string): Promise<UserSettings> {
  const reference = settingsRef(uid);
  const snapshot = await getDoc(reference);
  if (!snapshot.exists()) {
    await setDoc(reference, { ...defaultUserSettings, updatedAt: serverTimestamp() });
    return defaultUserSettings;
  }
  const parsed = userSettingsSchema.safeParse(snapshot.data());
  if (!parsed.success) throw new Error("個人設定資料格式不正確。");
  return parsed.data;
}

export async function saveUserSettings(uid: string, value: UserSettings) {
  const parsed = userSettingsSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "個人設定資料無效。");
  }
  await setDoc(settingsRef(uid), {
    ...parsed.data,
    updatedAt: serverTimestamp(),
  });
  return parsed.data;
}
