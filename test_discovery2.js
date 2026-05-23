async function test() {
  const res = await fetch('https://firestore.googleapis.com/$discovery/rest?version=v1');
  const data = await res.json();
  if (data.resources) {
    const firstRes = Object.keys(data.resources)[0];
    console.log("First resource:", firstRes);
    console.log("Has methods?", !!data.resources[firstRes].methods);
    console.log("Has resources?", !!data.resources[firstRes].resources);
  }
}
test();
