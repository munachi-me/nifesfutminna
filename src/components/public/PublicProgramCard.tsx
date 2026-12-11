import { ProgramCard, programImageId, type ProgramCardData } from "@/components/programs/ProgramCard";
import { richTextToPlainText } from "@/lib/content/rich-text";
import type { AttachmentFile } from "@/components/content/AttachmentGallery";

export interface PublicProgramCardData extends Omit<ProgramCardData, "imageId" | "audience" | "description" | "campus"> {
  description: string | null;
  scope: string;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
  files: AttachmentFile[];
}

export function PublicProgramCard({ program }: { program: PublicProgramCardData }) {
  const audience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";
  const imageFile = program.files.find((file) => file.mimeType.startsWith("image/"));
  return (
    <ProgramCard
      href={`/programs/${program.id}`}
      actionLabel="View program"
      imageFit="contain"
      program={{
        id: program.id,
        title: program.title,
        startsAt: program.startsAt,
        venue: program.venue,
        scope: program.scope,
        status: program.status,
        imageId: imageFile?.id ?? programImageId(program.files),
        imageName: imageFile?.originalName,
        audience,
        campus: program.campus?.name ?? null,
        description: program.description ? richTextToPlainText(program.description, 220) : null,
      }}
    />
  );
}
