async function listReciters() {
  try {
    const res = await fetch("https://api.qurancdn.com/api/qdc/audio/reciters?language=en");
    if (!res.ok) {
      console.log(`Failed to fetch reciters list: ${res.status}`);
      return;
    }
    const data = await res.json();
    const reciters = data.reciters || [];
    console.log(`Total reciters returned by QDC: ${reciters.length}`);
    
    const results = [];
    for (const r of reciters) {
      // Let's test chapter 1
      try {
        const audioRes = await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${r.id}/audio_files?chapter=1&segments=true`);
        if (audioRes.ok) {
          const audioData = await audioRes.json();
          const audioFile = audioData.audio_files?.[0];
          if (audioFile) {
            const hasSegments = audioFile.verse_timings && audioFile.verse_timings.length > 0;
            const audioUrl = audioFile.audio_url;
            results.push({
              id: r.id,
              name: r.name,
              style: r.style || "Murattal",
              hasUrl: !!audioUrl,
              hasTimings: hasSegments,
              audioUrl: audioUrl
            });
          }
        }
      } catch (err) {
        // Ignore
      }
    }
    
    // Write results to JSON
    const fs = require('fs');
    fs.writeFileSync("c:/Users/Office/.gemini/antigravity-ide/scratch/qdc_reciters_status.json", JSON.stringify(results, null, 2), "utf-8");
    console.log(`Wrote ${results.length} active reciters status to qdc_reciters_status.json`);
  } catch (e) {
    console.log("Error:", e.message);
  }
}

listReciters();
