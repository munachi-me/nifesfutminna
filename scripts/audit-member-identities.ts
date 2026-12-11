import { prisma } from "../src/lib/db/client";
import { findPotentialDuplicateMembers } from "../src/modules/members/member-identity.service";

async function main() {
  const groups = await findPotentialDuplicateMembers();
  if (groups.length === 0) {
    console.log("No case-insensitive duplicate member emails found.");
    return;
  }
  console.log(`${groups.length} potential duplicate email group(s):`);
  for (const group of groups) {
    console.log(`\n${group.normalizedEmail}`);
    for (const member of group.members) {
      console.log(`  ${member.id} · ${member.name} · ${member.campusKey ?? "no campus"} · ${member.email}`);
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
