import { promises as fs } from "fs";
import path from "path";

import type { ProblemAssets, Workspace } from "../types.js";

const ROOT_WORKSPACE = path.resolve(process.cwd(), "workspaces");

/**
 * Creates an empty workspace for a submission.
 */
export async function createWorkspace(
  submissionId: string
): Promise<Workspace> {
  const workspacePath = path.join(ROOT_WORKSPACE, submissionId);

  await fs.mkdir(workspacePath, {
    recursive: true,
  });

  return {
    id: submissionId,
    path: workspacePath,
  };
}

/**
 * Prepares the workspace for standalone execution.
 * Writes the source code to the given source file and stdin to input.txt.
 */
export async function prepareWorkspace(
  workspace: Workspace,
  sourceFilename: string,
  sourceCode: string,
  stdin: string = ""
): Promise<void> {
  const sourcePath = path.join(workspace.path, sourceFilename);
  const inputPath = path.join(workspace.path, "input.txt");

  await fs.writeFile(sourcePath, sourceCode, "utf8");
  await fs.writeFile(inputPath, stdin, "utf8");
}

/**
 * Copies problem assets and writes the user's solution.
 */
export async function populateWorkspace(
  workspace: Workspace,
  assets: ProblemAssets,
  sourceCode: string
): Promise<void> {
  const userCodePath = path.join(
    workspace.path,
    "code.cpp"
  );

  const driverPath = path.join(
    workspace.path,
    "main.cpp"
  );

  const testcasePath = path.join(
    workspace.path,
    "testcases.txt"
  );

  await fs.writeFile(userCodePath, sourceCode);

  await fs.copyFile(
    assets.driverPath,
    driverPath
  );

  await fs.copyFile(
    assets.testcasePath,
    testcasePath
  );
}

/**
 * Deletes the workspace recursively.
 */
export async function removeWorkspace(
  workspace: Workspace
): Promise<void> {
  await fs.rm(workspace.path, {
    recursive: true,
    force: true,
  });
}