import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { connectNoteit } from "./noteit-reads.ts";
import { App } from "./router.tsx";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root element");

const reads = await connectNoteit(`${location.origin}/mcp/rpc`);

createRoot(root).render(
  <StrictMode>
    <App reads={reads} />
  </StrictMode>,
);
