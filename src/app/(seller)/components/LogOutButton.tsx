"use client";
import React from "react";
import { signOut } from "next-auth/react";
import { LogOutIcon } from "../../../components/icons";

const LogoutButton = () => {
  const handleLogout = () => signOut({ callbackUrl: "/signin" });

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="group flex items-center w-[190px] px-3 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
    >
      <LogOutIcon className="h-5 w-5 mr-3" />
      Sign Out
    </button>
  );
};

export default LogoutButton;
