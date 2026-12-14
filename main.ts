import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const source = join(botDir, "POSTS.json");
const raw = readFileSync(source, "utf8");

function validate(data: unknown): string[] {
  if (typeof data !== "object" || data === null) {
    throw new Error("POSTS.json must hold an object");
  }
  const posts = (data as { posts?: unknown }).posts;
  if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
    throw new Error("POSTS.json must list 1 to 4 posts");
  }
  const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]+)\/status\/(\d+)$/;
  const seen = new Set<string>();
  const handles = new Set<string>();
  const ids = new Set<string>();
  for (const post of posts) {
    const match = typeof post === "string" ? pattern.exec(post) : null;
    if (!match) {
      throw new Error(`not an X post address: ${String(post)}`);
    }
    if (seen.has(post)) throw new Error(`duplicate post: ${post}`);
    seen.add(post);
    handles.add(match[1].toLowerCase());
    if (ids.has(match[2])) throw new Error(`duplicate status id: ${match[2]}`);
    ids.add(match[2]);
  }
  if (handles.size !== 1) {
    throw new Error("all posts must come from one X account");
  }
  return posts as string[];
}

function summarizePosts(posts: string[]): string {
  const ids = posts.map((post) => post.split("/").pop() ?? "");
  const numeric = ids.map((id) => BigInt(id));
  const sorted = [...numeric].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const chronological = numeric.every((id, index) => id === sorted[index]);
  const span = sorted.length > 1 ? sorted[sorted.length - 1] - sorted[0] : 0n;
  const lines = [
    `entry posts: ${posts.length}`,
    `first status id: ${sorted[0].toString()}`,
    `last status id: ${sorted[sorted.length - 1].toString()}`,
    `id span: ${span.toString()}`,
    `listed chronologically: ${chronological ? "yes" : "no"}`,
  ];
  for (const [index, post] of posts.entries()) {
    lines.push(`post ${index + 1}: ${post}`);
  }
  return lines.join("\n");
}

const posts = validate(JSON.parse(raw));
const account = posts[0].split("/")[3];
mkdirSync(outputDir, { recursive: true });
copyFileSync(source, join(outputDir, "POSTS.json"));
console.log(`POSTS.json copied to output (${posts.length} posts by @${account})`);
console.log(summarizePosts(posts));
