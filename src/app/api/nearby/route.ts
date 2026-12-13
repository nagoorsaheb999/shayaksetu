import { NextRequest } from "next/server";
import { matchVerifiedResources } from "@/features/resources/matchResources";
import { fetchNearbyOsmPlaces } from "@/lib/geo/overpass";
import { errorResponse, okResponse } from "@/lib/validation/api";

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return errorResponse(
      "INVALID_COORDINATES",
      "Valid lat and lng query parameters are required.",
      400
    );
  }

  const [osm, dbFood] = await Promise.all([
    fetchNearbyOsmPlaces(lat, lng),
    matchVerifiedResources(["food"]),
  ]);

  const adminVerifiedNgos = dbFood.resources.filter(
    (r) => r.phone !== "112" && r.isAdminVerified
  );

  return okResponse({
    places: osm.places,
    unavailable: osm.unavailable,
    attribution: "From OpenStreetMap, not verified",
    verifiedFoodAndNgos: adminVerifiedNgos,
  });
}
