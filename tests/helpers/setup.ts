import { beforeAll } from "vitest";
import { settled } from "./next-dynamic";
beforeAll(async () => { await settled(); });