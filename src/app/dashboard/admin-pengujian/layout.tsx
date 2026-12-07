"use client";

import React from "react";
import DashboardLayoutWrapper from "@/components/dashboard/DashboardLayoutWrapper";
import AdminPengujianGuard from "@/components/guards/AdminPengujianGuard";

export default function AdminPengujianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayoutWrapper
      role="admin_pengujian"
      Guard={AdminPengujianGuard}
    >
      {children}
    </DashboardLayoutWrapper>
  );
}
