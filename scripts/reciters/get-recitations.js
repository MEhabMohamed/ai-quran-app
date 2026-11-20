import fs from 'fs';

async function getRecitations() {
  try {
    const res = await fetch("https://api.quran.com/api/v4/resources/recitations?language=en");
    const data = await res.json();
    
    // Search for minshawi in the recitations list
    const minshawiRecitations = data.recitations.filter(r => 
      r.reciter_name.toLowerCase().includes("minshawi") || 
      r.translated_name?.name?.toLowerCase().includes("minshawi")
    );
    
    console.log("Minshawi recitations found:", minshawiRecitations.length);
    fs.writeFileSync("c:/Users/Office/.gemini/antigravity-ide/scratch/minshawi_recitations.json", JSON.stringify(minshawiRecitations, null, 2), "utf-8");
    
    // Write all recitations as UTF-8
    fs.writeFileSync("c:/Users/Office/.gemini/antigravity-ide/scratch/recitations_utf8.json", JSON.stringify(data.recitations, null, 2), "utf-8");
    console.log("Wrote all recitations to recitations_utf8.json");
  } catch (e) {
    console.log("Error:", e.message);
  }
}

getRecitations();
