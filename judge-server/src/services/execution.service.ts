import type { Container } from "../container/types.js";
import { createContainer } from "../container/container.js";
import { DEFAULT_IMAGE } from "../container/constants.js";
import { createWorkspace, prepareWorkspace, removeWorkspace } from "../workspace/workspace.js";
import type { Workspace } from "../workspace/types.js";
import { compile } from "../compiler/compiler.js";
import { execute } from "../executor/executor.js";
import { ExecutionStatus } from "../executor/types.js";
import { getLanguageConfig } from "../languages/config.js";
import type { ExecuteRequest, ExecuteResponse } from "../types/execution.js";

export class ExecutionService {
  async execute(request: ExecuteRequest): Promise<ExecuteResponse> {
    const langConfig = getLanguageConfig(request.language);
    if (!langConfig) {
      return {
        success: false,
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr: "",
        exitCode: null,
        executionTime: 0,
        error: `Unsupported language: ${request.language}`,
      };
    }

    const submissionId = `exec-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const envTimeout = process.env.DEFAULT_TIMEOUT_MS ? parseInt(process.env.DEFAULT_TIMEOUT_MS, 10) : 5000;
    const timeoutMs = request.timeoutMs && request.timeoutMs > 0 ? request.timeoutMs : envTimeout;

    let workspace: Workspace | undefined;
    let container: Container | undefined;

    try {
      // 1. Create temporary workspace
      workspace = await createWorkspace(submissionId);

      // 2. Write source code and stdin
      await prepareWorkspace(
        workspace,
        langConfig.sourceFile,
        request.code,
        request.stdin ?? ""
      );

      // 3. Create isolated container
      const image = langConfig.image ?? process.env.DOCKER_IMAGE ?? DEFAULT_IMAGE;
      container = await createContainer({
        workspace,
        image,
      });

      // 4. Compile if language requires compilation
      if (langConfig.compileCmd) {
        const compileCmd = langConfig.compileCmd(langConfig.sourceFile);
        const compileResult = await compile(container.id, compileCmd);

        if (!compileResult.success) {
          return {
            success: false,
            status: "COMPILE_ERROR",
            stdout: compileResult.stdout,
            stderr: compileResult.stderr,
            exitCode: compileResult.exitCode,
            executionTime: compileResult.durationMs,
          };
        }
      }

      // 5. Execute program with stdin and timeout
      const runCmd = langConfig.runCmd(langConfig.sourceFile);
      const executionResult = await execute(
        container.id,
        "input.txt",
        runCmd,
        { timeoutMs }
      );

      if (executionResult.status === ExecutionStatus.TIME_LIMIT_EXCEEDED) {
        return {
          success: false,
          status: "TIME_LIMIT_EXCEEDED",
          stdout: executionResult.stdout,
          stderr: executionResult.stderr,
          exitCode: null,
          executionTime: executionResult.durationMs,
        };
      }

      if (executionResult.status === ExecutionStatus.RUNTIME_ERROR) {
        return {
          success: false,
          status: "RUNTIME_ERROR",
          stdout: executionResult.stdout,
          stderr: executionResult.stderr,
          exitCode: executionResult.exitCode,
          executionTime: executionResult.durationMs,
        };
      }

      return {
        success: true,
        status: "COMPLETED",
        stdout: executionResult.stdout,
        stderr: executionResult.stderr,
        exitCode: 0,
        executionTime: executionResult.durationMs,
      };
    } catch (error) {
      console.error("[ExecutionService] Error:", error);
      return {
        success: false,
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr: "",
        exitCode: null,
        executionTime: 0,
        error: error instanceof Error ? error.message : "Internal Server Error",
      };
    } finally {
      // 6. Cleanup container
      if (container) {
        try {
          await container.remove();
        } catch (err) {
          console.error("[ExecutionService] Failed to remove container:", err);
        }
      }

      // 7. Cleanup workspace
      if (workspace) {
        try {
          await removeWorkspace(workspace);
        } catch (err) {
          console.error("[ExecutionService] Failed to remove workspace:", err);
        }
      }
    }
  }
}

export const executionService = new ExecutionService();
