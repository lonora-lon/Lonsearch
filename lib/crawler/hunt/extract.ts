// Texto de cada formato (extração convencional, sem IA): PDF, Word, Excel, PowerPoint, HTML, JSON.
import { unzipSync, strFromU8 } from "fflate";
import { pdfLines, parseProgram } from "../program";
import { htmlToLines } from "../text";

const xmlText = (x: string) => x.replace(/<\/(w:p|a:p|row|si)>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ");

export async function textOf(kind: string, buf: Uint8Array): Promise<{ text: string; days: string[] }> {
  try {
    let lines: string[] = [];
    if (kind === "pdf") lines = await pdfLines(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
    else if (kind === "docx" || kind === "xlsx" || kind === "pptx") {
      const z = unzipSync(buf, { filter: (f) => /^(word\/document|xl\/sharedStrings|xl\/worksheets\/sheet\d+|ppt\/slides\/slide\d+)\.xml$/.test(f.name) && f.originalSize < 30_000_000 });
      lines = Object.values(z).map((u) => xmlText(strFromU8(u))).join("\n").split("\n").map((l) => l.trim()).filter(Boolean);
    } else if (kind === "html") lines = htmlToLines(new TextDecoder().decode(buf));
    else if (kind === "json" || kind === "csv") lines = new TextDecoder().decode(buf).replace(/[{}[\]",]+/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
    const p = parseProgram(lines.slice(0, 4000));
    return { text: lines.join("\n").slice(0, 400_000), days: p.days };
  } catch { return { text: "", days: [] }; }
}
