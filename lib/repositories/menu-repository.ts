import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { ObjectId, type Db } from "mongodb";
import {
  DatabaseUnavailableError,
  DuplicateSlugError,
  getMongoDb,
  isDuplicateKeyError,
  isMongoConfigured,
  isVercelRuntime,
} from "../db/mongodb";
import { buildDriveViewUrl } from "../drive";
import {
  DEFAULT_HEADER_ICON,
  isHeaderLogoDataUrl,
  normalizeHeaderIcon,
  normalizeHeaderLogo,
  type MenuHeaderIconId,
} from "../header-logo";
import { normalizeQrDesign, type QrDesignConfig } from "../qr-design";
import {
  DEFAULT_QR_BG_COLOR,
  DEFAULT_QR_COLOR,
  DEFAULT_QR_SIZE,
  DEFAULT_SUBTITLE,
  EXAMPLE_DRIVE_ID,
  normalizeSlug,
  validateSlug,
} from "../validation";

export type MenuStatus = "active" | "archived";

export interface MenuRecord {
  slug: string;
  restaurantName: string;
  driveFileId: string;
  driveUrl: string;
  status: MenuStatus;
  qrColor: string;
  qrBgColor: string;
  qrSize: number;
  showLabel: boolean;
  subtitle: string;
  qrDesign?: QrDesignConfig;
  headerIcon?: MenuHeaderIconId;
  headerLogo?: string | null;
  hasCustomLogo?: boolean;
  hasHeaderLogo?: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface PublicMenuSummary {
  slug: string;
  restaurantName: string;
  driveFileId: string;
  status: MenuStatus;
  headerIcon: MenuHeaderIconId;
  headerLogo: string | null;
  updatedAt: string;
}

export type SaveMenuInput = Omit<
  MenuRecord,
  "createdAt" | "updatedAt" | "archivedAt" | "status" | "hasCustomLogo" | "hasHeaderLogo"
> & {
  status?: MenuStatus;
};

interface MongoMenuDoc {
  _id?: ObjectId;
  slug: string;
  restaurantName: string;
  driveFileId: string;
  driveUrl: string;
  status: MenuStatus;
  qrColor: string;
  qrBgColor: string;
  qrSize: number;
  showLabel: boolean;
  subtitle: string;
  qrDesign: QrDesignConfig;
  logoId: ObjectId | null;
  hasCustomLogo: boolean;
  headerIcon?: MenuHeaderIconId;
  headerLogoId?: ObjectId | null;
  headerLogoUrl?: string | null;
  hasHeaderLogo?: boolean;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}

interface MongoLogoDoc {
  _id?: ObjectId;
  sha256: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  dataUrl: string;
  byteSize: number;
  createdAt: Date;
}

function getStorageMode(): "mongodb" | "local-json" {
  if (isMongoConfigured()) return "mongodb";
  return "local-json";
}

function assertWritableLocalStore(): void {
  if (isVercelRuntime() && !isMongoConfigured()) {
    throw new DatabaseUnavailableError(
      "This deployment runs in Zero-DB static mode (data/menus.json). Add or edit menus locally and run git push to publish updates."
    );
  }
}

function parseDataUrlMeta(
  dataUrl: string
): { mimeType: "image/png" | "image/jpeg" | "image/webp"; byteSize: number; sha256: string } | null {
  const match = /^data:(image\/(?:png|jpe?g|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match?.[1] || !match[2]) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType =
    rawMime === "image/jpg" || rawMime === "image/jpeg"
      ? "image/jpeg"
      : rawMime === "image/webp"
        ? "image/webp"
        : "image/png";
  const byteSize = Math.floor((match[2].length * 3) / 4);
  const sha256 = createHash("sha256").update(dataUrl).digest("hex");
  return { mimeType, byteSize, sha256 };
}

/**
 * Deduplicates binary logo payloads into the `logos` collection so `menus`
 * documents remain compact and list queries stay blazing fast.
 */
export async function upsertDedupedLogo(
  db: Db,
  dataUrl: string | null
): Promise<ObjectId | null> {
  if (!dataUrl) return null;
  const meta = parseDataUrlMeta(dataUrl);
  if (!meta) return null;

  const logos = db.collection<MongoLogoDoc>("logos");
  const existing = await logos.findOne(
    { sha256: meta.sha256 },
    { projection: { _id: 1 } }
  );
  if (existing?._id) return existing._id;

  try {
    const inserted = await logos.insertOne({
      sha256: meta.sha256,
      mimeType: meta.mimeType,
      dataUrl,
      byteSize: meta.byteSize,
      createdAt: new Date(),
    });
    return inserted.insertedId;
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      const winner = await logos.findOne(
        { sha256: meta.sha256 },
        { projection: { _id: 1 } }
      );
      if (winner?._id) return winner._id;
    }
    throw err;
  }
}

export async function loadLogoDataUrl(
  db: Db,
  logoId: ObjectId | null | undefined
): Promise<string | null> {
  if (!logoId) return null;
  const doc = await db
    .collection<MongoLogoDoc>("logos")
    .findOne({ _id: logoId }, { projection: { dataUrl: 1 } });
  return doc?.dataUrl ?? null;
}

function toMenuRecord(
  doc: MongoMenuDoc,
  resolvedLogoDataUrl: string | null,
  resolvedHeaderLogo: string | null
): MenuRecord {
  const normalizedDesign = normalizeQrDesign(
    {
      ...doc.qrDesign,
      customLogoDataUrl: resolvedLogoDataUrl,
    },
    { qrColor: doc.qrColor, qrBgColor: doc.qrBgColor }
  );

  return {
    slug: doc.slug,
    restaurantName: doc.restaurantName,
    driveFileId: doc.driveFileId,
    driveUrl: doc.driveUrl || buildDriveViewUrl(doc.driveFileId),
    status: doc.status === "archived" ? "archived" : "active",
    qrColor: normalizedDesign.dotColor.color,
    qrBgColor: normalizedDesign.bgColor.color,
    qrSize: doc.qrSize,
    showLabel: Boolean(doc.showLabel),
    subtitle: doc.subtitle ?? DEFAULT_SUBTITLE,
    qrDesign: normalizedDesign,
    headerIcon: normalizeHeaderIcon(doc.headerIcon),
    headerLogo: resolvedHeaderLogo,
    hasCustomLogo: Boolean(doc.hasCustomLogo || doc.logoId),
    hasHeaderLogo: Boolean(doc.hasHeaderLogo || doc.headerLogoId || doc.headerLogoUrl),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    archivedAt: doc.archivedAt ? doc.archivedAt.toISOString() : null,
  };
}

function sanitizeSaveFields(input: SaveMenuInput) {
  const normalizedSlug = normalizeSlug(input.slug);
  const slugError = validateSlug(normalizedSlug);
  if (slugError) {
    throw new Error(slugError);
  }
  const normalizedDesign = normalizeQrDesign(input.qrDesign, {
    qrColor: input.qrColor,
    qrBgColor: input.qrBgColor,
  });
  const driveFileId = input.driveFileId.trim();
  const headerIcon = normalizeHeaderIcon(input.headerIcon);
  const headerLogo = normalizeHeaderLogo(input.headerLogo);

  return {
    slug: normalizedSlug,
    restaurantName: input.restaurantName.trim(),
    driveFileId,
    driveUrl: buildDriveViewUrl(driveFileId),
    qrColor: normalizedDesign.dotColor.color,
    qrBgColor: normalizedDesign.bgColor.color,
    qrSize: input.qrSize,
    showLabel: Boolean(input.showLabel),
    subtitle: input.subtitle.trim(),
    qrDesign: normalizedDesign,
    headerIcon,
    headerLogo,
  };
}

async function resolveHeaderLogoStorage(
  db: Db,
  headerLogo: string | null
): Promise<{
  headerLogoId: ObjectId | null;
  headerLogoUrl: string | null;
  hasHeaderLogo: boolean;
}> {
  if (!headerLogo) {
    return { headerLogoId: null, headerLogoUrl: null, hasHeaderLogo: false };
  }
  if (isHeaderLogoDataUrl(headerLogo)) {
    const headerLogoId = await upsertDedupedLogo(db, headerLogo);
    return {
      headerLogoId,
      headerLogoUrl: null,
      hasHeaderLogo: Boolean(headerLogoId),
    };
  }
  return {
    headerLogoId: null,
    headerLogoUrl: headerLogo,
    hasHeaderLogo: true,
  };
}

/* ============================================================================
 * Local JSON Fallback Adapter (development & tests when MONGODB_URI is unset)
 * ============================================================================ */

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
    status: "active",
    qrColor: DEFAULT_QR_COLOR,
    qrBgColor: DEFAULT_QR_BG_COLOR,
    qrSize: DEFAULT_QR_SIZE,
    showLabel: true,
    subtitle: DEFAULT_SUBTITLE,
    qrDesign: normalizeQrDesign(undefined, {
      qrColor: DEFAULT_QR_COLOR,
      qrBgColor: DEFAULT_QR_BG_COLOR,
    }),
    headerIcon: DEFAULT_HEADER_ICON,
    headerLogo: null,
    hasCustomLogo: false,
    hasHeaderLogo: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
  },
];

let writeQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function writeFileAtomically(filePath: string, menus: MenuRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(menus, null, 2) + "\n", "utf8");
  await fs.rename(tmpPath, filePath);
}

const initPromises = new Map<string, Promise<void>>();

async function ensureStoreFile(filePath: string): Promise<void> {
  try {
    await fs.access(filePath);
    return;
  } catch {
    // Coalesce concurrent cold-start seeds (e.g. generateMetadata + Page running in parallel)
  }

  let pending = initPromises.get(filePath);
  if (!pending) {
    pending = (async () => {
      try {
        await fs.access(filePath);
      } catch {
        await writeFileAtomically(filePath, DEFAULT_SEED_MENUS);
      }
    })().finally(() => {
      initPromises.delete(filePath);
    });
    initPromises.set(filePath, pending);
  }
  await pending;
}

function hydrateJsonRecord(item: MenuRecord): MenuRecord {
  const design = normalizeQrDesign(item.qrDesign, {
    qrColor: item.qrColor,
    qrBgColor: item.qrBgColor,
  });
  return {
    slug: normalizeSlug(item.slug),
    restaurantName: item.restaurantName,
    driveFileId: item.driveFileId,
    driveUrl: item.driveUrl || buildDriveViewUrl(item.driveFileId),
    status: item.status === "archived" ? "archived" : "active",
    qrColor: design.dotColor.color,
    qrBgColor: design.bgColor.color,
    qrSize: item.qrSize,
    showLabel: Boolean(item.showLabel),
    subtitle: typeof item.subtitle === "string" ? item.subtitle : DEFAULT_SUBTITLE,
    qrDesign: design,
    headerIcon: normalizeHeaderIcon(item.headerIcon),
    headerLogo: normalizeHeaderLogo(item.headerLogo),
    hasCustomLogo: Boolean(design.customLogoDataUrl),
    hasHeaderLogo: Boolean(normalizeHeaderLogo(item.headerLogo)),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    archivedAt: item.archivedAt ?? null,
  };
}

