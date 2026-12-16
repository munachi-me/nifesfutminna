import { prisma } from "@/lib/db/client";

export async function isUsernameTaken(normalized: string): Promise<boolean> {
  if (!normalized) return false;
  const existing = await prisma.user.findUnique({
    where: { usernameNormalized: normalized },
    select: { id: true },
  });
  return Boolean(existing);
}
