// The ready templates. `npm run new -- --template <id>` copies one into src/app and makes it your project.
// Add one: a folder in src/templates/<id> with an index.tsx, and a line here (tests/templates.test.ts checks both).
export type Kind = "website" | "app" | "game";
export type Template = { id: string; kind: Kind; name: string; oneLine: string; use: string; main: string; parts: string[]; style: string; edit: string };
const t = (kind: Kind, id: string, name: string, oneLine: string, use: string, main: string, parts: string[], style: string, edit: string): Template => ({ id, kind, name, oneLine, use, main, parts, style, edit });

export const TEMPLATES: Template[] = [
  t("website", "cafe", "Morning Tide", "Breakfast, bread and coffee by the harbour.", "A café, restaurant or bakery", "Book a table", ["First screen", "Menu", "Story", "Hours", "Booking form"], "warm", "FOOD, DRINKS and HOURS are plain lists"),
  t("website", "portfolio", "Ines Moreau", "Posters, maps and books in a few flat colours.", "An artist, photographer or designer", "Write to me", ["Work", "A page for each piece", "Contact form"], "pastel", "Add a piece to WORK and its page appears"),
  t("website", "shop", "Lamp & Loaf", "A few good things for the house.", "A small shop", "Add to basket", ["First screen", "Products", "Basket", "Order by email", "Pay with a card (PAY.md)"], "nature", "What you sell is in things.ts"),
  t("website", "event", "Lowlight", "Three nights of small, loud music.", "A festival, conference or party", "Get tickets", ["Poster", "Programme by day", "Tickets", "Questions"], "bold", "DAYS holds the programme, TICKETS your ticket link"),
  t("website", "service", "Hobb & Daughter", "Leaks, boilers and bathrooms, with a price before we start.", "A local business: plumber, cleaner, salon", "Call", ["First screen", "Prices", "How it works", "Questions", "Price request"], "ocean", "PHONE and EMAIL are at the top"),
  t("website", "launch", "Potluck", "One shared list for dinners with friends.", "The page for an app or a product", "Get the app", ["First screen", "What it does", "Price", "Questions"], "sunny", "GET is the address of your store or sign-up"),
  t("website", "blog", "Slow Weekend", "Small things worth doing, in short pieces.", "A blog or magazine", "Read", ["Newest piece", "Earlier pieces", "A page for each piece"], "luxe", "Add to POSTS, newest first"),
  t("website", "docs", "Kettle help", "How to use Kettle, from the first page to publishing.", "Help pages or a handbook", "Start in five minutes", ["Pages list", "Commands with Copy", "Next page"], "clean", "Each entry in DOCS is a page"),
  t("website", "restaurant", "Olive Yard", "Plates to share, cooked over a fire.", "A restaurant that takes bookings", "Ask for a table", ["First screen", "Menu", "Find us", "Table request"], "luxe", "MENU is in index.tsx, opening times in logic.ts"),
  t("website", "homes", "Key & Porch", "Homes to buy and to rent, with every price in plain sight.", "Real estate, holiday homes, cars", "Ask for a visit", ["Search with filters", "A page for each home", "Selling"], "ocean", "Add a home to homes.ts and its page appears"),
  t("website", "gym", "Iron & Oak", "Small classes, good coaches and no mirrors to be afraid of.", "A gym, dance or yoga studio", "First visit", ["The week's classes", "Prices", "First visit"], "bold", "CLASSES holds the week"),
  t("app", "lists", "Lists", "Shopping, packing and to-do lists that tick off with one tap.", "Any kind of checklist", "Add an item", ["Lists", "A list", "Search"], "warm", "The rules are in logic.ts"),
  t("app", "budget", "Simple Budget", "Set an amount for each group and see what's left.", "Money for a person or a household", "Add spending", ["This month", "All spending", "Limits"], "pro", "START holds the first groups and limits"),
  t("app", "habits", "Small Habits", "Small daily habits, and a week you can fill in.", "Anything done daily", "Tick today", ["Today", "This week"], "nature", "MAX is how many habits fit"),
  t("app", "focus", "One Thing", "One thing at a time, for a set time.", "A work or study timer", "Start", ["Timer", "This week"], "retro", "The minutes are in index.tsx"),
  t("app", "notes", "Quick Notes", "Notes that open at once and save as you type.", "Notes, a diary, ideas", "New note", ["Notes", "A note"], "clean", "The first line is the title"),
  t("app", "recipes", "Recipe Box", "Your recipes, for as many people as are coming.", "Recipes, or any steps to follow", "Add a recipe", ["Recipes", "A recipe", "Cook mode"], "warm", "scale() changes the amounts"),
  t("app", "learn", "Card Box", "Flash cards that come back just before you'd forget them.", "Languages, exams, names", "Practise", ["Practise", "Cards"], "sunny", "WAIT is how many days a card rests"),
  t("app", "planner", "Week Plan", "Seven days and a place for later.", "Tasks for a week", "Add a task", ["This week", "Someday"], "glass", "late() finds what was left behind"),
  t("app", "booking", "Fair Hour", "An appointment book that never gives a time twice.", "A salon, coach, repair shop or practice", "Book someone in", ["Welcome steps", "Calendar", "Services", "Opening hours", "Reminders"], "pastel", "START holds the first services and hours"),
  t("app", "dashboard", "Clear Numbers", "Your own numbers, and how they're going.", "Sales, hours, distance, anything you count", "Add a number", ["Overview", "Charts", "All numbers", "Spreadsheet import"], "pro", "readCsv() reads the spreadsheet"),
  t("app", "chat", "Round Table", "Private rooms for people who have the invite.", "A family, a team or a club", "Send", ["Rooms", "A conversation", "Invites"], "nature", "Real rooms need supabase/chat.sql"),
  t("game", "runner", "Hill Hopper", "Run over the hills and jump over everything.", "An endless runner", "Jump", ["Start", "Run", "Score"], "sunny", "FEEL holds speed, gravity and jump"),
  t("game", "bricks", "Brick Garden", "Knock down the wall, brick by brick.", "A paddle and ball game", "Throw the ball", ["Start", "Levels", "Score"], "bold", "FEEL holds the ball, the paddle and the lives"),
  t("game", "stars", "Star Catcher", "Catch the stars, let the rocks go by.", "A catching or dodging game", "Move", ["Start", "Catch", "Score"], "neon", "FEEL holds the speed and the rocks"),
  t("game", "merge", "Merge", "Slide the tiles; two of the same become one.", "A number puzzle", "Slide", ["Board", "Score"], "pastel", "tone() picks the tile colours"),
  t("game", "pairs", "Pairs", "Turn over two cards and find the pairs.", "A memory game", "Turn a card", ["Cards", "Score"], "ocean", "KINDS holds the pictures"),
];
export const templateOf = (id: string | null | undefined) => TEMPLATES.find((x) => x.id === id);
export const KINDS: [Kind, string][] = [["website", "Websites"], ["app", "Apps"], ["game", "Games"]];
