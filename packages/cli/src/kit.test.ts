// Runs `applyKit` on a copy of this checkout's registry, so the tests follow
// whatever bases, styles and items the template has.
//
//   node --test

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { promisify } from "node:util";

import {
  applyKit,
  findKit,
  getWarnings,
  type Kit,
  type KitOptions,
} from "./kit.ts";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const REGISTRY = "apps/web/src/registry";
// The site's sources and scripts, which `applyKit` reads, edits, scans for
// imports and removes items' tests from, and the agent skills it removes with
// a base.
const FILES = [
  "apps/web/src",
  "apps/web/scripts",
  "apps/web/package.json",
  "AGENTS.md",
  ".agents",
  ".claude",
];

let root: string;
let kit: Kit;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "registry-kit-"));
  for (const file of FILES) {
    await fs.cp(path.join(ROOT, file), path.join(root, file), {
      recursive: true,
      // Without node_modules, skill links dangle like in a fresh clone.
      verbatimSymlinks: true,
      // Generated files aren't part of the checkout.
      filter: (source) => !source.includes("__generated__"),
    });
  }
  kit = await findKit(root);
});

afterEach(() => fs.rm(root, { recursive: true, force: true }));

function getOptions(options: Partial<KitOptions> = {}): KitOptions {
  return {
    name: kit.name,
    homepage: kit.homepage,
    github: kit.github,
    bases: kit.bases.map((base) => base.name),
    styles: kit.styles.map((style) => style.name),
    examples: true,
    ...options,
  };
}

function read(file: string) {
  return fs.readFile(path.join(root, file), "utf8");
}

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await read(file)) as T;
}

async function linkExists(file: string) {
  return fs.lstat(path.join(root, file)).then(
    () => true,
    () => false,
  );
}

async function importsPackage(name: string) {
  const dir = "apps/web/src";
  const files = await fs.readdir(path.join(root, dir), { recursive: true });
  for (const file of files) {
    if (!/\.tsx?$/.test(file)) continue;
    const source = await read(path.join(dir, file));
    if (source.includes(`"${name}"`) || source.includes(`"${name}/`))
      return true;
  }
  return false;
}

function exists(file: string) {
  return fs.access(path.join(root, file)).then(
    () => true,
    () => false,
  );
}

test("keeping everything changes nothing", async () => {
  const result = await applyKit(kit, getOptions());
  assert.deepEqual(result.changed, []);
  assert.deepEqual(result.removed, []);
});

test("removes the bases and styles that aren't kept", async () => {
  // The last base, so the default base moves when it isn't the only one.
  const keep = kit.bases.at(-1)!;
  const remove = kit.bases.slice(0, -1);
  const style = kit.styles.find((style) => style.name !== kit.defaultStyle)!;
  await applyKit(
    kit,
    getOptions({ bases: [keep.name], styles: [kit.defaultStyle] }),
  );

  // Read as text: importing config.ts again would return the cached module.
  const config = await read(`${REGISTRY}/config.ts`);
  for (const { name } of [...remove, style])
    assert.doesNotMatch(config, new RegExp(`name: "${name}"`));
  for (const name of [keep.name, kit.defaultStyle])
    assert.match(config, new RegExp(`name: "${name}"`));
  assert.match(config, new RegExp(`DEFAULT_BASE = "${keep.name}"`));

  for (const base of remove)
    assert.equal(await exists(`${REGISTRY}/bases/${base.name}`), false);
  assert.equal(
    await exists(`${REGISTRY}/styles/style-${style.name}.css`),
    false,
  );

  const lock = await readJson<{ files: string[] }>(`${REGISTRY}/shadcn.json`);
  assert.ok(lock.files.every((file) => !file.includes(style.name)));
  assert.ok(
    lock.files.every((file) =>
      remove.every((base) => !file.startsWith(`bases/${base.name}/`)),
    ),
  );

  const pkg = await readJson<{ dependencies: Record<string, string> }>(
    "apps/web/package.json",
  );
  // A package the site still imports outside the removed base stays.
  for (const name of remove.flatMap((base) => base.packages ?? [])) {
    assert.equal(name in pkg.dependencies, await importsPackage(name));
  }
});

test("keeps a removed base's package when the site imports it", async () => {
  const keep = kit.bases.at(-1)!;
  const remove = kit.bases.filter(
    (base) => base.name !== keep.name && base.packages,
  );
  const packages = remove.flatMap((base) => base.packages ?? []);
  await fs.writeFile(
    path.join(root, "apps/web/src/lib/uses-removed-bases.ts"),
    packages.map((name) => `export * from "${name}/anything";\n`).join(""),
  );

  await applyKit(kit, getOptions({ bases: [keep.name] }));

  const pkg = await readJson<{ dependencies: Record<string, string> }>(
    "apps/web/package.json",
  );
  for (const name of packages) assert.ok(name in pkg.dependencies);
});

