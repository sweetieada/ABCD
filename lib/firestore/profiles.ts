import type { User } from "firebase/auth";
import { doc, getDoc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase/client";
import { documentIdSchema, profileInputSchema } from "@/lib/firestore/schemas";

const fallbackDisplayName = "學習者";

function normalizeProfileDisplayName(rawName: string | null | undefined) {
  const trimmed = rawName?.trim() ?? "";
  const candidate = (trimmed || fallbackDisplayName).slice(0, 80);
  const parsed = profileInputSchema.safeParse({ displayName: candidate });
  return parsed.success ? parsed.data.displayName : fallbackDisplayName;
}

export async function ensureUserProfile(user: User) {
  const parsedUid = documentIdSchema.safeParse(user.uid);
  if (!parsedUid.success) throw new Error("使用者識別資料無效。");

  const database = getFirestoreDb();
  const profileRef = doc(database, "users", user.uid);
  const displayName = normalizeProfileDisplayName(user.displayName);

  await runTransaction(database, async (transaction) => {
    const profile = await transaction.get(profileRef);
    if (profile.exists()) {
      const existingName = typeof profile.data()?.displayName === "string"
        ? profile.data()?.displayName.trim()
        : "";
      const hasRealAuthName = Boolean(user.displayName?.trim());
      if (existingName.length === 0 || (existingName === fallbackDisplayName && hasRealAuthName)) {
        transaction.update(profileRef, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    transaction.set(profileRef, {
      displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function getUserDisplayName(uid: string): Promise<string | null> {
  const parsedUid = documentIdSchema.safeParse(uid);
  if (!parsedUid.success) throw new Error("使用者識別資料無效。");

  const snapshot = await getDoc(doc(getFirestoreDb(), "users", uid));
  if (!snapshot.exists()) return null;
  const raw = snapshot.data()?.displayName;
  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

export async function updateUserDisplayName(uid: string, displayName: string) {
  const parsedUid = documentIdSchema.safeParse(uid);
  const parsedInput = profileInputSchema.safeParse({ displayName });
  if (!parsedUid.success) throw new Error("使用者識別資料無效。");
  if (!parsedInput.success) {
    throw new Error(parsedInput.error.issues[0]?.message ?? "暱稱需為 1 到 80 個字元。");
  }

  await updateDoc(doc(getFirestoreDb(), "users", uid), {
    displayName: parsedInput.data.displayName,
    updatedAt: serverTimestamp(),
  });
  return parsedInput.data.displayName;
}
