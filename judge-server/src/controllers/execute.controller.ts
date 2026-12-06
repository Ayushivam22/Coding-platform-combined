import type { Request, Response } from "express";
import { executionService } from "../services/execution.service.js";
import { getLanguageConfig, getSupportedLanguageList } from "../languages/config.js";
import type { ExecuteRequest } from "../types/execution.js";

export async function executeController(req: Request, res: Response): Promise<void> {
  const { language, code, stdin, timeoutMs } = req.body as Partial<ExecuteRequest>;

  // Validate language
  if (!language || typeof language !== "string" || !getLanguageConfig(language)) {
    res.status(400).json({
      error: `Unsupported or missing language. Supported languages: ${getSupportedLanguageList().join(", ")}`,
    });
    return;
  }

  // Validate code
  if (!code || typeof code !== "string" || code.trim().length === 0) {
    res.status(400).json({
      error: "Code is required and cannot be empty",
    });
    return;
  }

  // Validate stdin if provided
  if (stdin !== undefined && typeof stdin !== "string") {
    res.status(400).json({
      error: "stdin must be a string",
    });
    return;
  }

  // Validate timeoutMs if provided
  if (timeoutMs !== undefined && (typeof timeoutMs !== "number" || timeoutMs <= 0)) {
    res.status(400).json({
      error: "timeoutMs must be a positive number",
    });
    return;
  }

  try {
    const result = await executionService.execute({
      language,
      code,
      stdin: stdin ?? "",
      timeoutMs: timeoutMs !== undefined ? timeoutMs : undefined,
    });

    if (result.status === "INTERNAL_ERROR") {
      res.status(500).json(result);
      return;
    }

    res.status(200).json(result);
  } catch (err) {
    console.error("[ExecuteController] Unexpected error:", err);
    res.status(500).json({
      success: false,
      status: "INTERNAL_ERROR",
      stdout: "",
      stderr: "",
      exitCode: null,
      executionTime: 0,
      error: err instanceof Error ? err.message : "Internal Server Error",
    });
  }
}
