import resourcesFallback from "../../../data/resources.in.json";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ResourceRecordSchema,
  type ResourceRecord,
  type ResourceTag,
} from "@/lib/validation/schemas";
import { ResourceModel } from "@/models/Resource";

const fallbackResources: ResourceRecord[] = (resourcesFallback as unknown[]).map(
  (item) => ResourceRecordSchema.parse(item)
);

export function getStaticVerifiedResources(): ResourceRecord[] {
  return fallbackResources;
}

export async function matchVerifiedResources(
  tags?: ResourceTag[]
): Promise<{ resources: ResourceRecord[]; fromFallback: boolean }> {
  let allResources: ResourceRecord[] = [];
  let fromFallback = false;

  try {
    await connectToDatabase();
    const docs = await ResourceModel.find({ status: "verified" })
      .sort({ phone: 1 })
      .lean();

    if (docs.length > 0) {
      allResources = docs.map((doc) =>
        ResourceRecordSchema.parse({
          name: doc.name,
          nameHi: doc.nameHi,
          phone: doc.phone,
          tags: doc.tags,
          coverage: doc.coverage,
          stateNote: doc.stateNote,
          sourceUrl: doc.sourceUrl,
          lastVerifiedAt: doc.lastVerifiedAt,
          status: doc.status,
          isAdminVerified: Boolean(doc.isAdminVerified),
        })
      );
    } else {
      allResources = fallbackResources;
      fromFallback = true;
    }
  } catch {
    allResources = fallbackResources;
    fromFallback = true;
  }

  return {
    resources: filterAndPrioritizeResources(allResources, tags),
    fromFallback,
  };
}

export function filterAndPrioritizeResources(
  resources: ResourceRecord[],
  tags?: ResourceTag[]
): ResourceRecord[] {
  const verifiedOnly = resources.filter((r) => {
    if (r.status !== "verified") return false;
    const isFoodOrNgo = r.tags.includes("food") && !r.tags.includes("disaster");
    if (isFoodOrNgo && !r.isAdminVerified) return false;
    return true;
  });

  if (!tags || tags.length === 0) {
    return sortWith112First(verifiedOnly);
  }

  const tagSet = new Set(tags);
  const matched = verifiedOnly.filter(
    (r) => r.phone === "112" || r.tags.some((t) => tagSet.has(t))
  );

  return sortWith112First(matched);
}

function sortWith112First(list: ResourceRecord[]): ResourceRecord[] {
  return [...list].sort((a, b) => {
    if (a.phone === "112") return -1;
    if (b.phone === "112") return 1;
    return a.phone.localeCompare(b.phone);
  });
}