async function readJsonMenus(): Promise<MenuRecord[]> {
  const filePath = getDataFilePath();
  await ensureStoreFile(filePath);
  const raw = await fs.readFile(filePath, "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return (parsed as MenuRecord[]).map(hydrateJsonRecord);
}

/* ============================================================================
 * Public Unified Repository Functions
 * ============================================================================ */

export async function listMenus(options?: {
  includeArchived?: boolean;
}): Promise<MenuRecord[]> {
  const includeArchived = Boolean(options?.includeArchived);

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const filter = includeArchived ? {} : { status: "active" as const };
    const docs = await db
      .collection<MongoMenuDoc>("menus")
      .find(filter)
      .sort({ updatedAt: -1 })
      .toArray();
    // Omit binary logo data in list responses for fast payloads on Atlas M0
    return docs.map((doc) =>
      toMenuRecord(doc, null, normalizeHeaderLogo(doc.headerLogoUrl))
    );
  }

  const menus = await readJsonMenus();
  return menus
    .filter((m) => includeArchived || m.status !== "archived")
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function getMenuBySlug(
  slug: string,
  options?: { includeArchived?: boolean }
): Promise<MenuRecord | null> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return null;
  const includeArchived = Boolean(options?.includeArchived);

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const filter = includeArchived
      ? { slug: normalized }
      : { slug: normalized, status: "active" as const };
    const doc = await db.collection<MongoMenuDoc>("menus").findOne(filter);
    if (!doc) return null;
    const logoDataUrl = await loadLogoDataUrl(db, doc.logoId);
    const resolvedHeaderLogo = doc.headerLogoUrl
      ? normalizeHeaderLogo(doc.headerLogoUrl)
      : await loadLogoDataUrl(db, doc.headerLogoId);
    return toMenuRecord(doc, logoDataUrl, resolvedHeaderLogo);
  }

  const menus = await readJsonMenus();
  const match = menus.find((m) => m.slug === normalized);
  if (!match) return null;
  if (!includeArchived && match.status === "archived") return null;
  return match;
}

