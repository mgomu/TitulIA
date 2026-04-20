import demoRaw from "@/public/demo-analysis.json";

import { AppShell } from "./components/AppShell";
import { EstudioSchema, type Estudio } from "./lib/schema";

function loadDemoData(): Estudio | null {
  if (!demoRaw || (typeof demoRaw === "object" && Object.keys(demoRaw).length === 0)) {
    return null;
  }
  const parsed = EstudioSchema.safeParse(demoRaw);
  return parsed.success ? parsed.data : null;
}

export default function Page() {
  const initialData = loadDemoData();
  return <AppShell initialData={initialData} />;
}
