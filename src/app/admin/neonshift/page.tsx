import MazeBuilder from "@/components/admin/MazeBuilder";
import { getAdminNeonLibrary } from "@/lib/neonshift/boards";

export const dynamic = "force-dynamic";
export const metadata = { title: "Neon Shift boards" };

export default async function AdminNeonShiftPage() {
  let library = { background: "", boards: [] as Awaited<ReturnType<typeof getAdminNeonLibrary>>["boards"] };
  try {
    library = await getAdminNeonLibrary();
  } catch (error) {
    console.error("[admin/neonshift page]", error);
  }
  return <MazeBuilder initialBoards={library.boards} initialBackground={library.background} />;
}
