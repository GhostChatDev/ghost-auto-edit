// The app ideas: the kinds of app most people use every week, grouped by genre. Each idea says what the app is for,
// the one thing a person does most, its screens, what it keeps, and an optional smart touch (an AI helper).
// Pick one in the kit's "Ideas" tab, with `npm run pick`, or let "Surprise me" choose.

export type Idea = {
  id: string; name: string; oneLine: string;
  main: string; // the one action a person does most: it gets the main button
  screens: string[]; // the screens, first one is home
  data: string[]; // what it keeps
  ai?: string; // an optional smart touch
};
export type Genre = { id: string; name: string; emoji: string; why: string; ideas: Idea[] };

const i = (id: string, name: string, oneLine: string, main: string, screens: string[], data: string[], ai?: string): Idea => ({ id, name, oneLine, main, screens, data, ai });

export const GENRES: Genre[] = [
  { id: "productivity", name: "Productivity", emoji: "✅", why: "People open these every day to get things off their mind.", ideas: [
    i("lists", "Lists", "Shopping, packing and to-do lists that tick off with one tap.", "Add an item", ["Lists", "A list", "Search"], ["lists", "items", "done ticks"], "Type “camping weekend” and get a starter packing list."),
    i("habits", "Habit Streaks", "Small daily habits with a streak you don't want to break.", "Tick today", ["Today", "Habit detail", "Calendar"], ["habits", "daily ticks", "streaks"], "Suggests an easier version on days you miss."),
    i("focus", "Focus Timer", "A calm 25-minute timer with breaks and a daily total.", "Start focus", ["Timer", "Today's sessions", "Settings"], ["sessions", "labels"], "Names what you worked on from a one-line note."),
    i("notes", "Quick Notes", "Notes that open instantly, with tags and pins.", "New note", ["All notes", "Note", "Tags"], ["notes", "tags", "pins"], "Turns a messy note into tidy bullet points."),
    i("planner", "Week Planner", "Drag tasks onto the days of this week.", "Add a task", ["This week", "Day", "Someday"], ["tasks", "days"], "Spreads a long task list fairly over the week."),
    i("reminders", "Gentle Reminders", "Reminders that nudge, snooze and repeat.", "Remind me", ["Upcoming", "New reminder", "Done"], ["reminders", "repeat rules"], "Understands “every other Tuesday at 6”."),
  ] },
  { id: "money", name: "Money", emoji: "💰", why: "Everyone wants to know where their money goes.", ideas: [
    i("budget", "Simple Budget", "Set a monthly amount per category and see what's left.", "Add spending", ["This month", "Category", "History"], ["categories", "spending", "monthly limits"], "Spots the category that's running away this month."),
    i("split", "Split Bills", "Share costs with friends and see who owes who.", "Add a cost", ["Groups", "Group", "Settle up"], ["groups", "people", "costs"], "Reads a receipt photo into items to split."),
    i("subscriptions", "Subscription Tracker", "Every subscription, its price and next renewal date.", "Add a subscription", ["All", "Renewing soon", "Yearly total"], ["subscriptions", "prices", "dates"], "Flags ones you haven't mentioned using lately."),
    i("savings", "Savings Goals", "Save for a holiday or a new phone, one jar at a time.", "Add money", ["Jars", "Jar", "History"], ["goals", "deposits"], "Says how much a week reaches the goal on time."),
    i("debts", "Debt Payoff", "List debts and watch the total fall month by month.", "Log a payment", ["Overview", "Debt", "Plan"], ["debts", "payments", "rates"]),
    i("receipts", "Receipt Box", "Photograph receipts and find them again at tax time.", "Snap a receipt", ["Receipts", "Receipt", "Export"], ["receipt photos", "amounts", "shops"], "Reads the shop, date and total from the photo."),
  ] },
  { id: "health", name: "Health", emoji: "🌿", why: "Small daily check-ins people actually keep.", ideas: [
    i("water", "Water Log", "Tap a glass each time you drink, see the day fill up.", "Add a glass", ["Today", "Week", "Goal"], ["glasses", "daily goal"]),
    i("sleep", "Sleep Diary", "Log bed time, wake time and how you feel.", "Log last night", ["Last night", "Trends", "Tips"], ["nights", "ratings"], "Finds what your best nights have in common."),
    i("mood", "Mood Journal", "One tap for today's mood, one line for why.", "How are you?", ["Today", "Calendar", "Patterns"], ["moods", "notes"], "A kind weekly summary of your notes."),
    i("meds", "Medicine Reminders", "Never miss a dose: reminders and a taken-today list.", "Mark as taken", ["Today", "Medicines", "History"], ["medicines", "doses", "times"]),
    i("breathe", "Breathe", "Guided breathing circles for one calm minute.", "Start breathing", ["Pick a pattern", "Breathing", "Streak"], ["sessions"]),
    i("symptoms", "Symptom Notes", "Track symptoms to show the doctor, with dates.", "Add a note", ["Timeline", "Note", "Share summary"], ["symptoms", "severity", "dates"], "Writes a short summary to take to an appointment."),
  ] },
  { id: "fitness", name: "Fitness", emoji: "🏃", why: "Progress you can see keeps people moving.", ideas: [
    i("workouts", "Workout Log", "Sets, reps and weights, with last time's numbers shown.", "Start a workout", ["Today", "Workout", "Exercises", "Progress"], ["workouts", "sets", "exercises"], "Suggests today's weights from your last sessions."),
    i("steps", "Step Goals", "A daily step goal with a streak and a weekly chart.", "Log steps", ["Today", "Week", "Goal"], ["daily steps"]),
    i("runs", "Run Journal", "Distance, time and how it felt, plus your best runs.", "Log a run", ["Runs", "Run", "Records"], ["runs", "distances", "times"]),
    i("stretch", "Stretch Break", "Five-minute stretch routines with a timer per move.", "Start stretching", ["Routines", "Routine player", "Done today"], ["routines", "sessions"]),
    i("plans", "Training Plans", "Week-by-week plans like “couch to 5k”.", "Do today's session", ["My plan", "Session", "Plans"], ["plans", "sessions done"], "Builds a plan from your goal and free days."),
  ] },
  { id: "food", name: "Food & Cooking", emoji: "🍳", why: "Everyone eats three times a day.", ideas: [
    i("recipes", "Recipe Box", "Save recipes with photos, scale servings, cook step by step.", "Add a recipe", ["Recipes", "Recipe", "Cook mode"], ["recipes", "ingredients", "steps"], "Paste any recipe page text and it tidies it into steps."),
    i("mealplan", "Meal Planner", "Plan the week's dinners and get the shopping list.", "Plan a meal", ["This week", "Shopping list", "Favourites"], ["meals", "days", "ingredients"], "Plans a week from what's already in the fridge."),
    i("pantry", "Pantry", "What's in the cupboard and what's running out.", "Add food", ["Pantry", "Running low", "Use soon"], ["foods", "amounts", "use-by dates"], "Suggests a dinner from things about to go off."),
    i("macros", "Food Diary", "Log meals with simple portions, see the day's totals.", "Log a meal", ["Today", "Meal", "Week"], ["meals", "portions"], "Estimates a meal from a short description."),
    i("coffee", "Brew Notes", "Coffee or tea recipes: grams, times, how it tasted.", "Log a brew", ["Brews", "Brew", "Beans"], ["brews", "beans", "ratings"]),
  ] },
  { id: "travel", name: "Travel", emoji: "✈️", why: "Trips are exciting and full of details to keep.", ideas: [
    i("trips", "Trip Planner", "Day-by-day plans, bookings and places in one trip.", "Add to the plan", ["Trips", "Trip", "Day"], ["trips", "days", "bookings", "places"], "Drafts a day plan from a city and your interests."),
    i("packing", "Packing List", "Reusable packing lists by trip type and weather.", "Add an item", ["Trips", "List", "Templates"], ["lists", "items", "templates"], "A starter list from where you're going and for how long."),
    i("travel-journal", "Travel Journal", "A photo and three lines for every day away.", "Write today", ["Journal", "Day", "Map"], ["entries", "photos", "places"]),
    i("phrases", "Phrasebook", "The phrases you need, saved and spoken aloud.", "Find a phrase", ["Saved", "Phrase", "Categories"], ["phrases", "languages"], "Translates a new phrase and keeps it."),
    i("expenses", "Trip Costs", "What the trip costs, in both currencies, split by person.", "Add a cost", ["Trip total", "Cost", "Who owes"], ["costs", "currencies", "people"]),
  ] },
  { id: "learning", name: "Learning", emoji: "📚", why: "People love to feel they're getting better at something.", ideas: [
    i("flashcards", "Flashcards", "Cards that come back right before you'd forget them.", "Study now", ["Decks", "Study", "Deck"], ["decks", "cards", "review dates"], "Makes cards from a paragraph you paste in."),
    i("reading", "Reading Log", "Books you're reading, pages a day, quotes you loved.", "Log pages", ["Shelf", "Book", "Year"], ["books", "pages", "quotes"]),
    i("language", "Word a Day", "One new word a day with an example and a quiz.", "Today's word", ["Today", "Words", "Quiz"], ["words", "quiz scores"], "Writes example sentences at your level."),
    i("courses", "Course Tracker", "Online courses, lessons done and what's next.", "Mark a lesson done", ["Courses", "Course", "This week"], ["courses", "lessons"]),
    i("quiz", "Quiz Maker", "Make quick quizzes and test yourself or friends.", "New quiz", ["Quizzes", "Edit quiz", "Play"], ["quizzes", "questions", "scores"], "Writes questions about any topic you type."),
    i("reader", "Calm Reader", "Read PDFs and articles with notes and highlights.", "Open a document", ["Library", "Reader", "Highlights"], ["documents", "highlights", "notes"], "Explains a highlighted sentence simply."),
  ] },
  { id: "home", name: "Home & Family", emoji: "🏡", why: "A home runs on many small shared jobs.", ideas: [
    i("chores", "Chore Chart", "Share chores, rotate them fairly, tick them off.", "Tick a chore", ["This week", "Chore", "People"], ["chores", "people", "rota"]),
    i("plants", "Plant Care", "When to water each plant, with photos as they grow.", "Water a plant", ["Plants", "Plant", "Today"], ["plants", "watering dates", "photos"], "Names a plant from a photo and suggests its care."),
    i("shopping", "Family Shopping", "One shared list the whole family adds to.", "Add an item", ["List", "Aisles", "History"], ["items", "aisles"]),
    i("bills", "House Bills", "Rent, power, internet: due dates and who paid.", "Mark as paid", ["Due soon", "Bill", "Year"], ["bills", "payments"]),
    i("inventory", "Home Inventory", "What you own, where it is, receipts and warranties.", "Add a thing", ["Rooms", "Thing", "Warranties"], ["things", "rooms", "receipts"]),
    i("maintenance", "Home Upkeep", "Filters, gutters, smoke alarms: what's due when.", "Mark as done", ["Due", "Task", "History"], ["tasks", "intervals"]),
  ] },
  { id: "shopping", name: "Shopping", emoji: "🛍️", why: "Everyone wants a good deal and fewer forgotten things.", ideas: [
    i("wishlist", "Wishlist", "Things you want, with prices and links, shared for gifts.", "Add a wish", ["Wishes", "Wish", "Shared list"], ["wishes", "prices", "links"]),
    i("prices", "Price Watch", "Note a price and see when it drops.", "Add a price", ["Watching", "Item", "Drops"], ["items", "price history"]),
    i("gifts", "Gift Ideas", "Gift ideas per person, all year, so birthdays are easy.", "Add an idea", ["People", "Person", "Upcoming"], ["people", "ideas", "dates"], "Suggests gifts from a few words about the person."),
    i("closet", "Closet", "Photos of your clothes and outfits you like.", "Add an outfit", ["Outfits", "Items", "Plan"], ["clothes", "outfits"], "Puts an outfit together for today's weather."),
    i("loyalty", "Card Wallet", "Loyalty cards as barcodes, always in your pocket.", "Show a card", ["Cards", "Card", "Add"], ["cards", "barcodes"]),
  ] },
  { id: "social", name: "Social & Community", emoji: "💬", why: "People want to stay close to their people.", ideas: [
    i("birthdays", "Birthdays", "Every birthday, a reminder, and gift notes.", "Add a birthday", ["Upcoming", "Person", "Calendar"], ["people", "dates", "notes"], "Drafts a warm message in your style."),
    i("keepintouch", "Keep in Touch", "Gentle nudges to call friends you haven't spoken to.", "Mark as caught up", ["Due", "Friend", "All"], ["friends", "last talked"]),
    i("polls", "Group Polls", "Quick polls for plans: where and when.", "Start a poll", ["Polls", "Poll", "Results"], ["polls", "votes"]),
    i("clubs", "Club Hub", "A book club or team: next meet, who's coming, notes.", "RSVP", ["Next meet", "Members", "Past meets"], ["meets", "members", "notes"]),
    i("guestbook", "Guestbook", "Kind notes from friends at a party or wedding.", "Leave a note", ["Notes", "Write", "Slideshow"], ["notes", "names"]),
  ] },
  { id: "entertainment", name: "Entertainment", emoji: "🎬", why: "Free time is precious: people love to plan it.", ideas: [
    i("watchlist", "Watchlist", "Films and shows to watch, rated when done.", "Add a title", ["To watch", "Watched", "Title"], ["titles", "ratings"], "Picks tonight's film from your list and mood."),
    i("games", "Game Night", "Score keeper for board and card games.", "Add points", ["Games", "Scoreboard", "History"], ["games", "players", "scores"]),
    i("music", "Practice Log", "Music practice minutes, pieces and goals.", "Start practice", ["Today", "Pieces", "Progress"], ["sessions", "pieces"]),
    i("podcasts", "Listening Queue", "Episodes to listen to with notes on the good bits.", "Add an episode", ["Queue", "Episode", "Notes"], ["episodes", "notes"]),
    i("trivia", "Daily Trivia", "Five quick questions a day and a streak.", "Play today", ["Today", "Results", "Streak"], ["answers", "streaks"], "Writes fresh questions on topics you like."),
  ] },
  { id: "creative", name: "Creative", emoji: "🎨", why: "Making things feels good, and needs a place to grow.", ideas: [
    i("daily-journal", "Daily Journal", "A prompt a day and a quiet page to write.", "Write today", ["Today", "Entries", "Prompts"], ["entries", "prompts"], "Asks a thoughtful follow-up to what you wrote."),
    i("moodboard", "Mood Board", "Collect colours and images into boards.", "Add to a board", ["Boards", "Board", "Colours"], ["boards", "images", "colours"], "Pulls a palette from any photo."),
    i("sketch", "Sketch Pad", "A simple drawing pad with layers and colours.", "New sketch", ["Sketches", "Canvas", "Colours"], ["sketches"]),
    i("ideas", "Idea Vault", "Capture ideas fast, grow the good ones later.", "Save an idea", ["Inbox", "Idea", "Growing"], ["ideas", "tags"], "Expands a one-line idea into a first plan."),
    i("writing", "Word Count", "Writing goals, words a day and a streak.", "Log words", ["Today", "Projects", "Streak"], ["projects", "word counts"]),
  ] },
  { id: "work", name: "Work & Career", emoji: "💼", why: "Work tools that are calm and simple win.", ideas: [
    i("timesheet", "Time Tracker", "Start and stop timers per client, weekly totals.", "Start a timer", ["Today", "Clients", "Week"], ["entries", "clients", "rates"]),
    i("invoices", "Invoices", "Make a clean invoice and mark it paid.", "New invoice", ["Invoices", "Invoice", "Clients"], ["invoices", "clients", "items"]),
    i("jobs", "Job Hunt", "Applications, stages and follow-up dates.", "Add an application", ["Board", "Application", "Follow-ups"], ["applications", "stages", "dates"], "Tailors your cover letter to a job ad."),
    i("meetings", "Meeting Notes", "Notes with actions that become a checklist.", "New meeting", ["Meetings", "Meeting", "Actions"], ["meetings", "notes", "actions"], "Pulls the actions out of your notes."),
    i("crm", "Tiny CRM", "Contacts, last talk and next step, for small teams.", "Log a call", ["Pipeline", "Contact", "Today"], ["contacts", "notes", "stages"]),
  ] },
  { id: "kids", name: "Kids & School", emoji: "🧸", why: "Parents need calm tools; kids need fun ones.", ideas: [
    i("homework", "Homework Planner", "Homework by subject and due date, ticked off.", "Add homework", ["Due", "Subjects", "Done"], ["tasks", "subjects", "dates"]),
    i("stars", "Star Chart", "Stars for good habits, with a reward at the end.", "Give a star", ["Chart", "Rewards", "History"], ["children", "stars", "rewards"]),
    i("spelling", "Spelling Practice", "Weekly spelling words read aloud and tested.", "Practise", ["This week", "Test", "Words"], ["words", "scores"]),
    i("stories", "Bedtime Stories", "Short stories to read together, with a sleepy timer.", "Read tonight's story", ["Stories", "Reader", "Favourites"], ["stories", "favourites"], "Writes a story starring your child's toy."),
    i("milestones", "Baby Milestones", "First smile, first steps: dated, with photos.", "Add a moment", ["Timeline", "Moment", "Growth"], ["moments", "photos", "heights"]),
  ] },
  { id: "pets", name: "Pets", emoji: "🐾", why: "Pet owners love to care, and love to share.", ideas: [
    i("petcare", "Pet Care", "Feeding, walks, vet visits and medicine for each pet.", "Log a walk", ["Today", "Pet", "Vet"], ["pets", "walks", "meals", "vet visits"]),
    i("petprofile", "Pet Passport", "Microchip, vaccines and vet details in one card.", "Show the passport", ["Pets", "Passport", "Vaccines"], ["pets", "vaccines", "contacts"]),
    i("training", "Pet Training", "Tricks in progress, daily practice and treats.", "Practise a trick", ["Tricks", "Trick", "Progress"], ["tricks", "sessions"], "Breaks a new trick into small steps."),
    i("petsit", "Pet-sitter Notes", "A care sheet for whoever looks after your pet.", "Share the care sheet", ["Care sheet", "Routine", "Contacts"], ["routines", "contacts"]),
  ] },
  { id: "events", name: "Events", emoji: "🎉", why: "Every party and wedding needs a plan.", ideas: [
    i("party", "Party Planner", "Guests, food and a countdown to the big day.", "Add a guest", ["Overview", "Guests", "Tasks"], ["guests", "tasks", "food"], "Makes a timeline back from the party date."),
    i("countdown", "Countdowns", "Big days counted down on beautiful cards.", "New countdown", ["Countdowns", "Countdown", "Past"], ["events", "dates"]),
    i("seating", "Seating Plan", "Drag guests to tables; see who's not placed.", "Seat a guest", ["Tables", "Guests", "Print"], ["tables", "guests"]),
    i("rsvp", "RSVP", "Send a link, collect yes/no and food choices.", "Send invites", ["Responses", "Guest", "Invite"], ["guests", "answers"]),
  ] },
  { id: "utilities", name: "Everyday Tools", emoji: "🧰", why: "Small tools people reach for every week.", ideas: [
    i("converter", "Unit Converter", "Cups to grams, miles to km, in one box.", "Convert", ["Convert", "Favourites", "Units"], ["favourites"]),
    i("tip", "Tip & Split", "Tip and split a bill in two seconds.", "Split the bill", ["Calculator", "History"], ["recent splits"]),
    i("scanner", "Doc Scanner", "Scan paper to a clean PDF, neatly named.", "Scan", ["Scans", "Scan", "Export"], ["scans"], "Names each scan from what's on the page."),
    i("passwords", "Password Ideas", "Strong, easy-to-type passwords, made on the device.", "Make one", ["Make", "Settings"], ["settings only"]),
    i("parking", "Where I Parked", "One tap to remember where the car is.", "Save my spot", ["Spot", "Map", "History"], ["spots", "photos"]),
    i("counter", "Tally Counter", "Count anything with big buttons and named counters.", "Count", ["Counters", "Counter", "History"], ["counters", "counts"]),
  ] },
];

export const genreOf = (id: string | null | undefined) => GENRES.find((g) => g.id === id) ?? GENRES[0];
export const allIdeas = () => GENRES.flatMap((g) => g.ideas.map((idea) => ({ genre: g, idea })));

// Twists and audiences: mix one into any idea to make it your own (the picker does this for you).
export const TWISTS = [
  "works fully offline", "made for one hand on a phone", "shared live with family", "a cosy, game-like reward for every day",
  "voice first: say it instead of typing", "a home-screen widget shows the one number that matters", "private by design: nothing leaves the phone",
  "a beautiful weekly recap", "photo first: start everything from a picture", "big, simple screens for older people",
  "a gentle smart helper that suggests, never nags", "a print-ready version for the fridge", "dark, quiet and made for night",
  "streaks and badges", "works with a partner or housemate", "made for complete beginners",
];
export const AUDIENCES = [
  "busy parents", "students", "people who work from home", "first-time renters", "retired people", "small business owners",
  "people learning a language", "new pet owners", "shift workers", "teenagers", "couples", "travellers on a budget",
  "people with ADHD who like simple steps", "carers looking after someone", "everyone",
];
