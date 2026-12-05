"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ScholauApi } from "@scholau/api";
import { ScholauApiProvider } from "@scholau/api/react";
import { AdminShell } from "./admin-shell";
import { AdminCourses } from "./admin-courses";
import { EditorialQueue } from "./editorial-queue";
import { AdminPageHeader } from "./shared";
import AdminDashboard from "@/app/admin/page";
/** Development-only harness. Every editorial request is intercepted by the isolated database browser test. */
export function EditorialPreview() {
  const params = useSearchParams();
  const screen = params.get("screen") ?? "review";
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [api] = useState(() => {
    const request = async (action: string, args: unknown = {}) => {
      const r = await fetch("/__admin-editorial-fixture/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message ?? "Preview request failed.");
      return data;
    };
    return {
      getMyProfile: async () => ({
        id: "91000000-0000-4000-8000-000000000001",
        display_name: "Editorial Admin",
        avatar_path: null,
        roles: ["admin"],
      }),
      admin: {
        editorialContext: () => request("context"),
        editorialList: (filters: unknown) => request("list", filters),
        editorialItem: (type: string, id: string) =>
          request("item", { type, id }),
        editorialMutate: (args: unknown) => request("mutate", args),
        editorialBulkPublish: (args: unknown) => request("bulk", args),
        savedView: (args: unknown) => request("view", args),
        retire: (args: unknown) => request("retire", args),
      },
    } as unknown as ScholauApi;
  });
  return (
    <QueryClientProvider client={client}>
      <ScholauApiProvider api={api}>
        <AdminShell
          previewPathname={
            screen === "dashboard"
              ? "/admin"
              : screen === "courses"
                ? "/admin/courses"
                : "/admin/review"
          }
        >
          {screen === "dashboard" ? (
            <AdminDashboard />
          ) : screen === "courses" ? (
            <AdminCourses />
          ) : (
            <>
              <AdminPageHeader
                title="Review queue"
                description="Isolated editorial workflow preview"
              />
              <EditorialQueue />
            </>
          )}
        </AdminShell>
      </ScholauApiProvider>
    </QueryClientProvider>
  );
}
