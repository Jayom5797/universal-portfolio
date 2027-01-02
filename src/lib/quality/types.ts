/** One result of a quality check. Messages are plain sentences and never quote the person's content. */
export interface Finding {
  /** The id of the check in the quality skill's metadata, for example "content-unchanged". */
  check: string;
  severity: "error" | "warning";
  message: string;
  blockId?: string;
}
