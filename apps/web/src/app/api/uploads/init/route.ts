import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { minioStorage } from "@/server/storage/minio";

const schema = z.object({
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().optional(),
  prefix: z.string().optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = schema.parse(await request.json());
  const upload = await minioStorage.createPresignedUpload(body);
  return NextResponse.json(upload);
}
