"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminPengujianLegacyRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/admin-unit");
  }, [router]);
  return null;
}
