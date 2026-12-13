const {test}=require("node:test")
const assert=require("node:assert/strict")
const fs=require("node:fs")
const read=file=>fs.readFileSync(file,"utf8")
const locs=[...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
test("all routes included",()=>assert.equal(locs.length,8))
for(const loc of [...locs,"https://4ofl.dev/404.html"])test(loc,()=>{
  const route=new URL(loc).pathname
  const html=read("."+route+(route.endsWith("/")?"index.html":""))
  if(route!=="/404.html"){
    assert.ok(html.includes('rel="canonical" href="'+loc+'"'))
    assert.doesNotMatch(html,/noindex/i)
  }
  for(const [,url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)){
    const file=new URL(url,loc).pathname
    assert.ok(fs.existsSync("."+file+(file.endsWith("/")?"index.html":"")),url)
  }
  if(!["/work/june/","/work/johns-fitness/"].includes(route))assert.doesNotMatch(html,/<script/i)
  if(route==="/"){
    assert.ok(Buffer.byteLength(html)<10000)
    assert.ok(html.includes(Buffer.byteLength(html)+" bytes"))
  }
})
test("check-in demo dependencies",()=>{
  assert.match(read("_headers"),/wasm-unsafe-eval/)
  assert.ok(fs.existsSync("js/vendor/sql-wasm.wasm"))
})

