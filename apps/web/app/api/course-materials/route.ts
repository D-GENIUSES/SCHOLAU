import { NextRequest, NextResponse } from "next/server";
import { getRequestSupabase } from "@/lib/supabase/request";
import { UUID_PATTERN } from "@/lib/lesson-asset-path";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" };
const reply = (message: string, status: number) => NextResponse.json({ message }, { status, headers });

export async function GET(request: NextRequest) {
  const offeringId = request.nextUrl.searchParams.get("offeringId") ?? "";
  const material = request.nextUrl.searchParams.get("material");
  if (!UUID_PATTERN.test(offeringId) || (material !== null && !/^[a-f0-9]{64}$/.test(material))) return reply("Choose a valid course and material.", 400);
  try {
    const client = await getRequestSupabase(request);
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return reply("Sign in to view course materials.", 401);
    if (material === null) {
      const { data, error } = await client.rpc("get_course_materials_v1", { p_offering_id: offeringId });
      if (error) return reply("Course materials could not be loaded. Check your enrollment or try again.", 403);
      return NextResponse.json({ items: data.items }, { headers });
    }
    // Source originals are staff review evidence. Students read the published
    // lessons in-app; never issue a storage URL from this student endpoint.
    return reply("Read course materials inside ScholAu. Source downloads are not available.", 403);
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_BEARER_TOKEN") return reply("Sign in to continue.", 401);
    return reply("Course material access is temporarily unavailable.", 503);
  }
}
