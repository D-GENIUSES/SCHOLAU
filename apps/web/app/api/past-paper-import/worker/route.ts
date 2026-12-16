import { timingSafeEqual, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { extractPastPapers } from "@scholau/core/ingestion";
import { getCourseMaterialBytes, verifyCourseMaterialObject } from "@/lib/r2-storage";

export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(request: Request) {
  const provided = Buffer.from(request.headers.get("x-ingestion-worker-secret") ?? "");
  const expected = Buffer.from(process.env.INGESTION_WORKER_SECRET ?? "");
  if (!expected.length || provided.length !== expected.length || !timingSafeEqual(provided, expected)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return NextResponse.json({ error: "Worker not configured" }, { status: 503 });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: job, error } = await admin.rpc("claim_past_import_v1");
  if (error) return NextResponse.json({ error: "Could not claim an import" }, { status: 503 });
  if (!job) return NextResponse.json({ processed: 0 });
  try {
    const bytes = await getCourseMaterialBytes(job.object_key);
    await verifyCourseMaterialObject(job.object_key, bytes.length, job.sha256);
    if (createHash("sha256").update(bytes).digest("hex") !== job.sha256) throw new Error("Source checksum mismatch");
    const text = job.mime_type.includes("wordprocessingml") ? (await (await import("mammoth")).extractRawText({ buffer: bytes })).value : undefined;
    const papers = await extractPastPapers({ filename: job.filename, sha256: job.sha256, mimeType: job.mime_type, text, base64: text ? undefined : bytes.toString("base64") });
    if (text !== undefined) for (const paper of papers) paper.reviewIssues = [...(paper.reviewIssues ?? []), "Compare the Word source with this extraction, including any images, equations and tables that may not be present in its plain text."];
    const finished = await admin.rpc("finish_past_import_v1", { p_id: job.id, p_lease: job.lease, p_papers: papers, p_error: null });
    if (finished.error) throw new Error("Could not validate and save the extracted papers.");
    return NextResponse.json({ processed: 1 });
  } catch {
    const { error: finishError } = await admin.rpc("finish_past_import_v1", { p_id: job.id, p_lease: job.lease, p_papers: null, p_error: "Extraction could not be completed. Check the source document and AI configuration, then retry." });
    return NextResponse.json({ processed: 0, retryable: true }, { status: finishError ? 503 : 502 });
  }
}
