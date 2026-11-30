"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Save, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { getFirestoreDb } from "@/lib/firebase/client";
import {
  defaultUserSettings,
  getUserSettings,
  saveUserSettings,
  type UserSettings,
} from "@/lib/firestore/settings";

export default function SettingsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [settings, setSettings] = useState<UserSettings>(defaultUserSettings);
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    if (user) {
      void getUserSettings(user.uid).then((value) => {
        if (active) {
          setDisplayName(user.displayName ?? "");
          setSettings(value);
          localStorage.setItem("lexiai:speechRate", String(value.speechRate));
          applyTheme(value.theme);
        }
      }).catch((error: unknown) => {
        if (active) setMessage(getFirebaseAuthErrorMessage(error));
      });
    }
    return () => { active = false; };
  }, [user]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setMessage(null);
    try {
      const cleanName = displayName.trim();
      if (!cleanName || cleanName.length > 80) throw new Error("暱稱需為 1 到 80 個字元。");
      await updateProfile(user, { displayName: cleanName });
      await updateDoc(doc(getFirestoreDb(), "users", user.uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
      await saveUserSettings(user.uid, settings);
      localStorage.setItem("lexiai:speechRate", String(settings.speechRate));
      applyTheme(settings.theme);
      setMessage("個人設定已儲存。");
    } catch (error) {
      setMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user) return <main className="workspace-page">正在載入個人設定…</main>;

  return (
    <main className="workspace-page">
      <header className="page-heading">
        <div><p className="eyebrow">MAKE IT YOURS</p><h1>個人設定</h1><p className="muted-copy">調整適合自己的學習節奏與顯示方式。</p></div>
      </header>
      {message && <p className="notice" role="status">{message}</p>}
      <form className="settings-layout" onSubmit={(event) => void handleSave(event)}>
        <section className="dashboard-card settings-section">
          <div className="section-title-row">
            <div className="settings-title"><span className="icon-tile"><UserRound size={19} /></span><div><h2>帳號資料</h2><p>你的公開學習名稱</p></div></div>
          </div>
          <label className="field">暱稱<input autoComplete="name" maxLength={80} onChange={(event) => setDisplayName(event.target.value)} required value={displayName} /></label>
          <label className="field">登入電子郵件<input disabled type="email" value={user.email ?? ""} /></label>
        </section>
        <section className="dashboard-card settings-section">
          <div className="settings-title"><span className="icon-tile"><SlidersHorizontal size={19} /></span><div><h2>學習偏好</h2><p>設定每日字卡目標與語音</p></div></div>
          <label className="field">每日複習目標（張）
            <input max={200} min={1} onChange={(event) => setSettings({ ...settings, dailyGoal: Number(event.target.value) })} required type="number" value={settings.dailyGoal} />
          </label>
          <label className="field">每日新單字數量
            <input max={100} min={1} onChange={(event) => setSettings({ ...settings, newWordsPerDay: Number(event.target.value) })} required type="number" value={settings.newWordsPerDay} />
          </label>
          <label className="field">發音速度 <span className="range-value">{settings.speechRate.toFixed(1)}×</span>
            <input max={1.5} min={0.5} onChange={(event) => setSettings({ ...settings, speechRate: Number(event.target.value) })} step={0.1} type="range" value={settings.speechRate} />
          </label>
          <label className="field">顯示模式
            <select onChange={(event) => setSettings({ ...settings, theme: event.target.value as UserSettings["theme"] })} value={settings.theme}>
              <option value="system">跟隨裝置</option><option value="light">淺色模式</option><option value="dark">深色模式</option>
            </select>
          </label>
        </section>
        <section className="dashboard-card settings-section account-security">
          <div className="settings-title"><span className="icon-tile"><ShieldCheck size={19} /></span><div><h2>帳號安全</h2><p>你的字卡與學習紀錄僅供本人存取</p></div></div>
          <p>登入方式：{user.providerData.some((provider) => provider.providerId === "google.com") ? "Google" : "電子郵件與密碼"}</p>
        </section>
        <div className="settings-save-row"><button className="button" disabled={busy} type="submit"><Save size={17} /> {busy ? "儲存中…" : "儲存設定"}</button></div>
      </form>
    </main>
  );
}

function applyTheme(theme: UserSettings["theme"]) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
  document.documentElement.dataset.theme = resolved;
  localStorage.setItem("lexiai:theme", resolved);
}
