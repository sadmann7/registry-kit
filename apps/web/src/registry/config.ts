// Shared by the site and the scripts in `scripts/`, which run on Node's
// built-in TypeScript support, so keep this file free of imports.

// `packages` are the libraries the base's components import, and `skills` the
// agent skills in `.agents/skills` for working on it. `pnpm registry:init`
// removes both along with the base, unless the site imports a package
// elsewhere.
export const BASES = [
  { name: "base", title: "Base UI", packages: ["@base-ui/react"] },
  { name: "radix", title: "Radix UI", packages: ["radix-ui"] },
  { name: "aria", title: "React Aria", packages: ["react-aria-components"] },
  {
    name: "ui-sdk",
    title: "UI SDK",
    packages: ["@ui-sdk/react", "@ui-sdk/core"],
    skills: ["ui-sdk"],
  },
] as const;

// shadcn/ui's styles from before bases, which are Radix.
export const LEGACY_STYLES = ["new-york-v4", "new-york", "default"] as const;

// Same names as shadcn/ui's styles, so `{style}` in a project's registry URL
// (for example `radix-nova`) resolves to a build of this registry.
export const STYLES = [
  { name: "vega", title: "Vega" },
  { name: "nova", title: "Nova" },
  { name: "maia", title: "Maia" },
  { name: "lyra", title: "Lyra" },
  { name: "mira", title: "Mira" },
  { name: "luma", title: "Luma" },
  { name: "sera", title: "Sera" },
  { name: "rhea", title: "Rhea" },
] as const;

// Markers a style doesn't define fall back to this style.
export const DEFAULT_STYLE = "nova";

export const DEFAULT_BASE = "base";

// Previews render in either direction. The CLI flips classes for RTL projects
// on install; the preview shows what the logical classes do.
export const DIRECTIONS = ["ltr", "rtl"] as const;

// The shadcn/ui commit the primitives in `bases/*/ui` and the styles in
// `styles/shadcn` are synced from. Bump it and run `pnpm registry:sync`.
export const SHADCN_REF = "6d83e152aab22f1dd7b39e7be82f2243a94943c2";

// The build a project on `style` (like `radix-lyra` in components.json)
// installs from, or null when there's none. An unbuilt style, including ones
// shadcn/ui adds later, falls back to its base's default style. An unbuilt
// base has none, since another base's components import a different library.
export function resolveStyle(style: string) {
  const bases: readonly string[] = BASES.map((base) => base.name);
  const styles: readonly string[] = STYLES.map((style) => style.name);
  const legacy: readonly string[] = LEGACY_STYLES;

  if (legacy.includes(style)) {
    return bases.includes("radix") ? `radix-${DEFAULT_STYLE}` : null;
  }
  const base = getStyleBase(style);
  if (!base) return null;
  const name = style.slice(base.length + 1);
  return styles.includes(name) ? style : `${base}-${DEFAULT_STYLE}`;
}

// The built base a style like `ui-sdk-lyra` belongs to. Base names can contain
// a hyphen, so the style's name is whatever follows the base's.
export function getStyleBase(style: string) {
  return BASES.find(
    (base) =>
      style.startsWith(`${base.name}-`) && style.length > base.name.length + 1,
  )?.name;
}

export type BaseName = (typeof BASES)[number]["name"];
export type StyleName = (typeof STYLES)[number]["name"];
export type Direction = (typeof DIRECTIONS)[number];
