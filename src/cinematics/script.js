// Battle of Eldoret: No Turning Back — Cinematic Scenes & Voiceover Timeline
// Synced 1:1 with mastered voice MP3s in src/audio/lines.js

export const SCENES = {
  intro: {
    duration: 31.0,
    music: 'intro',
    timeOfDayStart: 0.0,
    timeOfDayEnd: 0.08,
    grade: 'dusk',
    banner: { title: 'BATTLE OF ELDORET', subtitle: 'No Turning Back — 1900', at: 1.0, duration: 4.2 },
    beats: [
      { at: 0.6, lineId: 'intro_01' },
      { at: 7.2, lineId: 'intro_02' },
      { at: 13.4, lineId: 'intro_03' },
      { at: 19.9, lineId: 'intro_04' },
      { at: 25.8, lineId: 'intro_05' },
    ],
  },
  act2: {
    duration: 11.4,
    music: 'act2',
    timeOfDayStart: 0.18,
    timeOfDayEnd: 0.36,
    grade: 'dusk',
    banner: { title: 'ACT II — HOMESTEADS & CATTLE KRAALS', subtitle: 'Break King Kaunda’s Village Line', at: 0.5, duration: 3.8 },
    beats: [
      { at: 0.6, lineId: 'act2_01' },
      { at: 6.4, lineId: 'act2_02' },
    ],
  },
  act3: {
    duration: 15.5,
    music: 'act3',
    timeOfDayStart: 0.42,
    timeOfDayEnd: 0.65,
    grade: 'night',
    banner: { title: 'ACT III — THE ROYAL KRAAL', subtitle: 'Storm King Kaunda’s Fortified Compound', at: 0.5, duration: 3.8 },
    beats: [
      { at: 0.6, lineId: 'act3_01' },
      { at: 5.9, lineId: 'act3_02' },
      { at: 11.8, lineId: 'act3_03' },
    ],
  },
  act4: {
    duration: 16.0,
    music: 'boss',
    timeOfDayStart: 0.66,
    timeOfDayEnd: 0.72,
    grade: 'boss',
    banner: { title: 'ACT IV — THE EASTERN RIVER BANK', subtitle: 'Drive King Kaunda Across The River!', at: 0.5, duration: 4.0 },
    beats: [
      { at: 0.6, lineId: 'act4_01' },
      { at: 8.1, lineId: 'act4_02' },
      { at: 12.9, lineId: 'act4_03' },
    ],
  },
  victory: {
    duration: 26.0,
    music: 'victory',
    timeOfDayStart: 0.70,
    timeOfDayEnd: 1.0,
    grade: 'sunrise',
    banner: { title: 'ELDORET LIBERATED!', subtitle: 'King Kaunda Driven Across The Eastern River', at: 14.5, duration: 5.5 },
    beats: [
      { at: 0.5, lineId: 'vic_01' },
      { at: 6.8, lineId: 'vic_02' },
      { at: 14.4, lineId: 'vic_03' },
      { at: 19.4, lineId: 'vic_04' },
    ],
  },
  defeat: {
    duration: 10.2,
    music: 'defeat',
    timeOfDayStart: 0.66,
    timeOfDayEnd: 0.66,
    grade: 'night',
    banner: { title: 'FALLEN IN BATTLE', subtitle: 'No Turning Back — Rise Again', at: 0.6, duration: 4.0 },
    beats: [
      { at: 0.5, lineId: 'def_01' },
      { at: 4.9, lineId: 'def_02' },
    ],
  },
};
