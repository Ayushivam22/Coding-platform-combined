import {
  createWorkspace,
  prepareWorkspace,
  removeWorkspace,
} from "../workspace/index.js";
import { promises as fs } from "node:fs";
import path from "node:path";

async function runTest() {
  console.log("Testing workspace creation, preparation, and cleanup...");
  const workspace = await createWorkspace("demo-test");

  await prepareWorkspace(
    workspace,
    "main.cpp",
    `#include <iostream>\nint main(){ std::cout << "OK"; return 0; }`,
    "10 20"
  );

  const mainContent = await fs.readFile(path.join(workspace.path, "main.cpp"), "utf8");
  const inputContent = await fs.readFile(path.join(workspace.path, "input.txt"), "utf8");

  if (!mainContent.includes("OK") || inputContent !== "10 20") {
    throw new Error("Workspace files do not match expected contents");
  }

  await removeWorkspace(workspace);
  console.log("✅ Workspace test passed!");
}

runTest().catch((err) => {
  console.error("❌ Workspace test failed:", err);
  process.exit(1);
});