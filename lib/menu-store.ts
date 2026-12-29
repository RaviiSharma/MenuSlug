/**
 * Backwards-compatible facade for menu storage.
 * Delegates to MongoDB Atlas when MONGODB_URI is configured, or atomic local JSON in dev/tests.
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
