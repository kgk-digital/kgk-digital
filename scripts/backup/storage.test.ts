import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { download, listAll, safeName, upload } from "./storage.mjs";

// A bucket in memory: folders have no id, like the Storage API answers.
function fakeStorage(files: Record<string, string>) {
  const uploaded: Record<string, { body: string; contentType: string }> = {};
  const storage = {
    from: () => ({
      list: async (prefix: string, { offset }: { offset: number }) => {
        if (offset > 0) return { data: [], error: null };
        const inside = Object.keys(files).filter((name) => (prefix ? name.startsWith(`${prefix}/`) : true));
        const level = [...new Set(inside.map((name) => name.slice(prefix ? prefix.length + 1 : 0).split("/")[0]))];
        const data = level.map((entry) => {
          const full = prefix ? `${prefix}/${entry}` : entry;
          return full in files
            ? { name: entry, id: full, metadata: { mimetype: "application/pdf" } }
            : { name: entry, id: null, metadata: null };
        });
        return { data, error: null };
      },
      download: async (name: string) => ({ data: new Blob([files[name]]), error: null }),
      upload: async (name: string, body: Buffer, { contentType }: { contentType: string }) => {
        uploaded[name] = { body: body.toString(), contentType };
        return { error: null };
      },
    }),
  };
  return { storage, uploaded };
}

let dir = "";
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe("backup of the receipts", () => {
  it("finds the files in every folder", async () => {
    const { storage } = fakeStorage({ "m1/a.pdf": "A", "m1/b.pdf": "B", "m2/c.pdf": "C" });
    const names = (await listAll(storage, "receipts")).map((object: { name: string }) => object.name);
    expect(names.sort()).toEqual(["m1/a.pdf", "m1/b.pdf", "m2/c.pdf"]);
  });

  it("downloads every file and uploads it back with its type", async () => {
    dir = await mkdtemp(join(tmpdir(), "kgk-files-"));
    const source = fakeStorage({ "m1/a.pdf": "A", "m2/c.pdf": "C" });
    await download(source.storage, dir);
    expect(await readFile(join(dir, "receipts", "m2", "c.pdf"), "utf8")).toBe("C");

    const target = fakeStorage({});
    await upload(target.storage, dir);
    expect(target.uploaded).toEqual({
      "m1/a.pdf": { body: "A", contentType: "application/pdf" },
      "m2/c.pdf": { body: "C", contentType: "application/pdf" },
    });
  });

  it("refuses a name that would leave the folder", () => {
    expect(() => safeName("../etc/passwd")).toThrow();
    expect(() => safeName("/abs")).toThrow();
    expect(() => safeName("m1//a.pdf")).toThrow();
    expect(safeName("m1/a.pdf")).toBe("m1/a.pdf");
  });
});