/**
 * Lightweight lookup strictly for public /menu/[slug] customer viewer.
 * Never loads logo binaries or internal metadata.
 */
export async function getPublicMenuBySlug(
  slug: string
): Promise<PublicMenuSummary | null> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return null;

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const doc = await db.collection<MongoMenuDoc>("menus").findOne(
      { slug: normalized, status: "active" },
      {
        projection: {
          slug: 1,
          restaurantName: 1,
          driveFileId: 1,
          status: 1,
          headerIcon: 1,
          headerLogoId: 1,
          headerLogoUrl: 1,
          updatedAt: 1,
        },
      }
    );
    if (!doc) return null;
    const headerLogo = doc.headerLogoUrl
      ? normalizeHeaderLogo(doc.headerLogoUrl)
      : await loadLogoDataUrl(db, doc.headerLogoId);
    return {
      slug: doc.slug,
      restaurantName: doc.restaurantName,
      driveFileId: doc.driveFileId,
      status: doc.status,
      headerIcon: normalizeHeaderIcon(doc.headerIcon),
      headerLogo,
      updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt ?? ""),
    };
  }

  const menus = await readJsonMenus();
  const match = menus.find((m) => m.slug === normalized && m.status !== "archived");
  if (!match) return null;
  return {
    slug: match.slug,
    restaurantName: match.restaurantName,
    driveFileId: match.driveFileId,
    status: match.status,
    headerIcon: normalizeHeaderIcon(match.headerIcon),
    headerLogo: normalizeHeaderLogo(match.headerLogo),
    updatedAt: match.updatedAt,
  };
}

/**
 * Create-only insert. Throws DuplicateSlugError if the slug already exists
 * so a new restaurant can never silently overwrite a paying client's live QR.
 */
