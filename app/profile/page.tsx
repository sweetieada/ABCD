"use client";

import Image from "next/image";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { updateProfile } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth-context";
import { getFirebaseAuthErrorMessage } from "@/lib/firebase/auth";
import { getFirebaseStorage } from "@/lib/firebase/client";
import { listCards, listReviewsBetween } from "@/lib/firestore/cards";
import { listDecks } from "@/lib/firestore/decks";
import { getAvatarFileValidationError } from "@/lib/profile/avatar";
import {
  countReviewedCards,
  getReviewPeriods,
  type ReviewStats,
} from "@/lib/reviews/stats";
import type { ReviewActivity } from "@/lib/reviews/stats";

export default function ProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const avatarInput = useRef<HTMLInputElement>(null);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  useEffect(() => {
    let active = true;
    async function loadStats() {
      if (!user) return;
      setError(null);
      try {
        const periods = getReviewPeriods(new Date());
        const decks = (await listDecks(user.uid)).filter((deck) => !deck.deleting);
        const cardsByDeck = await Promise.all(
          decks.map((deck) => listCards(user.uid, deck.id)),
        );
        const cards = cardsByDeck.flat().filter((card) => !card.deleting);
        const activities: ReviewActivity[] = [];
        for (let offset = 0; offset < cards.length; offset += 10) {
          const batch = cards.slice(offset, offset + 10);
          const activitiesByCard = await Promise.all(
            batch.map(async (card) => {
              const reviews = await listReviewsBetween(
                user.uid,
                card.deckId,
                card.id,
                periods.thisYear.start,
                periods.thisYear.end,
              );
              return reviews.map((review): ReviewActivity => ({
                cardId: `${card.deckId}/${card.id}`,
                reviewedAt: review.reviewedAt,
              }));
            }),
          );
          activities.push(...activitiesByCard.flat());
        }
        if (active) setStats(countReviewedCards(activities, periods));
      } catch (loadError) {
        if (active) setError(getFirebaseAuthErrorMessage(loadError));
      }
    }

    void loadStats();
    return () => {
      active = false;
    };
  }, [user]);

  if (loading || !user) {
    return <main className="page-shell" aria-live="polite">正在載入帳號…</main>;
  }

  const profileName = user.displayName || "Memory Card 學習者";
  const createdAt = user.metadata.creationTime
    ? new Intl.DateTimeFormat("zh-TW", { dateStyle: "long" }).format(
        new Date(user.metadata.creationTime),
      )
    : "—";
  const providerLabels = user.providerData
    .map((provider) => {
      if (provider.providerId === "google.com") return "Google";
      if (provider.providerId === "password") return "電子郵件與密碼";
      return "其他";
    })
    .filter((provider, index, providers) => providers.indexOf(provider) === index);

  async function handleAvatarChange(file: File | undefined) {
    if (!user || !file) return;
    const validationError = getAvatarFileValidationError(file);
    if (validationError) {
      setAvatarError(validationError);
      setAvatarMessage(null);
      if (avatarInput.current) avatarInput.current.value = "";
      return;
    }

    setAvatarBusy(true);
    setAvatarError(null);
    setAvatarMessage(null);
    try {
      const avatarRef = ref(getFirebaseStorage(), `users/${user.uid}/profile/avatar`);
      await uploadBytes(avatarRef, file, { contentType: file.type });
      const photoURL = await getDownloadURL(avatarRef);
      await updateProfile(user, { photoURL });
      await refreshUser();
      setAvatarMessage("大頭照已更新。");
    } catch (uploadError) {
      setAvatarError(getFirebaseAuthErrorMessage(uploadError));
    } finally {
      setAvatarBusy(false);
      if (avatarInput.current) avatarInput.current.value = "";
    }
  }

  async function handleAvatarRemove() {
    if (!user) return;
    setAvatarBusy(true);
    setAvatarError(null);
    setAvatarMessage(null);
    try {
      await updateProfile(user, { photoURL: null });
      try {
        await deleteObject(ref(getFirebaseStorage(), `users/${user.uid}/profile/avatar`));
      } catch (deleteError) {
        if (
          typeof deleteError !== "object"
          || deleteError === null
          || !("code" in deleteError)
          || deleteError.code !== "storage/object-not-found"
        ) {
          throw deleteError;
        }
      }
      await refreshUser();
      setAvatarMessage("已移除大頭照。");
    } catch (removeError) {
      setAvatarError(getFirebaseAuthErrorMessage(removeError));
    } finally {
      setAvatarBusy(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="panel panel-wide stack profile-panel">
        <header className="profile-header">
          <div className="profile-identity">
            <div className="profile-avatar" aria-label="個人頭像">
              {user.photoURL ? (
                <Image
                  alt={`${profileName}的大頭照`}
                  className="avatar-image"
                  height={88}
                  src={user.photoURL}
                  unoptimized
                  width={88}
                />
              ) : (
                <span aria-hidden="true">{profileName[0]?.toUpperCase()}</span>
              )}
            </div>
            <div>
              <p className="eyebrow">個人檔案</p>
              <h1>{profileName}</h1>
              <p className="muted-copy">{user.email || "未設定電子郵件"}</p>
            </div>
          </div>
          <Link className="button button-secondary profile-link" href="/dashboard">
            返回首頁
          </Link>
        </header>

        <section className="avatar-settings" aria-label="個人頭像設定">
          <div>
            <h2>個人頭像</h2>
            <p className="muted-copy">支援 JPG、PNG、WebP，檔案大小上限 5 MB。</p>
          </div>
          <div className="avatar-actions">
            <input
              accept="image/jpeg,image/png,image/webp"
              className="visually-hidden"
              onChange={(event) => void handleAvatarChange(event.currentTarget.files?.[0])}
              ref={avatarInput}
              type="file"
            />
            <button
              className="button button-secondary"
              disabled={avatarBusy}
              onClick={() => avatarInput.current?.click()}
              type="button"
            >
              {avatarBusy ? "處理中…" : user.photoURL ? "更換大頭照" : "上傳大頭照"}
            </button>
            {user.photoURL && (
              <button
                className="button button-secondary"
                disabled={avatarBusy}
                onClick={() => void handleAvatarRemove()}
                type="button"
              >
                移除大頭照
              </button>
            )}
          </div>
          {avatarError && <p className="notice" role="alert">{avatarError}</p>}
          {avatarMessage && <p className="notice" role="status">{avatarMessage}</p>}
        </section>

        <section className="profile-details" aria-label="帳號資訊">
          <div>
            <span>帳號建立日期</span>
            <strong>{createdAt}</strong>
          </div>
          <div>
            <span>登入方式</span>
            <strong>{providerLabels.join("、") || "—"}</strong>
          </div>
        </section>

        <section aria-labelledby="review-stats-title">
          <div className="stats-heading">
            <div>
              <p className="eyebrow">學習紀錄</p>
              <h2 id="review-stats-title">複習單字統計</h2>
            </div>
            <span className="stats-period-note">依裝置時區計算</span>
          </div>
          {error ? (
            <p className="notice" role="alert">{error}</p>
          ) : stats === null ? (
            <p className="muted-copy" aria-live="polite">正在整理你的學習紀錄…</p>
          ) : (
            <div className="stats-grid">
              <article className="stat-card">
                <span>今天</span>
                <strong>{stats.today}</strong>
                <small>個單字</small>
              </article>
              <article className="stat-card">
                <span>本週</span>
                <strong>{stats.thisWeek}</strong>
                <small>個單字</small>
              </article>
              <article className="stat-card">
                <span>本月</span>
                <strong>{stats.thisMonth}</strong>
                <small>個單字</small>
              </article>
              <article className="stat-card">
                <span>今年</span>
                <strong>{stats.thisYear}</strong>
                <small>個單字</small>
              </article>
            </div>
          )}
          <p className="stats-footnote">
            統計有複習紀錄的單字卡；同一張卡在各期間內只計算一次。
          </p>
        </section>
      </section>
    </main>
  );
}
