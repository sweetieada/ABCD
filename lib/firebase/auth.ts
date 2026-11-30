import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from "firebase/auth";
import { z } from "zod";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { getFirebaseErrorMessage } from "@/lib/firebase/errors";
import { ensureUserProfile } from "@/lib/firestore/profiles";

export { ensureUserProfile };
export const getFirebaseAuthErrorMessage = getFirebaseErrorMessage;

const credentialsSchema = z.object({
  email: z.string().trim().email("請輸入有效的電子郵件地址。"),
  password: z.string().min(8, "密碼至少需要 8 個字元。"),
});

const signUpSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(1, "請輸入顯示名稱。").max(80, "顯示名稱不可超過 80 個字元。"),
});

export async function registerWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
}) {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "請檢查註冊資料。");
  }

  const { user } = await createUserWithEmailAndPassword(
    getFirebaseAuth(),
    parsed.data.email,
    parsed.data.password,
  );
  await updateProfile(user, { displayName: parsed.data.displayName });
}

export async function signInWithEmail(input: { email: string; password: string }) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "請檢查登入資料。");
  }

  await signInWithEmailAndPassword(getFirebaseAuth(), parsed.data.email, parsed.data.password);
}

export async function signInWithGoogle() {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (
      typeof error === "object"
      && error !== null
      && "code" in error
      && error.code === "auth/popup-blocked"
    ) {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

export async function requestPasswordReset(email: string) {
  const parsed = z.string().trim().email("請輸入有效的電子郵件地址。").safeParse(email);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "請輸入有效的電子郵件地址。");
  }

  await sendPasswordResetEmail(getFirebaseAuth(), parsed.data);
}

export async function signOutUser() {
  await signOut(getFirebaseAuth());
}