export async function createMenu(input: SaveMenuInput): Promise<MenuRecord> {
  const fields = sanitizeSaveFields(input);

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const logoId = await upsertDedupedLogo(db, fields.qrDesign.customLogoDataUrl);
    const headerLogoMeta = await resolveHeaderLogoStorage(db, fields.headerLogo);
    const now = new Date();
    const storedDesign: QrDesignConfig = {
      ...fields.qrDesign,
      customLogoDataUrl: null,
    };

    try {
      await db.collection<MongoMenuDoc>("menus").insertOne({
        slug: fields.slug,
        restaurantName: fields.restaurantName,
        driveFileId: fields.driveFileId,
        driveUrl: fields.driveUrl,
        status: "active",
        qrColor: fields.qrColor,
        qrBgColor: fields.qrBgColor,
        qrSize: fields.qrSize,
        showLabel: fields.showLabel,
        subtitle: fields.subtitle,
        qrDesign: storedDesign,
        logoId,
        hasCustomLogo: Boolean(logoId),
        headerIcon: fields.headerIcon,
        ...headerLogoMeta,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      });
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new DuplicateSlugError(fields.slug);
      }
      throw err;
    }

    return toMenuRecord(
      {
        slug: fields.slug,
        restaurantName: fields.restaurantName,
        driveFileId: fields.driveFileId,
        driveUrl: fields.driveUrl,
        status: "active",
        qrColor: fields.qrColor,
        qrBgColor: fields.qrBgColor,
        qrSize: fields.qrSize,
        showLabel: fields.showLabel,
        subtitle: fields.subtitle,
        qrDesign: storedDesign,
        logoId,
        hasCustomLogo: Boolean(logoId),
        headerIcon: fields.headerIcon,
        ...headerLogoMeta,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      },
      fields.qrDesign.customLogoDataUrl,
      fields.headerLogo
    );
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    if (menus.some((m) => m.slug === fields.slug)) {
      throw new DuplicateSlugError(fields.slug);
    }
    const now = new Date().toISOString();
    const created: MenuRecord = {
      ...fields,
      status: "active",
      hasCustomLogo: Boolean(fields.qrDesign.customLogoDataUrl),
      hasHeaderLogo: Boolean(fields.headerLogo),
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };
    menus.unshift(created);
    await writeFileAtomically(filePath, menus);
    return created;
  });
}

/**
 * Explicit update for an existing menu slug. Returns null if the slug does not exist.
 */
export async function updateMenu(
  slug: string,
  input: SaveMenuInput
): Promise<MenuRecord | null> {
  const normalizedSlug = normalizeSlug(slug);
  const slugError = validateSlug(normalizedSlug);
  if (slugError) throw new Error(slugError);
  const fields = sanitizeSaveFields({ ...input, slug: normalizedSlug });

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const logoId = await upsertDedupedLogo(db, fields.qrDesign.customLogoDataUrl);
    const headerLogoMeta = await resolveHeaderLogoStorage(db, fields.headerLogo);
    const now = new Date();
    const storedDesign: QrDesignConfig = {
      ...fields.qrDesign,
      customLogoDataUrl: null,
    };

    const result = await db.collection<MongoMenuDoc>("menus").findOneAndUpdate(
      { slug: normalizedSlug },
      {
        $set: {
          restaurantName: fields.restaurantName,
          driveFileId: fields.driveFileId,
          driveUrl: fields.driveUrl,
          qrColor: fields.qrColor,
          qrBgColor: fields.qrBgColor,
          qrSize: fields.qrSize,
          showLabel: fields.showLabel,
          subtitle: fields.subtitle,
          qrDesign: storedDesign,
          logoId,
          hasCustomLogo: Boolean(logoId),
          headerIcon: fields.headerIcon,
          ...headerLogoMeta,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!result) return null;
    return toMenuRecord(result, fields.qrDesign.customLogoDataUrl, fields.headerLogo);
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    const idx = menus.findIndex((m) => m.slug === normalizedSlug);
    if (idx < 0) return null;

    const updated: MenuRecord = {
      ...fields,
      status: menus[idx].status,
      hasCustomLogo: Boolean(fields.qrDesign.customLogoDataUrl),
      hasHeaderLogo: Boolean(fields.headerLogo),
      createdAt: menus[idx].createdAt,
      updatedAt: new Date().toISOString(),
      archivedAt: menus[idx].archivedAt ?? null,
    };
    menus[idx] = updated;
    await writeFileAtomically(filePath, menus);
    return updated;
  });
}