test("removes a removed base's skills and their AGENTS.md lines", async () => {
  const withSkills = kit.bases.filter((base) => base.skills?.length);
  assert.ok(withSkills.length > 0);
  for (const base of withSkills) {
    for (const skill of base.skills!)
      assert.ok(await linkExists(`.agents/skills/${skill}`), skill);
  }
  const keep = kit.bases.find((base) => !base.skills?.length)!;

  await applyKit(kit, getOptions({ bases: [keep.name] }));

  const agents = await read("AGENTS.md");
  for (const skill of withSkills.flatMap((base) => base.skills!)) {
    assert.equal(await linkExists(`.agents/skills/${skill}`), false);
    assert.doesNotMatch(agents, new RegExp(`^- \`${skill}\`:`, "m"));
  }
  assert.equal(await linkExists(".claude/skills"), false);
  assert.doesNotMatch(agents, /^## Skills$/m);
  assert.match(agents, /^## Comments$/m);
});

test("keeps the skills of the bases it keeps", async () => {
  const keep = kit.bases.filter((base) => base.skills?.length);
  await applyKit(kit, getOptions({ bases: keep.map((base) => base.name) }));

  const agents = await read("AGENTS.md");
  for (const skill of keep.flatMap((base) => base.skills!)) {
    assert.ok(await linkExists(`.agents/skills/${skill}`), skill);
    assert.match(agents, new RegExp(`^- \`${skill}\`:`, "m"));
  }
  assert.ok(await linkExists(".claude/skills"));
});

test("renames the registry, its dependencies and the site", async () => {
  await applyKit(
    kit,
    getOptions({
      name: "orbit",
      homepage: "https://orbit.dev",
      github: "https://github.com/orbit/ui",
    }),
  );

  for (const base of kit.bases) {
    const file = `${REGISTRY}/bases/${base.name}/registry.json`;
    const registry = await readJson<{ name: string; homepage: string }>(file);
    assert.equal(registry.name, "orbit");
    assert.equal(registry.homepage, "https://orbit.dev");
    assert.doesNotMatch(await read(file), new RegExp(`"@${kit.name}/`));
  }

  const site = await read("apps/web/src/lib/site.ts");
  assert.match(site, /SITE_NAME = "orbit"/);
  assert.match(site, /GITHUB_URL = "https:\/\/github.com\/orbit\/ui"/);
});

test("without examples, removes every item and style rule", async () => {
  await applyKit(kit, getOptions({ examples: false }));

  for (const base of kit.bases) {
    const basePath = `${REGISTRY}/bases/${base.name}`;
    const registry = await readJson<{ items: unknown[] }>(
      `${basePath}/registry.json`,
    );
    assert.deepEqual(registry.items, []);
    assert.deepEqual(await fs.readdir(path.join(root, basePath)), [
      "registry.json",
    ]);
  }

  for (const style of kit.styles) {
    const css = await read(`${REGISTRY}/styles/style-${style.name}.css`).catch(
      () => null,
    );
    if (css !== null) assert.doesNotMatch(css, /\.cn-/);
  }

  const lock = await readJson<{ files: string[] }>(`${REGISTRY}/shadcn.json`);
  assert.ok(lock.files.every((file) => !file.startsWith("bases/")));

  const scripts = await fs.readdir(path.join(root, "apps/web/scripts"));
  for (const item of kit.items)
    assert.ok(!scripts.includes(`${item}.test.ts`), `${item}.test.ts`);
});

test("invalid options change nothing", async () => {
  const before = await read(`${REGISTRY}/config.ts`);
  for (const options of [
    { name: "Not Valid" },
    { homepage: "acme.com" },
    { homepage: "https://acme.github.io/ui" },
    { homepage: "https://acme.com#" },
    { name: "orbit" },
    { github: "https://gitlab.com/acme/ui" },
    { bases: [] },
    { bases: ["unknown"] },
    {
      styles: kit.styles
        .map((style) => style.name)
        .filter((style) => style !== kit.defaultStyle),
    },
  ]) {
    await assert.rejects(applyKit(kit, getOptions(options)));
  }
  assert.equal(await read(`${REGISTRY}/config.ts`), before);
});

test("warns about the bases it deletes and a missing shadcn default", (t) => {
  assert.deepEqual(getWarnings(kit, getOptions()), []);

  const keep = kit.bases.find((base) => base.name !== "base");
  if (!keep || !kit.bases.some((base) => base.name === "base")) {
    t.skip("needs the base base and one other");
    return;
  }
  const warnings = getWarnings(kit, getOptions({ bases: [keep.name] })).join(
    "\n",
  );
  for (const base of kit.bases.filter((base) => base !== keep))
    assert.match(warnings, new RegExp(`bases/${base.name}\\b`));
  assert.match(warnings, /shadcn init --defaults/);
  assert.match(warnings, /base-nova/);
  assert.match(warnings, /404/);

  assert.doesNotMatch(
    getWarnings(kit, getOptions({ bases: ["base"] })).join("\n"),
    /shadcn init --defaults/,
  );
});

test("--help lists the bases and styles", async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [
    path.join(import.meta.dirname, "cli.ts"),
    "--help",
    "--cwd",
    root,
  ]);
  for (const { name } of [...kit.bases, ...kit.styles])
    assert.match(stdout, new RegExp(`\\b${name}\\b`));
});

// Checks one way only, since `registry:init` trims config.ts but not the docs.
test("the setup docs list every base and style", async () => {
  const docs = await fs.readFile(path.join(ROOT, "docs/setup.md"), "utf8");
  for (const { name } of [...kit.bases, ...kit.styles])
    assert.ok(docs.includes(`\`${name}\``), name);
});
