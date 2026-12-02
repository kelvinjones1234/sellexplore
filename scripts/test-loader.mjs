import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread } from "node:worker_threads";

if (isMainThread) {
  register(import.meta.url);
}

const EXTENSIONS = [".ts", ".tsx", ".mts", ".mjs", ".js", ".cjs"];

function resolveCandidateFile(basePath) {
  const candidates = [
    basePath,
    ...EXTENSIONS.map((ext) => `${basePath}${ext}`),
    ...EXTENSIONS.map((ext) => path.join(basePath, `index${ext}`)),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/cache") {
    return nextResolve("next/cache.js", context);
  }

  let basePath = null;
  if (specifier.startsWith("@/")) {
    basePath = path.resolve(process.cwd(), specifier.slice(2));
  } else if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    basePath = path.resolve(
      path.dirname(fileURLToPath(context.parentURL)),
      specifier,
    );
  }

  if (basePath) {
    const resolvedUrl = resolveCandidateFile(basePath);
    if (resolvedUrl) {
      return { shortCircuit: true, url: resolvedUrl };
    }
  }

  return nextResolve(specifier, context);
}
