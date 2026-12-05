import Image from "next/image";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, StatusBadge } from "@/components/ui";
import { updateProfileAction, uploadProfilePhotoAction } from "../actions";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { saved, error } = await searchParams;
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      tags: { include: { tag: true, unit: true, family: { include: { identity: true } } } },
      unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true } },
      familyMemberships: { where: { status: "ACTIVE" }, include: { family: { include: { identity: true } } } },
    },
  });
  if (!user) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">My profile</h1>
        <StatusBadge status={user.status} />
      </div>
      {saved ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Profile updated.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Update failed ({error}).</p> : null}

      <Card title="Account">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Name</dt><dd>{user.name}</dd></div>
          <div><dt className="text-slate-500">Email</dt><dd>{user.email}</dd></div>
          <div><dt className="text-slate-500">Campus</dt><dd>{user.campus?.name ?? "Not set"}</dd></div>
          <div><dt className="text-slate-500">Department</dt><dd>{user.department ?? "Not set"}</dd></div>
          <div><dt className="text-slate-500">Academic level</dt><dd>{user.academicLevel ?? "Not set"}</dd></div>
          <div><dt className="text-slate-500">Matric number</dt><dd>{user.matricNumber ?? "Optional, not provided"}</dd></div>
        </dl>
      </Card>

      <Card title="Designations">
        {user.tags.length === 0 ? <p className="text-sm text-slate-500">No designations.</p> : (
          <div className="flex flex-wrap gap-2">
            {user.tags.map((tag) => (
              <span key={tag.id} className="rounded-full bg-[var(--nifes-blue)]/10 px-3 py-1 text-xs font-medium text-[var(--nifes-blue)]">
                {tag.unit ? tag.unit.headDesignation : tag.family ? `${tag.family.identity.name} ${tag.tag.name}` : tag.tag.name}
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card title="Edit details">
        <form action={updateProfileAction} className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Phone
            <input name="phone" defaultValue={user.phone ?? ""} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Location
            <input name="location" defaultValue={user.location ?? ""} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Department
            <input name="department" defaultValue={user.department ?? ""} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Academic level
            <select name="academicLevel" defaultValue={user.academicLevel ?? ""} className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Select</option>
              {["100", "200", "300", "400", "500"].map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white">Save changes</button>
          </div>
        </form>
        <p className="mt-2 text-xs text-slate-400">Academic level changes are recorded in your profile history.</p>
      </Card>

      <Card title="Profile picture">
        {user.photoFileId ? <Image src={`/api/files/${user.photoFileId}`} alt="Profile" width={96} height={96} unoptimized className="mb-3 h-24 w-24 rounded-full object-cover" /> : null}
        <form action={uploadProfilePhotoAction} encType="multipart/form-data" className="flex flex-wrap items-end gap-2">
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="text-sm" />
          <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Upload</button>
        </form>
        <p className="mt-2 text-xs text-slate-400">Images are compressed on delivery. Maximum size is configurable (default 5 MB).</p>
      </Card>
    </div>
  );
}
