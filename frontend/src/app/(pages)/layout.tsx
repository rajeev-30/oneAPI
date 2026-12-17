"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { setUser, setLoading } from "@/store/slices/authSlice";
import { setMobile } from "@/store/slices/uiSlice";
import { getUser } from "@/lib/api/auth";
import { Navbar } from "@/components/layout/navbar";
import { clearLocalAuth } from "@/lib/auth/session";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((s) => s.auth);
  const [authVerified, setAuthVerified] = useState(false);

  // Auth guard
  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        dispatch(setLoading(true));
        const userData = await getUser();
        if (active) {
          dispatch(setUser(userData));
          setAuthVerified(true);
        }
      } catch {
        if (active) {
          await clearLocalAuth(dispatch);
          router.replace("/login");
        }
      } finally {
        if (active) dispatch(setLoading(false));
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [dispatch, router]);

  // Mobile detection
  useEffect(() => {
    const check = () => dispatch(setMobile(window.innerWidth < 768));
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [dispatch]);

  if (!authVerified || !isAuthenticated) {
    return (
      <div className="h-screen flex items-center justify-center bg-surface-primary">
        <div className="flex gap-1.5">
          <span className="w-2 h-2 bg-brand-500 rounded-full animate-bounce [animation-delay:0ms]" />
          <span className="w-2 h-2 bg-brand-500 rounded-full animate-bounce [animation-delay:150ms]" />
          <span className="w-2 h-2 bg-brand-500 rounded-full animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-surface-primary overflow-hidden">
      <Navbar />
      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
