"use client";

import React from "react";
import DashboardLayoutWrapper from "@/components/dashboard/DashboardLayoutWrapper";
import AdminUnitGuard from "@/components/guards/AdminUnitGuard";

export default function AdminUnitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayoutWrapper role="admin_unit" Guard={AdminUnitGuard}>
      {children}
    </DashboardLayoutWrapper>
  );
}
