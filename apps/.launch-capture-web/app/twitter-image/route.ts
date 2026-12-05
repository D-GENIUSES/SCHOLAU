import { socialPreviewImage } from "@/lib/social-preview-image";

export const runtime = "nodejs";
export const revalidate = 86400;

export async function GET() {
  return socialPreviewImage();
}
