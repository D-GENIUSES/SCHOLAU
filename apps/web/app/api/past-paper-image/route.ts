import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getRequestSupabase, allowRequestWrite } from "@/lib/supabase/request";
import { getR2Storage, putCourseMaterial } from "@/lib/r2-storage";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" };
export async function POST(request: Request) {
  if (!allowRequestWrite(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const client = await getRequestSupabase(request);
    const { error: access } = await client.rpc("admin_user_creation_access_v1");
    if (access) return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
    const form = await request.formData(); const file = form.get("file");
    if (!(file instanceof File) || file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "Choose an image under 4 MB" }, { status: 400 });
    const { data: bytes, info } = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 36_000_000 }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer({ resolveWithObject: true });
    const id = randomUUID();
    await putCourseMaterial(`past-paper-images/${id}.webp`, bytes, createHash("sha256").update(bytes).digest("hex"), "image/webp");
    const { error } = await client.rpc("admin_register_past_asset_v1", { p_id: id, p_paper_id: String(form.get("paperId")), p_width: info.width, p_height: info.height });
    if (error) throw new Error("Image could not be attached. Save the exam first.");
    return NextResponse.json({ src: `/api/past-paper-image?id=${id}`, alt: file.name, width: info.width, height: info.height }, { headers });
  } catch { return NextResponse.json({ error: "Could not attach the image. Save the exam first and use a valid image under 4 MB." }, { status: 422, headers }); }
}
export async function GET(request: Request) {
  try {
    const client = await getRequestSupabase(request);
    const { data, error } = await client.rpc("get_past_asset_v1", { p_id: new URL(request.url).searchParams.get("id") });
    if (error || !data) return new NextResponse(null, { status: 404, headers });
    const { client: storage, bucket } = getR2Storage();
    const url = await getSignedUrl(storage, new GetObjectCommand({ Bucket: bucket, Key: data.object_key, ResponseContentType: "image/webp" }), { expiresIn: 300 });
    return new NextResponse(null, { status: 302, headers: { ...headers, Location: url } });
  } catch { return new NextResponse(null, { status: 503, headers }); }
}
