import { getCatalog } from "@/lib/catalog";

export async function GET() {
  try {
    return Response.json(await getCatalog(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load catalog", error);
    return Response.json({ error: "Could not load the catalog." }, { status: 503 });
  }
}
