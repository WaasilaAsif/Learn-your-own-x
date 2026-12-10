import fs from "node:fs";
import path from "node:path";

export interface EnvContactConfig {
  contactName: string;
  phoneNumber: string;
  timeoutSeconds: number;
}

function parseDotEnvFile(filePath: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!fs.existsSync(filePath)) return result;

  try {
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  } catch {
    // ignore read errors
  }

  return result;
}

/**
 * Reads contact details and timeout fresh from .env.local / .env
 * (falling back to process.env), so editing .env takes effect
 * immediately without even restarting the dev server.
 */
export function getEnvContactConfig(): EnvContactConfig {
  const cwd = process.cwd();
  const dotEnv = parseDotEnvFile(path.join(cwd, ".env"));
  const dotEnvLocal = parseDotEnvFile(path.join(cwd, ".env.local"));

  const getVar = (key: string): string | undefined =>
    dotEnvLocal[key] ?? dotEnv[key] ?? process.env[key];

  const contactName =
    getVar("TARGET_CONTACT_NAME")?.trim() ||
    getVar("IMRAN_CONTACT_NAME")?.trim() ||
    "Abdul Wasiq";
  const phoneNumber =
    getVar("TARGET_PHONE_NUMBER")?.trim() ||
    getVar("IMRAN_PHONE_NUMBER")?.trim() ||
    "+92 325 0505438";
  const rawTimeout = Number(getVar("CALL_TIMEOUT_SECONDS"));
  const timeoutSeconds =
    Number.isFinite(rawTimeout) && rawTimeout >= 5 && rawTimeout <= 180
      ? Math.round(rawTimeout)
      : 60;

  return {
    contactName,
    phoneNumber,
    timeoutSeconds,
  };
}
