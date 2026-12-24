"use client";

import { useSearchParams } from "next/navigation";
import { CalendarView } from "@/components/calendar-view";
import { HistoryView } from "@/components/history-view";

export function HistoryRoot() {
  return useSearchParams().get("view") === "calendar" ? <CalendarView /> : <HistoryView />;
}
