import { describe, expect, it } from "vitest";

import {
  acceptsFile,
  acceptsType,
  checkFiles,
  describeAccept,
  describeRules,
  formatFileSize,
} from "./files.ts";

function file(name: string, size: number, type = ""): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("acceptsFile", () => {
  it("takes MIME types, wildcards and extensions", () => {
    const photo = { name: "plot.png", type: "image/png" };
    expect(acceptsFile(photo, "image/png")).toBe(true);
    expect(acceptsFile(photo, "image/*")).toBe(true);
    expect(acceptsFile(photo, ".png")).toBe(true);
    expect(acceptsFile(photo, [".pdf", "text/csv"])).toBe(false);
    expect(acceptsFile(photo, undefined)).toBe(true);
  });

  it("reads a blank type from the extension", () => {
    expect(acceptsFile({ name: "Plan.PDF", type: "" }, "application/pdf")).toBe(
      true,
    );
  });
});

describe("acceptsType", () => {
  it("cannot judge a drag the browser gives no type for", () => {
    expect(acceptsType("", "image/*")).toBeNull();
    expect(acceptsType("image/png", "image/*")).toBe(true);
    expect(acceptsType("text/csv", "image/*")).toBe(false);
  });
});

describe("describeAccept and describeRules", () => {
  it("names the kinds with the right article", () => {
    expect(describeAccept(".pdf,image/png,image/jpeg")).toBe(
      "a PDF, PNG or JPG",
    );
    expect(describeAccept("image/*")).toBe("an image");
    expect(describeAccept(".svg")).toBe("an SVG");
    expect(describeAccept(undefined)).toBe("");
  });

  it("writes the rules as a hint", () => {
    expect(
      describeRules(
        { accept: "image/png,image/jpeg", maxSize: 5_000_000 },
        "en-US",
      ),
    ).toBe("PNG or JPG, up to 5 MB");
    expect(describeRules({ accept: "image/*", maxFiles: 4 }, "en-US")).toBe(
      "Images, 4 files at most",
    );
    expect(describeRules({}, "en-US")).toBe("");
  });
});

describe("formatFileSize", () => {
  it("counts in thousands, as Finder does", () => {
    expect(formatFileSize(512, "en-US")).toBe("512 bytes");
    expect(formatFileSize(820_000, "en-US")).toBe("820 kB");
    expect(formatFileSize(4_230_000, "en-US")).toBe("4.2 MB");
  });

  it("keeps each locale and unit apart when it reuses a format", () => {
    expect(formatFileSize(4_230_000, "de-DE")).toBe("4,2 MB");
    expect(formatFileSize(4_230_000, "en-US")).toBe("4.2 MB");
    expect(formatFileSize(1, "en-US")).toBe("1 byte");
    expect(formatFileSize(820_000, "en-US")).toBe("820 kB");
  });
});

describe("checkFiles", () => {
  const rules = { accept: "image/png,image/jpeg", maxSize: 1000, maxFiles: 2 };

  it("says why each file was turned away", () => {
    const { accepted, rejected } = checkFiles(
      [
        file("bed.png", 10, "image/png"),
        file("notes.txt", 10, "text/plain"),
        file("blank.png", 0, "image/png"),
        file("huge.jpg", 5000, "image/jpeg"),
      ],
      rules,
    );
    expect(accepted.map((f) => f.name)).toEqual(["bed.png"]);
    expect(rejected.map((r) => [r.code, r.message])).toEqual([
      ["file-invalid-type", "notes.txt must be a PNG or JPG."],
      ["file-empty", "blank.png is empty."],
      ["file-too-large", "huge.jpg must be smaller than 1 kB."],
    ]);
  });

  it("counts files already held against the limit", () => {
    const { accepted, rejected } = checkFiles(
      [file("a.png", 10, "image/png"), file("b.png", 10, "image/png")],
      rules,
      1,
    );
    expect(accepted).toHaveLength(1);
    expect(rejected[0]?.message).toBe("You can only add up to 2 files.");
  });

  it("runs a check of the app's own, and takes its own words", () => {
    const { rejected } = checkFiles([file("a.png", 10, "image/png")], {
      validate: (f) => (f.name.startsWith("a") ? "Rename it first" : null),
    });
    expect(rejected[0]).toMatchObject({
      code: "file-invalid",
      message: "Rename it first",
    });
    const custom = checkFiles([file("a.gif", 10, "image/gif")], {
      ...rules,
      messages: { "file-invalid-type": (f) => `${f.name}: photos only` },
    });
    expect(custom.rejected[0]?.message).toBe("a.gif: photos only");
  });
});
