"use client";
import { signOut } from "next-auth/react";
import { LogOutIcon } from "@/src/components/icons";

const LogoutButton = () => {
  const handleLogout = () => signOut({ callbackUrl: "/signin" });

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="group flex items-center gap-2.5 w-full min-h-[44px] px-2.5 py-2 text-[13px] font-medium tracking-[-0.01em] text-[var(--dash-ink-tertiary)] rounded-[10px] hover:text-white hover:bg-[var(--dash-danger)] active:scale-[0.96] transition-[color,background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
    >
      <LogOutIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.6} />
      <span>Sign Out</span>
    </button>
  );
};

export default LogoutButton;
