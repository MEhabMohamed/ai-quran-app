const VERIFIED_RECITERS = [
  { id: 1, name: "AbdulBaset AbdulSamad (Mujawwad)", style: "Mujawwad" },
  { id: 2, name: "AbdulBaset AbdulSamad (Murattal)", style: "Murattal" },
  { id: 3, name: "Abdur-Rahman as-Sudais", style: "Murattal" },
  { id: 4, name: "Abu Bakr al-Shatri", style: "Murattal" },
  { id: 5, name: "Hani ar-Rifai", style: "Murattal" },
  { id: 170, name: "Khalid Al-Jalil", style: "Murattal" },
  { id: 161, name: "Khalifah Al Tunaiji", style: "Murattal" },
  { id: 122, name: "Mahmoud Khalil Al-Husary (Ijazah)", style: "Ijazah" },
  { id: 12, name: "Mahmoud Khalil Al-Husary (Muallim)", style: "Muallim" },
  { id: 6, name: "Mahmoud Khalil Al-Husary (Murattal)", style: "Murattal" },
  { id: 7, name: "Mishari Rashid al-`Afasy", style: "Murattal" },
  { id: 173, name: "Mishari Rashid al-`Afasy (Alternate)", style: "Murattal" },
  { id: 168, name: "Mohamed Siddiq al-Minshawi (Kids Repeat)", style: "Kids Repeat" },
  { id: 8, name: "Mohamed Siddiq al-Minshawi (Mujawwad)", style: "Mujawwad" },
  { id: 9, name: "Mohamed Siddiq al-Minshawi (Murattal)", style: "Murattal" },
  { id: 13, name: "Sa'ad al-Ghamdi", style: "Murattal" },
  { id: 10, name: "Sa'ud ash-Shuraim", style: "Murattal" },
  { id: 97, name: "Yasser Ad Dussary", style: "Murattal" },
  { id: 174, name: "Yasser Ad Dussary (Alternate)", style: "Murattal" }
];

const chapters = [
  { id: 1, verses: 7 },
  { id: 18, verses: 110 },
  { id: 36, verses: 83 },
  { id: 55, verses: 78 },
  { id: 67, verses: 30 },
  { id: 112, verses: 4 },
  { id: 113, verses: 5 },
  { id: 114, verses: 6 }
];

async function checkMissing() {
  console.log("Checking for missing or incomplete timings...");
  for (const r of VERIFIED_RECITERS) {
    for (const ch of chapters) {
      try {
        const url = `https://api.qurancdn.com/api/qdc/audio/reciters/${r.id}/audio_files?chapter=${ch.id}&segments=true`;
        const res = await fetch(url);
        if (!res.ok) {
          console.log(`❌ Reciter ${r.id} (${r.name}) Ch ${ch.id}: HTTP Error ${res.status}`);
          continue;
        }
        const data = await res.json();
        const audioFile = data.audio_files?.[0];
        if (!audioFile) {
          console.log(`❌ Reciter ${r.id} (${r.name}) Ch ${ch.id}: No audio file`);
          continue;
        }
        const timings = audioFile.verse_timings || [];
        if (timings.length === 0) {
          console.log(`⚠️ Reciter ${r.id} (${r.name}) Ch ${ch.id}: 0 timings (UNSYNCED fallback will be used)`);
        } else if (timings.length !== ch.verses) {
          console.log(`⚠️ Reciter ${r.id} (${r.name}) Ch ${ch.id}: Mismatched timings count (${timings.length} vs expected ${ch.verses})`);
        }
      } catch (e) {
        console.log(`❌ Reciter ${r.id} (${r.name}) Ch ${ch.id}: Error: ${e.message}`);
      }
    }
  }
  console.log("Check complete.");
}

checkMissing();
