declare const ASSET_VERSION: string;
/** One version for all files of public/, made from their content at build time (vite.config.ts). So files of two builds never mix. */
const VERSION = typeof ASSET_VERSION === "string" ? `?v=${ASSET_VERSION}` : "";
/** The address of a file in public/. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}${VERSION}`;
