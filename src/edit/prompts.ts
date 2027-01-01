// Prompts that are ready to use: tap one, change what stands in quotes, done. Each is read by ask.ts without anything
// left over (tests/edit-ask.test.ts makes sure).
export const PROMPTS: { name: string; text: string }[] = [
  { name: "Shop offer", text: 'Promo video for Reels, 15 seconds. Start with "Big sale today". End with "Order now". With sound effects.' },
  { name: "New product", text: 'Product video, square, 15 seconds. Title "New in the shop". Voice-over: "Look what just came in. Made to last, and ready to ship today." Add captions. End with "Link in bio".' },
  { name: "Show my app", text: 'Product style for TikTok, 30 seconds. Title "Meet my new app". Voice-over: "This app does the boring part for you. Try it free today." With captions. End with "Try it free".' },
  { name: "Trip", text: 'Travel video, wide, 30 seconds, in my order. Title "Three days by the sea". Warm colours.' },
  { name: "Family day", text: 'Family video, 30 seconds. Title "The best day". Keep the sound of my clips. Slower.' },
  { name: "Talking clip", text: "Talking video for Shorts, 60 seconds. Cut out the pauses. Keep my voice. Add captions." },
  { name: "Hype edit", text: 'Music video, 15 seconds, faster, more colour. Title "Watch this".' },
  { name: "Speed edit", text: 'Music video for TikTok, 15 seconds, speed ramps, more colour. Steady clips. Title "Wait for it".' },
  { name: "Old film look", text: 'Travel style, black and white, slow cuts, no effects. Title "Once upon a time".' },
  { name: "Price and points", text: 'Promo video for Reels, 15 seconds, sports look. Title "New bags". Points "Light, Strong, Dry inside". Price "$29" for "Travel bag". End with "Order now". Confetti.' },
  { name: "Happy customer", text: 'Product video, square, 15 seconds, magazine look. Quote "Best bread in town" by "Ben, a customer". Name "Ana Cruz, baker". Circle transitions. End with "See you tomorrow".' },
  { name: "Opening day", text: 'Music video, 15 seconds, neon look, zoom transitions. Countdown from 3 to "We are open". End with "Come by". Confetti.' },
];
// For a film that is there already: exact, by the number of the shot.
export const FIXES: { name: string; text: string }[] = [
  { name: "Other moment", text: "Another moment for shot 3" },
  { name: "Exact part", text: "Shot 2 from 0:01 to 0:03" },
  { name: "Other clip", text: "Use clip 4 in shot 1" },
  { name: "Change places", text: "Swap shots 2 and 5" },
  { name: "Longer", text: "Make shot 4 longer" },
  { name: "Take out", text: "Take out shot 6" },
  { name: "Closer", text: "Zoom in on shot 2" },
  { name: "Slow motion", text: "Shot 2 in slow motion" },
  { name: "Speed ramp", text: "Speed ramp in shot 3" },
  { name: "Backwards", text: "Play shot 2 backwards" },
  { name: "Freeze", text: "Freeze shot 4" },
  { name: "Steady", text: "Steady the shaky clips" },
  { name: "Clean sound", text: "Remove the background noise" },
  { name: "Name on a shot", text: 'Name "Ana Cruz, baker" in shot 2' },
  { name: "Price on a shot", text: 'Price "$12" for "Blue mug" in shot 3' },
  { name: "Words on a shot", text: 'Words "Made by hand" in shot 4' },
  { name: "Other look", text: "Neon look and whip transitions" },
  { name: "Other song", text: "Another song" },
  { name: "Quieter music", text: "Quieter music" },
  { name: "Brighter", text: "Brighter and warmer" },
];
