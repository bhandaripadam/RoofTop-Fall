export const MODES = {
  kathmandu: {
    id: 'kathmandu',
    order: 0,
    chapter: 'Chapter I',
    name: 'Kathmandu Valley',
    shortName: 'Kathmandu',
    title: 'The Roofs Remember',
    tagline: 'Temple bells. Falling tiles. One small runner.',
    description:
      'Race through a living festival city where old Newari rooftops shed their tiles and the Lakhe guardian runs at your heels.',
    accent: '#f2b84b',
    accent2: '#d94c35',
    accentSoft: '#ffd58a',
    ink: '#201310',
    skyTop: '#4f91b7',
    skyBottom: '#f3bd81',
    fog: '#dba77d',
    hemiSky: '#9ec8e8',
    hemiGround: '#7c4d35',
    sun: '#ffd7a1',
    sunIntensity: 2.8,
    groundNear: '#a06b4c',
    groundFar: '#50372b',
    baseSpeed: 11.6,
    maxSpeed: 27.3,
    laneSpacing: 2.65,
    follower: {
      id: 'lakhe',
      name: 'Lakhe',
      title: 'Guardian of the Valley',
      color: '#d94c35',
      icon: 'lakhe',
      barkName: 'LAKHE',
    },
    hazard: {
      fall: 'rooftop',
      low: 'cart',
      jump: 'barrier',
      slide: 'flags',
      fallLabel: 'HOUSE TILES',
      warning: 'Tiles sliding from the eaves',
    },
    revive: {
      label: "Lakhe's Rescue",
      cost: 1600,
      line: 'The red mask flashes through the dust. A strong hand pulls you back to your feet.',
    },
    deathQuote: 'The old city keeps its tiles — and nearly kept you too.',
    deathTip: 'Watch the Nepali house roofs beside you — clay tiles slide off unpredictably!',
    catchQuote: 'The Lakhe closed the gap and caught you in the narrow alley!',
    catchTip: 'Avoid stumbling on broken tile rubble or carts — every stumble lets Lakhe lunge closer!',
    story: [
      {
        kicker: 'Festival morning',
        title: 'The City That Breathes',
        text:
          'Marigolds string every window. Prayer flags snap above the alleys. Maya, small and quick in her finest red cholo, is running an errand for her grandmother when the first tile crashes to the stones.',
      },
      {
        kicker: 'The old houses stir',
        title: 'A City of Layers',
        text:
          'Brick, timber, clay, gold. Kathmandu has stood here for centuries, house stacked upon house, temple upon temple. Today the old roofs are restless — and the whole valley seems to be holding its breath.',
      },
      {
        kicker: 'A crimson shadow',
        title: 'The Lakhe Awakens',
        text:
          'A flash of red and gold lands beside her. The Lakhe — the masked guardian who dances away evil during Indra Jatra — lowers its great head. “The rooftops are falling, little one. Run. I will be right behind you.”',
      },
      {
        kicker: 'Three paths. One heartbeat.',
        title: 'Run With the Valley',
        text:
          'Follow the coins, honour the old stones, and keep to the open path. The festival gate is ahead — but between here and there, the sky itself is coming down.',
      },
    ],
    barks: [
      { at: 60, name: 'LAKHE', text: 'Left, right, centre — choose with your feet, not your fear.' },
      { at: 190, name: 'LAKHE', text: 'The tiles slide from the side roofs with no warning — keep your eyes on the eaves!' },
      { at: 360, name: 'LAKHE', text: 'Good. The valley likes a runner with quick ankles.' },
      { at: 560, name: 'LAKHE', text: 'Do not stop for every coin. A living runner collects more tomorrow.' },
      { at: 780, name: 'LAKHE', text: 'The drums are louder now. So is the danger.' },
      { at: 1050, name: 'LAKHE', text: 'The festival gate is near. Keep the rhythm!' },
    ],
    facts: [
      {
        id: 'durbar',
        name: 'Kathmandu Durbar Square',
        meta: 'UNESCO World Heritage · Old royal square',
        text: 'Kings were crowned here for centuries. The square is still crowded with pagodas, stone lions and bells that answer the wind.',
      },
      {
        id: 'swayambhu',
        name: 'Swayambhunath',
        meta: 'The Monkey Temple · Hilltop stupa',
        text: 'The Buddha’s painted eyes watch all four directions from the white dome. Pilgrims climb 365 steps to reach it.',
      },
      {
        id: 'boudha',
        name: 'Boudhanath Stupa',
        meta: 'One of the largest stupas in the world',
        text: 'Prayer wheels line its base. Butter lamps flicker at dusk, and the air carries the low murmur of mantras.',
      },
      {
        id: 'patan',
        name: 'Patan Durbar Square',
        meta: 'City of fine arts · Lalitpur',
        text: 'Metalworkers, woodcarvers and stone sculptors have shaped this square for generations. Every window seems carved from a single prayer.',
      },
      {
        id: 'nyatapola',
        name: 'Nyatapola Temple',
        meta: 'Bhaktapur · Five-storey pagoda',
        text: 'Built in 1702, its five roofs rise above Bhaktapur like a staircase for the gods. Stone guardians line the steps.',
      },
      {
        id: 'pashupati',
        name: 'Pashupatinath',
        meta: 'Sacred temple complex · Bagmati River',
        text: 'One of Shiva’s holiest temples. Smoke, bells and marigolds drift over the river at all hours.',
      },
    ],
    deathLines: [
      'The rooftops had the last word.',
      'A tile finds every hurried head.',
      'The valley will remember the child who almost flew.',
    ],
  },

  snow: {
    id: 'snow',
    order: 1,
    chapter: 'Chapter II',
    name: 'Snow Mountain Cliff',
    shortName: 'Snow Peaks',
    title: 'The Yeti’s Warning',
    tagline: 'White silence. Falling ice. A guardian in the storm.',
    description:
      'Climb a high Himalayan pass at dawn, outrun thundering avalanches, and carry a butter lamp to the monastery.',
    accent: '#9ed8ef',
    accent2: '#5e87b7',
    accentSoft: '#dff7ff',
    ink: '#0c1924',
    skyTop: '#263c61',
    skyBottom: '#b9d9df',
    fog: '#a9c5cd',
    hemiSky: '#c5e5f4',
    hemiGround: '#60727c',
    sun: '#eaf6ff',
    sunIntensity: 2.4,
    groundNear: '#dbe9ec',
    groundFar: '#7f98a4',
    baseSpeed: 12.0,
    maxSpeed: 28.3,
    laneSpacing: 2.65,
    follower: {
      id: 'yeti',
      name: 'Yeti',
      title: 'The Quiet Mountain',
      color: '#bce7f2',
      icon: 'yeti',
      barkName: 'YETI',
    },
    hazard: {
      fall: 'avalanche',
      low: 'frozenCart',
      jump: 'snowBoulder',
      slide: 'icicles',
      fallLabel: 'AVALANCHE',
      warning: 'The mountain is shifting',
    },
    revive: {
      label: "Yeti's Rescue",
      cost: 1800,
      line: 'A huge white hand breaks through the snow. The Yeti sets you back on the path without a sound.',
    },
    deathQuote: 'The mountain is patient. Today, it was faster.',
    deathTip: 'Jump early over boulders. Slide beneath the hanging ice.',
    catchQuote: 'The Yeti thundered down the ridge and caught you in the snow!',
    catchTip: 'Keep your speed clean — stumbling on snow drifts lets the Yeti close in fast!',
    story: [
      {
        kicker: 'Third day of the climb',
        title: 'Above the Clouds',
        text:
          'Maya carries a small brass butter lamp to the monastery at the top of the pass. The air is thin. The peaks shine like teeth. Below her, clouds move through the valleys like slow rivers.',
      },
      {
        kicker: 'A rumble in the white',
        title: 'The Mountain Stirs',
        text:
          'A deep sound rolls through the cliff. Ice cracks, snow shifts, and a wall of white begins to move above the trail. From the storm, a huge shape steps forward — and waits.',
      },
      {
        kicker: 'No words are needed',
        title: 'The Yeti’s Promise',
        text:
          'The Yeti does not speak. It points down the path with one enormous hand, then takes its place behind her. Nothing on this mountain will reach her first.',
      },
      {
        kicker: 'Keep the flame alive',
        title: 'The Long Descent',
        text:
          'Race the avalanche. Leap the crevasses. Keep the little lamp burning. Somewhere beyond the white, a monastery bell is already ringing.',
      },
    ],
    barks: [
      { at: 60, name: 'YETI', text: 'The Yeti stamps once — a warning, or perhaps applause.' },
      { at: 190, name: 'YETI', text: 'The ice above you is groaning. Keep moving.' },
      { at: 350, name: 'YETI', text: 'A low growl rolls down the pass. The guardian is close.' },
      { at: 560, name: 'YETI', text: 'The wind changes. Snow is coming sideways.' },
      { at: 770, name: 'YETI', text: 'The lamp still burns. That is enough.' },
      { at: 1040, name: 'YETI', text: 'Monastery bells. Do you hear them?' },
    ],
    facts: [
      {
        id: 'everest',
        name: 'Mount Everest',
        meta: 'Sagarmatha · 8,849 m',
        text: 'The Nepali name Sagarmatha means “forehead of the sky.” To the Sherpa people it is Chomolungma, “mother goddess of the world.”',
      },
      {
        id: 'tengboche',
        name: 'Tengboche Monastery',
        meta: 'Khumbu region · 3,867 m',
        text: 'The largest monastery in the Khumbu sits beneath Ama Dablam. Its morning prayers are said to carry for miles through the cold air.',
      },
      {
        id: 'chorten',
        name: 'Chorten',
        meta: 'Tibetan Buddhist stupa',
        text: 'White chortens mark safe passages. Walk clockwise, spin the prayer wheels, and let the wind carry the mantras.',
      },
      {
        id: 'ama',
        name: 'Ama Dablam',
        meta: 'The Mother’s Necklace · 6,812 m',
        text: 'Its hanging glacier is said to resemble a dablam, a traditional pendant worn by Sherpa mothers.',
      },
      {
        id: 'khumbu',
        name: 'Khumbu Glacier',
        meta: 'High-altitude ice river',
        text: 'The glacier groans and shifts as it moves. The ice has been travelling for thousands of years.',
      },
      {
        id: 'flags',
        name: 'Prayer Flags',
        meta: 'Blue, white, red, green, yellow',
        text: 'Each colour stands for an element: sky, air, fire, water and earth. The wind carries their blessings across the mountains.',
      },
    ],
    deathLines: [
      'The white silence closes over you.',
      'The mountain keeps what it catches.',
      'For a moment, even the wind holds its breath.',
    ],
  },

  jungle: {
    id: 'jungle',
    order: 2,
    chapter: 'Chapter III',
    name: 'Jungle',
    shortName: 'Jungle',
    title: 'The Pumpkin Moon',
    tagline: 'Green cathedral. Giant gourds. A rhino at your back.',
    description:
      'Dash through a moonlit Chitwan forest where enormous pumpkins tumble from the canopy and an ancient shrine waits in the fireflies.',
    accent: '#b9dc5e',
    accent2: '#e58a2f',
    accentSoft: '#e8ffb5',
    ink: '#0c1a10',
    skyTop: '#0f3634',
    skyBottom: '#9db872',
    fog: '#58735a',
    hemiSky: '#c0df9a',
    hemiGround: '#293d26',
    sun: '#ffe1a1',
    sunIntensity: 2.4,
    groundNear: '#6c6a3d',
    groundFar: '#253a25',
    baseSpeed: 11.7,
    maxSpeed: 27.6,
    laneSpacing: 2.65,
    follower: {
      id: 'rhino',
      name: 'Rhino',
      title: 'The One-Horned Guardian',
      color: '#b2a898',
      icon: 'rhino',
      barkName: 'RHINO',
    },
    hazard: {
      fall: 'pumpkin',
      low: 'idol',
      jump: 'log',
      slide: 'vines',
      fallLabel: 'PUMPKIN',
      warning: 'The canopy is bending',
    },
    revive: {
      label: "Rhino's Rescue",
      cost: 2000,
      line: 'A horn sweeps the vines aside. The great rhino huffs, and the path is yours again.',
    },
    deathQuote: 'The jungle always has the last drop.',
    deathTip: 'Pumpkins drop fast from the canopy. Watch the swaying leaves and shadow!',
    catchQuote: 'The One-Horned Rhino charged out of the mist and caught you!',
    catchTip: 'Do not trip on pumpkin smash or vines when the Rhino is surging behind you!',
    story: [
      {
        kicker: 'Deep in Chitwan',
        title: 'The Green Cathedral',
        text:
          'Where sal trees hold up the sky, Maya follows a trail of fireflies toward a shrine that appears on no map. The air is warm and green. Somewhere close, water moves.',
      },
      {
        kicker: 'Once every hundred years',
        title: 'The Pumpkin Moon',
        text:
          'The forest is fasting, and restless. High in the branches, enormous golden pumpkins begin to swell. The old villagers call it the Pumpkin Moon: a night when the canopy empties its harvest all at once.',
      },
      {
        kicker: 'A horn in the ferns',
        title: 'The Rhino Guardian',
        text:
          'A one-horned rhino bursts out of the elephant grass. Its horn glows in the half-light. It looks down at Maya, huffs once, and takes its place behind her.',
      },
      {
        kicker: 'The shrine is close',
        title: 'Into the Canopy',
        text:
          'Dodge, duck and dash through the ruins. The fireflies are gathering — but the forest is not finished falling.',
      },
    ],
    barks: [
      { at: 60, name: 'RHINO', text: 'The rhino snorts. It sounds like a small thunderstorm.' },
      { at: 190, name: 'RHINO', text: 'Something enormous shifts in the canopy above you.' },
      { at: 360, name: 'RHINO', text: 'The fireflies are moving with you now.' },
      { at: 560, name: 'RHINO', text: 'The shrine is close. The vines are not.' },
      { at: 780, name: 'RHINO', text: 'A horn scrapes stone. The guardian is still behind you.' },
      { at: 1060, name: 'RHINO', text: 'The forest is holding its breath. Run!' },
    ],
    facts: [
      {
        id: 'chitwan',
        name: 'Chitwan National Park',
        meta: 'Nepal’s first national park · 1973',
        text: 'A UNESCO World Heritage site where sal forests, grasslands and riverine wetlands shelter rhinos, tigers and gharials.',
      },
      {
        id: 'rhino',
        name: 'One-horned Rhinoceros',
        meta: 'Greater one-horned rhino',
        text: 'Nepal’s rhino population has more than doubled since the 1990s thanks to community anti-poaching patrols.',
      },
      {
        id: 'rapti',
        name: 'Rapti River',
        meta: 'Chitwan · Northern boundary',
        text: 'At dusk, rhinos wade into the Rapti to cool off while kingfishers flash along the water.',
      },
      {
        id: 'sal',
        name: 'Sal Forest',
        meta: 'Shorea robusta',
        text: 'Sal trees can grow forty metres tall. Their wood is sacred, strong and central to the forests of the Terai.',
      },
      {
        id: 'tharu',
        name: 'Tharu Villages',
        meta: 'Indigenous culture of the Terai',
        text: 'Tharu homes are often decorated with bright painted mud walls, and their stick dances tell stories of the forest.',
      },
      {
        id: 'tiger',
        name: 'Bengal Tiger',
        meta: 'Chitwan’s quiet hunter',
        text: 'Chitwan is one of the best places in the world to spot a wild Bengal tiger, though most visitors only ever find a footprint.',
      },
    ],
    deathLines: [
      'The canopy settles. The fireflies scatter.',
      'The jungle keeps its secrets — and its extras.',
      'Somewhere above, another pumpkin is waiting.',
    ],
  },
};

export const MODE_LIST = Object.values(MODES).sort((a, b) => a.order - b.order);

export const STORAGE_KEY = 'rooftopFall.save.v1';

export function loadSave() {
  const fallback = {
    totalCoins: 0,
    selectedMode: 'kathmandu',
    best: { kathmandu: 0, snow: 0, jungle: 0 },
    runs: 0,
    seenFacts: {},
    music: true,
    sfx: true,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      best: { ...fallback.best, ...(parsed.best || {}) },
      seenFacts: { ...(parsed.seenFacts || {}) },
    };
  } catch {
    return fallback;
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage may be disabled; the game still works without persistence.
  }
}
