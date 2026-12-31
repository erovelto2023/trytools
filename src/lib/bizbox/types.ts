import type { BizBoxBase } from "./calendar";
import type { BizBoxEditable } from "./content";

/** A file shown under Resources on a box page. */
export type BizBoxFileView = {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: string;
  section: string;
  description: string;
  createdAt: string;
};

/** One box with admin edits and files merged in. */
export type MergedBizBox = BizBoxBase & BizBoxEditable & { files: BizBoxFileView[] };
