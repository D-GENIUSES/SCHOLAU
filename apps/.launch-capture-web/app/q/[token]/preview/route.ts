import { getSharedStudyQuestion } from "@/lib/shared-study-server";
import { socialPreviewImage } from "@/lib/social-preview-image";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const question = await getSharedStudyQuestion(token);
    // Keep the eligibility lookup fresh: shared questions may be withdrawn.
    return socialPreviewImage(question ?? undefined, "public, max-age=0, s-maxage=300, must-revalidate");
  } catch {
    return socialPreviewImage(undefined, "no-store");
  }
}
