"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getFirebaseErrorMessage } from "@/lib/firebase/errors";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { ensureUserProfile } from "@/lib/firestore/profiles";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void Promise.resolve()
      .then(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(getFirebaseAuth(), async (nextUser) => {
          if (!active) return;
          setUser(nextUser);
          setError(null);
          if (!nextUser) {
            setLoading(false);
            return;
          }

          try {
            await ensureUserProfile(nextUser);
          } catch (profileError) {
            if (active) setError(getFirebaseErrorMessage(profileError));
          } finally {
            if (active) setLoading(false);
          }
        });
      })
      .catch((initializationError: unknown) => {
        if (!active) return;
        setError(getFirebaseErrorMessage(initializationError));
        setLoading(false);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const auth = getFirebaseAuth();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setUser(null);
      return;
    }
    await currentUser.reload();
    setUser(auth.currentUser);
  }, []);

  const value = useMemo(
    () => ({ user, loading, error, refreshUser }),
    [user, loading, error, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
