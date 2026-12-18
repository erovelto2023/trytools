import { NextResponse } from "next/server";
import { getPublicNeonLibrary } from "@/lib/neonshift/boards";

export const dynamic = "force-dynamic";

/** Public list of admin boards and the default background picture. */
export async function GET() {
  const library = await getPublicNeonLibrary();
  return NextResponse.json(library);
}
