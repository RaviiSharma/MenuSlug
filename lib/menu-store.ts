import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { buildDriveViewUrl } from "./drive";
import { normalizeQrDesign, type QrDesignConfig } from "./qr-design";
import {
  DEFAULT_QR_BG_COLOR,
  DEFAULT_QR_COLOR,
  DEFAULT_QR_SIZE,
  DEFAULT_SUBTITLE,
  EXAMPLE_DRIVE_ID,
  normalizeSlug,
  validateSlug,
} from "./validation";

export interface MenuRecord {
  slug: string;
  restaurantName: string;
  driveFileId: string;
  driveUrl: string;
  qrColor: string;
  qrBgColor: string;
  qrSize: number;
  showLabel: boolean;
  subtitle: string;
  qrDesign?: QrDesignConfig;
  createdAt: string;
  updatedAt: string;
}

export type SaveMenuInput = Omit<MenuRecord, "createdAt" | "updatedAt">;

/**
 * Resolves the JSON store location dynamically so tests and deployments can
 * override MENUS_DATA_PATH cleanly without module cache hacks.
 */
function getDataFilePath(): string {
  return path.resolve(
    process.env.MENUS_DATA_PATH || path.join(process.cwd(), "data", "menus.json")
  );
}

const DEFAULT_SEED_MENUS: MenuRecord[] = [
  {
    slug: "royal-spice",
    restaurantName: "Royal Spice",
    driveFileId: EXAMPLE_DRIVE_ID,
    driveUrl: buildDriveViewUrl(EXAMPLE_DRIVE_ID),
    qrColor: DEFAULT_QR_COLOR,
    qrBgColor: DEFAULT_QR_BG_COLOR,
    qrSize: DEFAULT_QR_SIZE,
    showLabel: true,
    subtitle: DEFAULT_SUBTITLE,
    qrDesign: normalizeQrDesign(undefined, {
      qrColor: DEFAULT_QR_COLOR,
      qrBgColor: DEFAULT_QR_BG_COLOR,
    }),
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

// Serializes writes within the Node process to prevent clobbering concurrent JSON updates.
let writeQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function writeFileAtomically(
  filePath: string,
  menus: MenuRecord[]
): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  const payload = JSON.stringify(menus, null, 2) + "\n";
  await fs.writeFile(tmpPath, payload, "utf8");
  await fs.rename(tmpPath, filePath);
}

async function ensureStoreFile(filePath: string): Promise<void> {
  try {
    await fs.access(filePath);
  } catch {
    await writeFileAtomically(filePath, DEFAULT_SEED_MENUS);
  }
}

function hydrateRecord(item: MenuRecord): MenuRecord {
  const design = normalizeQrDesign(item.qrDesign, {
    qrColor: item.qrColor,
    qrBgColor: item.qrBgColor,
  });
  return {
    slug: normalizeSlug(item.slug),
    restaurantName: item.restaurantName,
    driveFileId: item.driveFileId,
    driveUrl: item.driveUrl || buildDriveViewUrl(item.driveFileId),
    qrColor: design.dotColor.color,
    qrBgColor: design.bgColor.color,
    qrSize: item.qrSize,
    showLabel: Boolean(item.showLabel),
    subtitle: typeof item.subtitle === "string" ? item.subtitle : DEFAULT_SUBTITLE,
    qrDesign: design,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

async function readAllMenus(): Promise<MenuRecord[]> {
  const filePath = getDataFilePath();
  await ensureStoreFile(filePath);
  const raw = await fs.readFile(filePath, "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return (parsed as MenuRecord[]).map(hydrateRecord);
}

export async function listMenus(): Promise<MenuRecord[]> {
  const menus = await readAllMenus();
  return [...menus].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getMenuBySlug(slug: string): Promise<MenuRecord | null> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return null;
  const menus = await readAllMenus();
  return menus.find((menu) => menu.slug === normalized) ?? null;
}

export async function saveMenu(
  input: SaveMenuInput
): Promise<{ menu: MenuRecord; created: boolean }> {
  const normalizedSlug = normalizeSlug(input.slug);
  const slugError = validateSlug(normalizedSlug);
  if (slugError) {
    throw new Error(slugError);
  }

  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readAllMenus();
    const now = new Date().toISOString();
    const existingIndex = menus.findIndex(
      (menu) => menu.slug === normalizedSlug
    );
    const normalizedDesign = normalizeQrDesign(input.qrDesign, {
      qrColor: input.qrColor,
      qrBgColor: input.qrBgColor,
    });

    const sanitizedFields = {
      slug: normalizedSlug,
      restaurantName: input.restaurantName.trim(),
      driveFileId: input.driveFileId.trim(),
      driveUrl: buildDriveViewUrl(input.driveFileId.trim()),
      qrColor: normalizedDesign.dotColor.color,
      qrBgColor: normalizedDesign.bgColor.color,
      qrSize: input.qrSize,
      showLabel: Boolean(input.showLabel),
      subtitle: input.subtitle.trim(),
      qrDesign: normalizedDesign,
    };

    if (existingIndex >= 0) {
      const updated: MenuRecord = {
        ...sanitizedFields,
        createdAt: menus[existingIndex].createdAt,
        updatedAt: now,
      };
      menus[existingIndex] = updated;
      await writeFileAtomically(filePath, menus);
      return { menu: updated, created: false };
    }

    const createdRecord: MenuRecord = {
      ...sanitizedFields,
      createdAt: now,
      updatedAt: now,
    };
    menus.unshift(createdRecord);
    await writeFileAtomically(filePath, menus);
    return { menu: createdRecord, created: true };
  });
}

export async function deleteMenuBySlug(slug: string): Promise<boolean> {
  const normalizedSlug = normalizeSlug(slug);
  if (validateSlug(normalizedSlug) !== null) return false;

  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readAllMenus();
    const filtered = menus.filter((menu) => menu.slug !== normalizedSlug);
    if (filtered.length === menus.length) return false;
    await writeFileAtomically(filePath, filtered);
    return true;
  });
}
