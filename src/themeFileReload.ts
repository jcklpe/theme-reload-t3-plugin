import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import { msg } from "gt-react";
import { useSyncExternalStore } from "react";

import { refreshTheme } from "./hooks/useTheme";
import { m } from "./i18n/messages";
import { appAtomRegistry } from "./rpc/atomRegistry";
import { localEnvironmentIdAtom } from "./state/primaryEnvironment";
import { projectEnvironment } from "./state/projects";
import {
  getCustomThemes,
  invalidateCustomThemes,
  updateCustomTheme,
  type ThemeDefinition,
} from "./themePalette";
import { parseThemeImport } from "./vscodeThemeImport";

// Theme id → absolute path of the file it reloads from, on this machine only.
const LINKS_STORAGE_KEY = "theme-reload:links:v1";
const listeners = new Set<() => void>();
let linksSnapshot: Readonly<Record<string, string>> | null = null;

function readLinks(): Readonly<Record<string, string>> {
  if (linksSnapshot) return linksSnapshot;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LINKS_STORAGE_KEY) ?? "{}");
    linksSnapshot =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? Object.fromEntries(
            Object.entries(parsed).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string",
            ),
          )
        : {};
  } catch {
    linksSnapshot = {};
  }
  return linksSnapshot;
}

function writeLink(themeId: string, path: string): void {
  linksSnapshot = { ...readLinks(), [themeId]: path };
  try {
    window.localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(linksSnapshot));
  } catch {
    // The link still works until the window reloads.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The file a custom theme reloads from, or null before one is chosen. */
export function useThemeFileLink(themeId: string): string | null {
  return useSyncExternalStore(subscribe, () => readLinks()[themeId] ?? null);
}

export function themeFileName(path: string): string {
  return path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1);
}

function parentFolder(path: string): string {
  const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return cut <= 0 ? path.slice(0, cut + 1) || "/" : path.slice(0, cut);
}

/** Opens the system file picker and returns the chosen file's path, which only the desktop app can see. */
function chooseThemeFilePath(): Promise<string | null> {
  const getPathForFile = window.desktopBridge?.getPathForFile;
  if (!getPathForFile) {
    return Promise.reject(new Error(m(msg("Reloading from a file needs the T3 Code desktop app."))));
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      resolve(file ? getPathForFile(file) || null : null);
    });
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

async function readThemeFile(path: string): Promise<string> {
  const environmentId = appAtomRegistry.get(localEnvironmentIdAtom);
  if (!environmentId) throw new Error(m(msg("T3 Code is still connecting. Try again.")));
  const result = await executeAtomQuery(
    appAtomRegistry,
    projectEnvironment.readFile({
      environmentId,
      input: { cwd: parentFolder(path), relativePath: path },
    }),
    { label: "Reload theme file", reportFailure: false, refresh: true },
  );
  if (result._tag === "Failure") {
    throw new Error(m(msg`Couldn’t read ${{ name: themeFileName(path) }}.`));
  }
  if (result.value.truncated) throw new Error(m(msg("That file is too large for a theme.")));
  return result.value.contents;
}

export type ThemeReloadResult =
  | { readonly status: "reloaded"; readonly theme: ThemeDefinition; readonly path: string }
  | { readonly status: "cancelled" };

/**
 * Reads the theme's file again and replaces the installed copy, keeping its id and collection.
 * The first reload, or one with `chooseFile`, asks which file to use and remembers it.
 */
export async function reloadThemeFromFile(
  theme: ThemeDefinition,
  { chooseFile = false }: { readonly chooseFile?: boolean } = {},
): Promise<ThemeReloadResult> {
  const linked = readLinks()[theme.id];
  const path = !chooseFile && linked ? linked : await chooseThemeFilePath();
  if (!path) return { status: "cancelled" };
  const parsed = parseThemeImport(await readThemeFile(path));
  const installed = getCustomThemes().find((candidate) => candidate.id === theme.id) ?? theme;
  const reloaded = updateCustomTheme({
    ...parsed,
    id: installed.id,
    ...(installed.collection ? { collection: installed.collection } : {}),
  });
  writeLink(theme.id, path);
  invalidateCustomThemes();
  refreshTheme();
  return { status: "reloaded", theme: reloaded, path };
}
