import type { BreakLocation } from './types';

/**
 * Add new break-room shops by appending another BreakLocation config object here.
 * Each location defines its own palette accents, host chef/keeper, signature dish,
 * ambient timer length, quick-choice reply buttons, and dialogue pools.
 */
export const BREAK_LOCATIONS: BreakLocation[] = [
  {
    id: 'neon-ramen',
    name: 'Neon Ramen',
    japaneseName: 'ネオン屋台',
    accentColor: '#f59e0b',
    secondaryColor: '#dc3528',
    npcName: 'Chef Kenji',
    npcRole: 'Late-Night Broth Master',
    drinkName: 'Yuzu Shoyu Ramen',
    durationSeconds: 170, // 2m 50s cozy ambient break
    choices: [
      { id: 'fact', label: 'Tell me a fun fact', category: 'funFact' },
      { id: 'business', label: "How's business?", category: 'business' },
      { id: 'lore', label: 'Tell me about the alley', category: 'lore' },
    ],
    dialogueLines: {
      greeting: [
        'Whoa, you slipped straight through the rain fold! Pull up a red stool before your shoes flood the floor.',
        'Welcome back, runner. Fresh yuzu shoyu broth just hit a gentle simmer—grab a seat and catch your breath.',
        'Good timing! The storm outside just kicked up. Let the neon hum quiet down for a minute.',
      ],
      funFact: [
        'Instant ramen was actually the first noodle dish eaten in space—zero-gravity broth is thicker so it hugs the chopsticks.',
        'In real Tokyo yokocho alleys, lantern colors tell regulars whether a shop serves ramen, yakitori, or quiet late-night tea.',
        'Slurping loud cools the noodles and pulls aroma straight upward. Around here, a loud slurp counts as a compliment.',
        'A single pot of good tonkotsu simmers for twelve hours—longer than most runners sleep between shifts.',
        'Raindrops refract neon signage off wet asphalt at almost double the saturation once the surface forms a thin mirror film.',
        'The red split curtains at the doorway are called noren. Chefs hang them out when the broth is ready and fold them in at dawn.',
      ],
      business: [
        'Rainy nights are our best nights. Couriers, night-shift mechanics, even a stray cat or two—everyone needs a warm bowl.',
        'Quiet tonight, mostly locals hiding under the awning. Gives me time to skim the tare properly and listen to the pipes sing.',
        'Business is steady! Three bowls for the roof electricians, one extra egg for the drone tuner down the block.',
        'Not bad at all. Half the neighborhood runs on caffeine, the other half runs on garlic oil and good conversation.',
      ],
      lore: [
        'This yokocho used to be a forgotten maintenance lane under the rail viaduct. Then a stubborn cook plugged in one amber bulb, and the whole strip woke up.',
        'Those overhead cables carry both power and old radio loops. On heavy storm nights, you can hear snippets of 90s city pop humming through the gutters.',
        'The courier drones fly low when the barometer drops—they dislike crossing the crosswind above the rooftop tanks. Stay low when you spot their amber beams.',
        'Folks say if you follow the warm puddle reflections past Block Seven, the alley loops back to this exact counter whenever you truly need a break.',
        'Every glowing shard out there is a lost memory packet shaken loose from the fiber lines. Collect enough and the streetlights blink a little warmer.',
      ],
      idle: [
        'No rush out there. The alley pauses kindly for anyone who remembers to breathe.',
        'Careful—the soft-boiled egg is still molten in the center. Best bite in Sector Four.',
        'Listen to that rain on the tin awning. Better soundtrack than any rooftop billboard.',
      ],
    },
  },
];

export function getBreakLocation(id: string): BreakLocation {
  return BREAK_LOCATIONS.find((loc) => loc.id === id) ?? BREAK_LOCATIONS[0];
}
