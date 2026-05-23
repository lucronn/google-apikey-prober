async function test() {
  const res = await fetch('https://firestore.googleapis.com/$discovery/rest?version=v1');
  const data = await res.json();
  
  const flattened = [];
  function flatten(resources, prefix) {
    for (const [key, val] of Object.entries(resources)) {
      const p = prefix ? prefix + '.' + key : key;
      if (val.methods) {
         flattened.push({ name: p, methods: val.methods });
      }
      if (val.resources) {
         flatten(val.resources, p);
      }
    }
  }
  
  if (data.resources) flatten(data.resources, "");
  
  console.log(flattened.map(f => f.name));
}
test();
