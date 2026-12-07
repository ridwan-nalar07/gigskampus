import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_FOLDERS = new Set(["gigs", "avatars"]);
const ALLOWED_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

function detectImageType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A (full 8-byte signature)
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawFolder = formData.get("folder");
    const folder =
      typeof rawFolder === "string" && ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "gigs";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File gambar wajib dipilih." }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "File gambar kosong." }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar maksimal 2 MB." },
        { status: 400 }
      );
    }

    if (file.type && !ALLOWED_MIMES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, atau WEBP." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageType(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "File bukan gambar JPG, PNG, atau WEBP yang valid." },
        { status: 400 }
      );
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const targetDir = path.join(process.cwd(), "storage", "uploads", folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), buffer);

    return NextResponse.json(
      { url: `/api/uploads/${folder}/${filename}` },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah gambar." },
      { status: 500 }
    );
  }
}
