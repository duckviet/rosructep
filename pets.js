/* The animals, one entry each: to add one, or change its colours, its look or its place, begin here. Every page loads this first, before anything is shown.
   name: what its drawing file defines, as in window.Koi; draws: that file, if not <key>.js; its picture is <key>.svg
   story: what there is to do, for the main page, which also wants a picture of its world without the animal, home/<key>.webp
   world: what one does in its 3D world, three/<key>/, for the page of those, three/index.html, which wants a picture of it with the animal, three/home/<key>.webp
   files: the scripts of its Play view in pixi/, in order. look: a pass drawn over the whole view, from `passes` in pixi/looks.js; it works on any of them. grass: from `grass` there, for scene.js
   ui: the colours of the page. ground, paper, ink, text, line, red (what is chosen); cover (while loading); goal and guide as [background, text] */
const PETS = {
  shiba: { name: 'Shiba', story: 'Find the six things the wind carried off before the lantern feast.', world: 'Run a garden drawn in crayon, under the cherry and the maple.', files: ['worlds', 'quest', 'fetch', 'scene'], look: 'crayon', grass: 'strokes',
    ui: { ground: '#d8e3d2', paper: '#fffdf8', ink: '#2b1b14', text: '#4d5747', line: '#bccab4', red: '#b93a22', cover: '#3f6f2f', goal: ['#0f1f0acc', '#dcefd6'], guide: ['#fffdf8', '#2c3a1c'] } },
  koi: { name: 'Koi', story: 'Swim upstream through seven trials and leap the Dragon Gate.', world: 'Swim a clear stream, under the water and level with it.', files: ['worlds', 'quest', 'climb', 'dragon', 'pond'],
    ui: { ground: '#c4dbe8', paper: '#f8f6ee', ink: '#1b2430', text: '#3a4d6b', line: '#93b4cf', red: '#c93a22', cover: '#6fb0cf', goal: ['#1b2430e0', '#f1efe6'], guide: ['#f1efe6', '#a52d18'] } },
  sheep: { name: 'Sheep', story: 'Bring seven lost sheep home to the old oak.', world: 'Graze with the flock, by the pond and among the firs.', files: ['worlds', 'quest', 'fetch', 'scene'], grass: 'blades',
    ui: { ground: '#cfe2cc', paper: '#fffdf8', ink: '#17240f', text: '#40543a', line: '#a5c4a1', red: '#2f5424', cover: '#2c4b20', goal: ['#0f1f0acc', '#dcefd6'], guide: ['#fffdf8', '#2c3a1c'] } },
  swallow: { name: 'Swallow', story: 'Wake seven sleeping winds and bring back the spring.', world: 'Skim the last snow and bring out the spring behind you.', draws: 'bird.js', files: ['quest', 'spring', 'sky'],
    ui: { ground: '#cfe6ee', paper: '#fffdf8', ink: '#1d2c4c', text: '#42546f', line: '#8fb9cc', red: '#b8402a', cover: '#2e8fc0', goal: ['#1d2c4ce6', '#f2f8fa'], guide: ['#fffdf8', '#a3371f'] } },
  octopus: { name: 'Octopus', story: 'Gather seven scattered pearls and relight the lamp of the sea.', world: 'Jet over the reef, then down to the wreck and the deep.', files: ['quest', 'lamp', 'solid', 'sea'],
    ui: { ground: '#a9dcd8', paper: '#fffdf8', ink: '#0d2c3a', text: '#2c5562', line: '#7dbcbf', red: '#d4452c', cover: '#15304f', goal: ['#0f1f0acc', '#dcefd6'], guide: ['#fffdf8', '#2c3a1c'] } },
  penguin: { name: 'Penguin', story: 'Find seven friends and keep the egg warm through the storm.', world: 'Slide down the mountain on your belly, out onto the ice.', files: ['quest', 'huddle', 'winter', 'snow'],
    ui: { ground: '#cfdff2', paper: '#fffdf8', ink: '#16213d', text: '#40527d', line: '#9db9e0', red: '#c9372b', cover: '#8fb0dc', goal: ['#1c2a4de0', '#eef4fd'], guide: ['#fffdf8', '#26324f'] } },
  fennec: { name: 'Fennec', story: 'Lead a buried stream over the dry land, down to the lake.', world: 'Cross the painted dunes to the water under the acacias.', files: ['quest', 'creek', 'sand'],
    ui: { ground: '#f0c892', paper: '#fffdf8', ink: '#3a2119', text: '#75503c', line: '#d59f6c', red: '#14807c', cover: '#d98a52', goal: ['#4a2620e0', '#fff1dc'], guide: ['#fffdf8', '#14605e'] } },
  gibbon: { name: 'Gibbon', story: 'Find the seven voices of the forest and sing the sun awake.', world: 'Swing from vine to vine through a forest without end.', files: ['quest', 'swing', 'song', 'jungle'],
    ui: { ground: '#e3c3d6', paper: '#fffaf3', ink: '#2a1633', text: '#5f4168', line: '#bd93b3', red: '#b8335a', cover: '#6b3f6e', goal: ['#2a1633e0', '#ffeef2'], guide: ['#fffaf3', '#8c2350'] } },
};
if (typeof module !== 'undefined') module.exports = PETS;
else { // a page may offer only some of them: <html data-pets="shiba koi">
  const root = document.documentElement, offered = root.dataset.pets?.split(' ') || Object.keys(PETS), wanted = new URLSearchParams(location.search).get('pet');
  window.petName = offered.includes(wanted) ? wanted : 'shiba'; root.classList.add(petName);
  for (const [k, c] of Object.entries(PETS[petName].ui)) if (Array.isArray(c)) { root.style.setProperty(`--${k}`, c[0]); root.style.setProperty(`--${k}-text`, c[1]); } else root.style.setProperty(`--${k}`, c);
}
