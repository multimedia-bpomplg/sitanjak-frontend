"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export default function AdminPengujianLegacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const query = typeof window !== "undefined" ? window.location.search : "";
    const targetPath = (pathname || "/dashboard/admin-pengujian").replace(
      /^\/dashboard\/admin-pengujian/,
      "/dashboard/admin-unit",
    );
    router.replace(`${targetPath}${query}`);
  }, [pathname, router]);

  return <>{children}</>;
}
