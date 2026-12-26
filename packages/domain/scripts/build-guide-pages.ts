import { writeFileSync } from "node:fs";
import { generatedFile, renderGuidePages } from "./guide-pages.ts";

writeFileSync(generatedFile, renderGuidePages());
