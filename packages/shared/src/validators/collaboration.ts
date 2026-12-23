import { z } from "zod";

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB (standard Supabase signed uploads)

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set<string>([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(5000, "Comment cannot exceed 5,000 characters"),
  parentId: z.string().min(1).nullable().optional(),
});

export const updateCommentSchema = z.object({
  body: z.string().trim().min(1).max(5000),
});

export const requestAttachmentUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().min(1).max(MAX_ATTACHMENT_BYTES),
});

export const confirmAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().min(1).max(MAX_ATTACHMENT_BYTES),
  storageKey: z.string().trim().min(10).max(500),
});

export function validateAttachmentPolicy(
  mimeType: string,
  sizeBytes: number
): { ok: true } | { ok: false; reason: string } {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mimeType)) {
    return { ok: false, reason: `Unsupported file type: ${mimeType}` };
  }
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      reason: `File size must be between 1 byte and ${MAX_ATTACHMENT_BYTES / (1024 * 1024)} MB`,
    };
  }
  return { ok: true };
}

/**
 * Extracts unique @mention handles (e.g. "@priya", "@aarav.m") from comment text
 * while ignoring standard email addresses like "name@company.com".
 */
export function extractMentionHandles(body: string): string[] {
  const matches = new Set<string>();
  const regex = /(?:^|[\s(])@([a-zA-Z0-9._-]{2,40})\b/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(body)) !== null) {
    matches.add(match[1].toLowerCase());
  }
  return Array.from(matches);
}
