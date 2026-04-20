"use client";

import { AppProvider } from "@/app/lib/state";
import type { Estudio } from "@/app/lib/schema";

import { AppLayout } from "./AppLayout";

interface Props {
  initialData: Estudio | null;
}

export function AppShell({ initialData }: Props) {
  return (
    <AppProvider initialData={initialData}>
      <AppLayout />
    </AppProvider>
  );
}
