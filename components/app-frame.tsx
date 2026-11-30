"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CircleHelp,
  LayoutDashboard,
  Library,
  LogOut,
  Moon,
  Settings,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/firebase/auth-context";
import { signOutUser } from "@/lib/firebase/auth";

const navigation = [
  { href: "/dashboard", label: "學習總覽", icon: LayoutDashboard },
  { href: "/cards", label: "我的字卡庫", icon: Library },
  { href: "/study", label: "智慧學習", icon: BrainCircuit },
  { href: "/generate", label: "主題字彙庫", icon: Library },
  { href: "/quiz", label: "智慧測驗", icon: CircleHelp },
  { href: "/profile", label: "個人檔案", icon: UserRound },
  { href: "/analytics", label: "學習分析", icon: BarChart3 },
];

const accountNavigation = [
  { href: "/settings", label: "個人設定", icon: Settings },
];

export function AppFrame({ children }: Readonly<{ children: ReactNode }>) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const showNavigation = !loading && Boolean(user) && !isAuthPage;

  useEffect(() => {
    const savedTheme = localStorage.getItem("lexiai:theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const nextTheme = savedTheme === "dark" || (savedTheme !== "light" && prefersDark) ? "dark" : "light";
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  if (!showNavigation) return <>{children}</>;

  return (
    <div className="app-frame">
      <aside className="app-sidebar">
        <Link className="brand-lockup" href="/dashboard" aria-label="Memory Card 學習總覽">
          <span className="brand-mark"><BookOpen size={20} /></span>
          <span>
            <strong>Memory Card</strong>
            <small>智慧字彙學習</small>
          </span>
        </Link>
        <p className="nav-caption">學習空間</p>
        <nav className="main-navigation" aria-label="主要導覽">
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link
              aria-current={pathname === href ? "page" : undefined}
              className={`nav-link${pathname === href ? " active" : ""}`}
              href={href}
              key={href}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <p className="nav-caption">我的帳號</p>
        <nav className="main-navigation" aria-label="帳號設定">
          {accountNavigation.map(({ href, label, icon: Icon }) => (
            <Link
              aria-current={pathname === href ? "page" : undefined}
              className={`nav-link${pathname === href ? " active" : ""}`}
              href={href}
              key={href}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <button
          className="theme-toggle"
          onClick={() => {
            const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            localStorage.setItem("lexiai:theme", nextTheme);
            document.documentElement.dataset.theme = nextTheme;
          }}
          type="button"
        >
          <Moon size={18} />
          <span>切換顯示模式</span>
        </button>
        <button
          className="theme-toggle signout-toggle"
          onClick={() => void signOutUser()
            .then(() => router.replace("/login"))
            .catch(() => setNavigationError("登出失敗，請稍後再試。"))}
          type="button"
        >
          <LogOut size={18} />
          <span>登出</span>
        </button>
        {navigationError && <p className="navigation-error" role="alert">{navigationError}</p>}
        <div className="sidebar-account">
          <div className="account-avatar">
            {user?.photoURL ? (
              <Image
                alt=""
                className="avatar-image"
                height={40}
                src={user.photoURL}
                unoptimized
                width={40}
              />
            ) : (
              (user?.displayName || user?.email || "L")[0]?.toUpperCase()
            )}
          </div>
          <div className="account-name">
            <strong>{user?.displayName || "Memory Card 學習者"}</strong>
            <span>{user?.email}</span>
          </div>
        </div>
      </aside>
      <div className="app-content">
        <header className="mobile-topbar">
          <Link className="brand-lockup" href="/dashboard">
            <span className="brand-mark"><BookOpen size={18} /></span>
            <strong>Memory Card</strong>
          </Link>
          <span className="mobile-user">{user?.displayName || user?.email}</span>
        </header>
        <div className="page-content">{children}</div>
      </div>
      <nav className="mobile-navigation" aria-label="手機導覽">
        {navigation.slice(0, 6).map(({ href, label, icon: Icon }) => (
          <Link
            aria-current={pathname === href ? "page" : undefined}
            className={`mobile-nav-link${pathname === href ? " active" : ""}`}
            href={href}
            key={href}
          >
            <Icon size={20} />
            <span>{label.replace("我的", "").replace("智慧", "")}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
