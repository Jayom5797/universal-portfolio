import { groundOps } from "@/lib/ai/grounding";
import {
  checkContentOverflow, checkContentUnchanged, checkContrast, checkDesignConsistency, checkLayoutCompatibility, checkPinnedLayouts, checkTypography,
} from "./checks";
import { checkMotionCss, checkPerformanceCss, checkResponsiveCss } from "./css";
/**
 * Every function a quality skill may name in `checks[].ref`. The skill validator reads the names from the metadata and
 * tests/quality-checks.test.ts looks each one up here, so a skill cannot claim a check that does not exist.
 */
export const QUALITY_CHECKS = {
  checkContentUnchanged, groundOps, checkDesignConsistency, checkLayoutCompatibility, checkContrast, checkTypography,
  checkResponsiveCss, checkContentOverflow, checkMotionCss, checkPerformanceCss, checkPinnedLayouts,
} as const;
