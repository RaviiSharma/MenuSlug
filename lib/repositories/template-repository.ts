import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import {
  DatabaseUnavailableError,
  getMongoDb,
  isMongoConfigured,
  isVercelRuntime,
} from "../db/mongodb";
import { normalizeQrDesign, type QrDesignConfig, type QrTemplate } from "../qr-design";
import { TEMPLATE_NAME_MAX_LENGTH } from "../validation";
import { loadLogoDataUrl, upsertDedupedLogo } from "./menu-repository";

interface MongoTemplateDoc {
  _id?: ObjectId;
  id: string;
  name: string;
  description: string;
  design: QrDesignConfig;
  logoId: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const localFallbackTemplates = new Map<string, QrTemplate>();

function getMode(): "mongodb" | "local-memory" {
  if (isMongoConfigured()) return "mongodb";
  if (isVercelRuntime()) {
    throw new DatabaseUnavailableError(
      "MONGODB_URI is required in Vercel production."
    );
  }
  return "local-memory";
}

export async function listCustomTemplates(): Promise<QrTemplate[]> {
  if (getMode() === "mongodb") {
    const db = await getMongoDb();
    const docs = await db
      .collection<MongoTemplateDoc>("templates")
      .find({})
      .sort({ updatedAt: -1 })
      .limit(50)
      .toArray();

    return Promise.all(
      docs.map(async (doc) => {
        const logoDataUrl = await loadLogoDataUrl(db, doc.logoId);
        return {
          id: doc.id,
          name: doc.name,
          description: doc.description,
          design: normalizeQrDesign({
            ...doc.design,
            customLogoDataUrl: logoDataUrl,
          }),
        };
      })
    );
  }

  return Array.from(localFallbackTemplates.values()).reverse();
}

export async function createCustomTemplate(input: {
  name: string;
  description: string;
  design: unknown;
}): Promise<QrTemplate> {
  const cleanName = input.name.trim().slice(0, TEMPLATE_NAME_MAX_LENGTH);
  if (!cleanName) {
    throw new Error("Template name is required.");
  }
  const cleanDesc = input.description.trim().slice(0, 80);
  const normalizedDesign = normalizeQrDesign(input.design);
  const id = `tpl-${randomUUID()}`;

  if (getMode() === "mongodb") {
    const db = await getMongoDb();
    const logoId = await upsertDedupedLogo(db, normalizedDesign.customLogoDataUrl);
    const now = new Date();
    await db.collection<MongoTemplateDoc>("templates").insertOne({
      id,
      name: cleanName,
      description: cleanDesc,
      design: { ...normalizedDesign, customLogoDataUrl: null },
      logoId,
      createdAt: now,
      updatedAt: now,
    });
    return {
      id,
      name: cleanName,
      description: cleanDesc,
      design: normalizedDesign,
    };
  }

  const tpl: QrTemplate = {
    id,
    name: cleanName,
    description: cleanDesc,
    design: normalizedDesign,
  };
  localFallbackTemplates.set(id, tpl);
  return tpl;
}

export async function deleteCustomTemplateById(id: string): Promise<boolean> {
  const cleanId = id.trim();
  if (!cleanId || !/^[a-zA-Z0-9_-]{3,80}$/.test(cleanId)) return false;

  if (getMode() === "mongodb") {
    const db = await getMongoDb();
    const res = await db.collection<MongoTemplateDoc>("templates").deleteOne({ id: cleanId });
    return res.deletedCount > 0;
  }

  return localFallbackTemplates.delete(cleanId);
}
