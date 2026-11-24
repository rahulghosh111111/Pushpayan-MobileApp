// Care guide shown on each cactus page, by category (same text as the website).
export interface CareTip { icon: string; title: string; detail: string }

export const CARE_TIPS: Record<string, CareTip[]> = {
  default: [
    { icon: '💧', title: 'Watering',    detail: 'Water deeply but infrequently — every 2–3 weeks in summer, once a month in winter. Allow soil to dry completely between waterings.' },
    { icon: '☀️', title: 'Light',       detail: 'Prefers bright, direct sunlight for at least 6 hours a day. South or east-facing windows are ideal indoors.' },
    { icon: '🌡️', title: 'Temperature', detail: 'Thrives between 15–35°C (60–95°F). Protect from frost — most cacti are damaged below 5°C (40°F).' },
    { icon: '🪴', title: 'Soil',        detail: 'Use a fast-draining cactus or succulent mix. Adding perlite or coarse sand improves drainage significantly.' },
    { icon: '🌱', title: 'Repotting',   detail: 'Repot every 2–3 years in spring. Choose a pot only slightly larger than the root ball with drainage holes.' },
  ],
  Indoor: [
    { icon: '💧', title: 'Watering',    detail: 'Water every 2–4 weeks in summer. Reduce to once every 6–8 weeks in winter when growth slows.' },
    { icon: '☀️', title: 'Light',       detail: 'Place near a bright window with indirect light. Rotate the pot quarter-turn monthly for even growth.' },
    { icon: '🌡️', title: 'Temperature', detail: 'Keep between 18–24°C (65–75°F). Avoid cold drafts from windows or air conditioning vents.' },
    { icon: '🪴', title: 'Soil',        detail: 'Use well-draining cactus mix. Avoid pots without drainage holes to prevent root rot.' },
    { icon: '🌿', title: 'Humidity',    detail: 'Low humidity is ideal. Standard indoor humidity levels (30–50%) work perfectly.' },
  ],
  Outdoor: [
    { icon: '💧', title: 'Watering',    detail: 'Established outdoor cacti rarely need supplemental watering — rely on rainfall. Water every 2–3 weeks only during prolonged droughts.' },
    { icon: '☀️', title: 'Light',       detail: 'Full sun location with at least 6–8 hours of direct sunlight daily. Ideal for south or west-facing garden beds.' },
    { icon: '🌡️', title: 'Cold Hardy',  detail: 'Check the hardiness rating of your specific variety. Many outdoor cacti tolerate light frost but need protection below -5°C (23°F).' },
    { icon: '🪴', title: 'Soil',        detail: 'Plant in sandy or gravelly, well-drained soil. Raised beds or slopes prevent waterlogging in rainy seasons.' },
    { icon: '🐛', title: 'Pests',       detail: 'Inspect for mealybugs and scale insects, especially in warm months. Treat with neem oil or isopropyl alcohol on a cotton swab.' },
  ],
  Rare: [
    { icon: '💧', title: 'Watering',    detail: 'Err on the side of underwatering — rare specimens are especially susceptible to root rot. Water every 3–4 weeks in the growing season.' },
    { icon: '☀️', title: 'Light',       detail: 'Bright indirect light is safest for rare grafted or unusual varieties. Avoid harsh afternoon sun which can cause sunscald.' },
    { icon: '🌡️', title: 'Temperature', detail: 'Maintain stable temperatures between 18–28°C (65–82°F). Avoid sudden temperature swings which stress rare specimens.' },
    { icon: '🔬', title: 'Care Level',  detail: 'This is a collector\'s specimen that benefits from extra attention. Research the specific species for optimal growing conditions.' },
    { icon: '🪴', title: 'Soil',        detail: 'Use a specialist cactus mix with added perlite (50/50 ratio). Terra cotta pots wick moisture away from roots — ideal for rare varieties.' },
  ],
  Flowering: [
    { icon: '💧', title: 'Watering',    detail: 'Increase watering slightly during the flowering season (spring/summer). Reduce in autumn to encourage next year\'s blooms.' },
    { icon: '☀️', title: 'Light',       detail: 'Bright indirect light encourages blooms. Some flowering varieties like Christmas Cactus prefer shaded conditions.' },
    { icon: '🌸', title: 'Blooming',    detail: 'To encourage blooms: provide a cool, dry rest period in autumn (12–14 hours of darkness, 10–15°C / 50–60°F nights).' },
    { icon: '✂️', title: 'Pruning',     detail: 'After flowering, remove spent blooms to redirect energy into new growth. Do not prune excessively.' },
    { icon: '🌱', title: 'Fertiliser',  detail: 'Feed with a low-nitrogen, high-potassium fertiliser once a month during the growing season to promote blooms.' },
  ],
};
