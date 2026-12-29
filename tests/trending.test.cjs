const ts = require("typescript");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");

function load(name, fetch) {
  const source = fs.readFileSync(
    __dirname + "/../src/lib/" + name + ".ts",
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    fetch,
    URL,
    AbortSignal,
    require: (id) =>
      id === "@/lib/types" ? load("types", fetch) : require(id),
  });
  return exports;
}

test("reads a synthetic weekly listing without network access", async () => {
  const fixture =
    '<article class="Box-row"><h2><a href="/team/proj">proj</a></h2><p>A &amp; B</p><span itemprop="programmingLanguage">Go</span><a href="/team/proj/stargazers">1,246</a><a class="topic-tag">code</a><span> 36 stars this week</span></article>';
  const api = load("collect", async () => new Response(fixture));
  const rows = await api.collectTrending(null, "2026-12-21");
  assert.equal(rows.length, 1);
  const x = rows[0];
  assert.deepEqual(
    [x.id, x.description, x.language, x.totalStars, x.weeklyStars, ...x.topics],
    ["team/proj", "A & B", "Go", 1246, 36, "code"],
  );
});
