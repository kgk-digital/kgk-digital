// Uploaded files we must keep, for the backup (card #94, review of #130):
// the receipts of expense claims, kept 10 years (§ 147 AO). The database dump
// has their rows in storage.objects, not the files themselves.
//
// Usage, with SUPABASE_URL and SUPABASE_SECRET_KEY of the project:
//   node scripts/backup/storage.mjs download <dir>   every file to <dir>/<bucket>/<path>
//   node scripts/backup/storage.mjs upload <dir>     the files of <dir> back into the buckets
// Prints only counts, never file names (a name starts with a member id).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

// Same list in restore.sh.
export const BUCKETS = ["receipts"];
const PAGE = 1000;

// A name from the bucket becomes a path on disk: nothing that leaves <dir>.
export function safeName(name) {
  const parts = name.split("/");
  if (!name || name.startsWith("/") || parts.some((part) => part === "" || part === "." || part === "..")) {
    throw new Error("unexpected object name in the bucket");
  }
  return parts.join("/");
}

// Every object of a bucket, folders included, with its content type.
export async function listAll(storage, bucket, prefix = "") {
  const found = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await storage.from(bucket).list(prefix, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`list ${bucket}: ${error.message}`);
    for (const item of data) {
      const name = prefix ? `${prefix}/${item.name}` : item.name;
      // Folders have no id.
      if (item.id === null) found.push(...(await listAll(storage, bucket, name)));
      else found.push({ name: safeName(name), contentType: item.metadata?.mimetype ?? "application/octet-stream" });
    }
    if (data.length < PAGE) return found;
  }
}

export async function download(storage, dir) {
  let total = 0;
  for (const bucket of BUCKETS) {
    const objects = await listAll(storage, bucket);
    for (const { name } of objects) {
      const { data, error } = await storage.from(bucket).download(name);
      if (error) throw new Error(`download from ${bucket}: ${error.message}`);
      const file = join(dir, bucket, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await data.arrayBuffer()));
    }
    await writeFile(join(dir, `${bucket}.json`), JSON.stringify(objects));
    console.log(`${bucket}: ${objects.length} files`);
    total += objects.length;
  }
  console.log(`Files in the backup: ${total}`);
}

export async function upload(storage, dir) {
  let total = 0;
  for (const bucket of BUCKETS) {
    const objects = JSON.parse(await readFile(join(dir, `${bucket}.json`), "utf8"));
    for (const { name, contentType } of objects) {
      const body = await readFile(join(dir, bucket, safeName(name)));
      // upsert: the restored database already lists the object.
      const { error } = await storage.from(bucket).upload(name, body, { contentType, upsert: true });
      if (error) throw new Error(`upload to ${bucket}: ${error.message}`);
    }
    console.log(`${bucket}: ${objects.length} files restored`);
    total += objects.length;
  }
  console.log(`Files restored: ${total}`);
}

async function main() {
  const [command, dir] = process.argv.slice(2);
  if (!["download", "upload"].includes(command) || !dir) {
    throw new Error("Usage: storage.mjs download|upload <dir>");
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are needed");
  const { storage } = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  await (command === "download" ? download(storage, dir) : upload(storage, dir));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(`ERROR: ${error.message}`);
    process.exit(1);
  });
}
