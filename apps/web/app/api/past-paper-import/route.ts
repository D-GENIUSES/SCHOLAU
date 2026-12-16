import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getRequestSupabase, allowRequestWrite } from "@/lib/supabase/request";
import { getR2Storage, putCourseMaterial, verifyCourseMaterialObject } from "@/lib/r2-storage";
import { z } from "zod";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });
async function adminClient(request: Request) {
  const client = await getRequestSupabase(request);
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error("Unauthorised");
  const { data, error } = await client.rpc("admin_user_creation_access_v1");
  if (error || data?.actor_id !== auth.user.id) throw new Error("Unauthorised");
  return client;
}
export async function POST(request: Request) {
  if (!allowRequestWrite(request)) return reply("Request origin is not allowed.", 403);
  try {
    const client = await adminClient(request);
    // Direct-to-storage uploads avoid the hosting provider's request-body limit.
    if (request.headers.get("content-type")?.includes("application/json")) {
      const input = z.object({ action: z.enum(["prepare", "complete"]), universityId: z.string().uuid(), courseId: z.string().uuid().nullable(), departmentIds: z.array(z.string().uuid()), sha256: z.string().regex(/^[a-f0-9]{64}$/), filename: z.string().min(1).max(500), mime: z.enum(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png"]), bytes: z.number().int().min(1).max(50 * 1024 * 1024) }).parse(await request.json());
      const objectKey = `past-papers/${input.sha256}`;
      if (input.action === "prepare") {
        const { client: storage, bucket } = getR2Storage();
        const uploadUrl = await getSignedUrl(storage, new PutObjectCommand({ Bucket: bucket, Key: objectKey, ContentType: input.mime, ContentLength: input.bytes, Metadata: { sha256: input.sha256 } }), { expiresIn: 600 });
        return NextResponse.json({ uploadUrl }, { headers });
      }
      await verifyCourseMaterialObject(objectKey, input.bytes, input.sha256);
      const { data, error } = await client.rpc("admin_create_past_import_v1", { p_university_id: input.universityId, p_course_id: input.courseId, p_department_ids: input.departmentIds, p_sha256: input.sha256, p_filename: input.filename, p_mime_type: input.mime, p_bytes: input.bytes });
      if (error) return reply("Could not queue this file. Check its academic destination.", 422);
      return NextResponse.json({ id: data.id, status: data.status, paper_ids: data.paper_ids }, { headers });
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > 50 * 1024 * 1024) return reply("Choose a file between 1 byte and 50 MB.", 400);
    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = file.name.split(".").pop()?.toLowerCase();
    const pdf = bytes.subarray(0, 5).toString() === "%PDF-";
    const png = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    const jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const docx = ext === "docx" && bytes[0] === 0x50 && bytes[1] === 0x4b;
    const mime = pdf ? "application/pdf" : png ? "image/png" : jpg ? "image/jpeg" : docx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : null;
    if (!mime) return reply("Upload a PDF, DOCX, JPG or PNG file.", 400);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    await putCourseMaterial(`past-papers/${sha256}`, bytes, sha256, mime);
    const { data, error } = await client.rpc("admin_create_past_import_v1", {
      p_university_id: String(form.get("universityId") ?? ""), p_course_id: String(form.get("courseId") ?? "") || null,
      p_department_ids: JSON.parse(String(form.get("departmentIds") ?? "[]")), p_sha256: sha256,
      p_filename: file.name, p_mime_type: mime, p_bytes: bytes.length,
    });
    if (error) return reply("Could not queue this file. Check its academic destination.", 422);
    return NextResponse.json({ id: data.id, status: data.status, paper_ids: data.paper_ids }, { headers });
  } catch (e) {
    return reply(e instanceof Error && e.message === "Unauthorised" ? "Administrator access required." : "Upload failed. Check storage configuration and retry.", e instanceof Error && e.message === "Unauthorised" ? 403 : 503);
  }
}
export async function GET(request: Request) {
  try {
    const client = await adminClient(request);
    const { data, error } = await client.rpc("admin_past_import_source_v1", { p_id: new URL(request.url).searchParams.get("id") });
    if (error || !data) return reply("Source not found.", 404);
    const { client: storage, bucket } = getR2Storage();
    const url = await getSignedUrl(storage, new GetObjectCommand({ Bucket: bucket, Key: data.object_key, ResponseContentDisposition: "inline", ResponseContentType: data.mime_type }), { expiresIn: 300 });
    return NextResponse.json({ url, mime: data.mime_type, filename: data.filename }, { headers });
  } catch { return reply("Unable to open the source document.", 403); }
}
