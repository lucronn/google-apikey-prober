async function test() {
  const res = await fetch('https://www.googleapis.com/discovery/v1/apis');
  const data = await res.json();
  const urls = data.items.map(i => i.discoveryRestUrl);
  let hasTopLevel = false;
  for (let i = 0; i < 20; i++) {
     const dRes = await fetch(urls[i]);
     const d = await dRes.json();
     if (d.methods) {
         console.log(d.name, "has top level methods", Object.keys(d.methods));
         hasTopLevel = true;
     }
  }
}
test();
