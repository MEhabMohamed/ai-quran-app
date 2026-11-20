async function inspectTimings() {
  try {
    const url = "https://api.qurancdn.com/api/qdc/audio/reciters/7/audio_files?chapter=2&segments=true";
    const res = await fetch(url);
    if (!res.ok) {
      console.log(`Failed: ${res.status}`);
      return;
    }
    const data = await res.json();
    const audioFile = data.audio_files?.[0];
    if (audioFile && audioFile.verse_timings) {
      console.log("First 3 verse_timings items:");
      console.log(JSON.stringify(audioFile.verse_timings.slice(0, 3), null, 2));
    } else {
      console.log("No verse_timings found");
    }
  } catch (e) {
    console.log("Error:", e.message);
  }
}
inspectTimings();
