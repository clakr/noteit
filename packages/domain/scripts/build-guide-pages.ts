import { writeFileSync } from "node:fs";
import { generatedFile, guideVersionOf, readGuidePages, renderGuidePages } from "./guide-pages.ts";

const pages = readGuidePages();
writeFileSync(generatedFile, renderGuidePages(pages));
console.log(`guideVersion: ${guideVersionOf(pages)}`);
