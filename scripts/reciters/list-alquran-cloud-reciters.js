async function listAlQuranCloudReciters() {
  try {
    const res = await fetch("https://api.alquran.cloud/v1/edition?format=audio");
    if (!res.ok) {
      console.log(`Failed: ${res.status}`);
      return;
    }
    const data = await res.json();
    const editions = data.data || [];
    console.log(`Total audio editions: ${editions.length}`);
    const results = editions.map(e => ({
      identifier: e.identifier,
      name: e.name,
      englishName: e.englishName,
      format: e.format,
      type: e.type
    }));
    const fs = require('fs');
    fs.writeFileSync("c:/Users/Office/.gemini/antigravity-ide/scratch/alquran_cloud_reciters.json", JSON.stringify(results, null, 2), "utf-8");
    console.log("Wrote to alquran_cloud_reciters.json");
  } catch (e) {
    console.log("Error:", e.message);
  }
}
listAlQuranCloudReciters();
