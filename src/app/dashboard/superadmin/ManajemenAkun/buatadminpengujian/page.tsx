"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function RedirectAdminPengujianAkunPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard/superadmin/ManajemenAkun/buatadminunit");
  }, [router]);

  return null;
}
