import { crawl } from "../lib/crawler/run";
const area = (process.argv[2] || "vascular") as any;
crawl("local", { budgetMs: 600_000, area }).then((r) => { console.log(JSON.stringify(r)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
