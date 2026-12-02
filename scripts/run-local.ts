import { crawl } from "../lib/crawler/run";
crawl("local", { budgetMs: 600_000 }).then((r) => { console.log(JSON.stringify(r)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
