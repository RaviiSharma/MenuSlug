/**
 * Backwards-compatible facade for menu storage.
 * Uses Zero-DB bundled JSON (data/menus.json) by default (including on Vercel),
 * or MongoDB Atlas when MONGODB_URI is explicitly configured.
 */
export {
  archiveMenuBySlug,
  createMenu,
  deleteMenuBySlug,
  getMenuBySlug,
  getPublicMenuBySlug,
  listMenus,
  restoreMenuBySlug,
  saveMenu,
  updateMenu,
  type MenuRecord,
  type MenuStatus,
  type PublicMenuSummary,
  type SaveMenuInput,
} from "./repositories/menu-repository";