/**
 * Upsert helper kept for convenience / legacy callers.
 */
export async function saveMenu(
  input: SaveMenuInput
): Promise<{ menu: MenuRecord; created: boolean }> {
  const normalizedSlug = normalizeSlug(input.slug);
  const slugError = validateSlug(normalizedSlug);
  if (slugError) throw new Error(slugError);

  if (getStorageMode() === "mongodb") {
    const existing = await getMenuBySlug(normalizedSlug, { includeArchived: true });
    if (existing) {
      const updated = await updateMenu(normalizedSlug, input);
      if (updated) return { menu: updated, created: false };
    }
    const created = await createMenu(input);
    return { menu: created, created: true };
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const fields = sanitizeSaveFields(input);
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    const idx = menus.findIndex((m) => m.slug === fields.slug);
    const now = new Date().toISOString();

    if (idx >= 0) {
      const updated: MenuRecord = {
        ...fields,
        status: menus[idx].status,
        hasCustomLogo: Boolean(fields.qrDesign.customLogoDataUrl),
        hasHeaderLogo: Boolean(fields.headerLogo),
        createdAt: menus[idx].createdAt,
        updatedAt: now,
        archivedAt: menus[idx].archivedAt ?? null,
      };
      menus[idx] = updated;
      await writeFileAtomically(filePath, menus);
      return { menu: updated, created: false };
    }

    const created: MenuRecord = {
      ...fields,
      status: "active",
      hasCustomLogo: Boolean(fields.qrDesign.customLogoDataUrl),
      hasHeaderLogo: Boolean(fields.headerLogo),
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };
    menus.unshift(created);
    await writeFileAtomically(filePath, menus);
    return { menu: created, created: true };
  });
}

export async function archiveMenuBySlug(slug: string): Promise<boolean> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return false;

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const now = new Date();
    const res = await db.collection<MongoMenuDoc>("menus").updateOne(
      { slug: normalized, status: "active" },
      { $set: { status: "archived", archivedAt: now, updatedAt: now } }
    );
    return res.matchedCount > 0;
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    const idx = menus.findIndex((m) => m.slug === normalized && m.status !== "archived");
    if (idx < 0) return false;
    const now = new Date().toISOString();
    menus[idx] = { ...menus[idx], status: "archived", archivedAt: now, updatedAt: now };
    await writeFileAtomically(filePath, menus);
    return true;
  });
}

export async function restoreMenuBySlug(slug: string): Promise<boolean> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return false;

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const res = await db.collection<MongoMenuDoc>("menus").updateOne(
      { slug: normalized, status: "archived" },
      { $set: { status: "active", archivedAt: null, updatedAt: new Date() } }
    );
    return res.matchedCount > 0;
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    const idx = menus.findIndex((m) => m.slug === normalized && m.status === "archived");
    if (idx < 0) return false;
    menus[idx] = {
      ...menus[idx],
      status: "active",
      archivedAt: null,
      updatedAt: new Date().toISOString(),
    };
    await writeFileAtomically(filePath, menus);
    return true;
  });
}

export async function deleteMenuBySlug(slug: string): Promise<boolean> {
  const normalized = normalizeSlug(slug);
  if (validateSlug(normalized) !== null) return false;

  if (getStorageMode() === "mongodb") {
    const db = await getMongoDb();
    const res = await db.collection<MongoMenuDoc>("menus").deleteOne({ slug: normalized });
    return res.deletedCount > 0;
  }

  assertWritableLocalStore();
  return runSerialized(async () => {
    const filePath = getDataFilePath();
    const menus = await readJsonMenus();
    const filtered = menus.filter((m) => m.slug !== normalized);
    if (filtered.length === menus.length) return false;
    await writeFileAtomically(filePath, filtered);
    return true;
  });
}
