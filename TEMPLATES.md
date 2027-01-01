# The templates

27 finished projects. Everything in them works. Try one: `npm run dev`, then `/#/kit`. Start one:

```bash
npm run new -- --template cafe --name "My Café" --style warm
```

It copies the template into `src/app/`, which is yours to change, and writes the name, colours, icons and PRODUCT.md. Leave out `--style` to get the look in the picture. Every template works in all 12 styles.

## Websites

### Morning Tide (`cafe`)

<img src="src/kit/shots/cafe.webp" alt="Morning Tide" width="480">

**For:** A café, restaurant or bakery. Breakfast, bread and coffee by the harbour.

- **Has:** First screen, Menu, Story, Hours, Booking form
- **Main action:** Book a table
- **Change first:** FOOD, DRINKS and HOURS are plain lists
- **In the picture:** Warm Editorial (`warm`)

### Ines Moreau (`portfolio`)

<img src="src/kit/shots/portfolio.webp" alt="Ines Moreau" width="480">

**For:** An artist, photographer or designer. Posters, maps and books in a few flat colours.

- **Has:** Work, A page for each piece, Contact form
- **Main action:** Write to me
- **Change first:** Add a piece to WORK and its page appears
- **In the picture:** Playful Pastel (`pastel`)

### Lamp & Loaf (`shop`)

<img src="src/kit/shots/shop.webp" alt="Lamp & Loaf" width="480">

**For:** A small shop. A few good things for the house.

- **Has:** First screen, Products, Basket, Order by email, Pay with a card (PAY.md)
- **Main action:** Add to basket
- **Change first:** What you sell is in things.ts
- **In the picture:** Earthy Calm (`nature`)

### Lowlight (`event`)

<img src="src/kit/shots/event.webp" alt="Lowlight" width="480">

**For:** A festival, conference or party. Three nights of small, loud music.

- **Has:** Poster, Programme by day, Tickets, Questions
- **Main action:** Get tickets
- **Change first:** DAYS holds the programme, TICKETS your ticket link
- **In the picture:** Bold Brutalist (`bold`)

### Hobb & Daughter (`service`)

<img src="src/kit/shots/service.webp" alt="Hobb & Daughter" width="480">

**For:** A local business: plumber, cleaner, salon. Leaks, boilers and bathrooms, with a price before we start.

- **Has:** First screen, Prices, How it works, Questions, Price request
- **Main action:** Call
- **Change first:** PHONE and EMAIL are at the top
- **In the picture:** Fresh Ocean (`ocean`)

### Potluck (`launch`)

<img src="src/kit/shots/launch.webp" alt="Potluck" width="480">

**For:** The page for an app or a product. One shared list for dinners with friends.

- **Has:** First screen, What it does, Price, Questions
- **Main action:** Get the app
- **Change first:** GET is the address of your store or sign-up
- **In the picture:** Sunny Kids (`sunny`)

### Slow Weekend (`blog`)

<img src="src/kit/shots/blog.webp" alt="Slow Weekend" width="480">

**For:** A blog or magazine. Small things worth doing, in short pieces.

- **Has:** Newest piece, Earlier pieces, A page for each piece
- **Main action:** Read
- **Change first:** Add to POSTS, newest first
- **In the picture:** Luxe Mono (`luxe`)

### Kettle help (`docs`)

<img src="src/kit/shots/docs.webp" alt="Kettle help" width="480">

**For:** Help pages or a handbook. How to use Kettle, from the first page to publishing.

- **Has:** Pages list, Commands with Copy, Next page
- **Main action:** Start in five minutes
- **Change first:** Each entry in DOCS is a page
- **In the picture:** Clean Minimal (`clean`)

### Olive Yard (`restaurant`)

<img src="src/kit/shots/restaurant.webp" alt="Olive Yard" width="480">

**For:** A restaurant that takes bookings. Plates to share, cooked over a fire.

- **Has:** First screen, Menu, Find us, Table request
- **Main action:** Ask for a table
- **Change first:** MENU is in index.tsx, opening times in logic.ts
- **In the picture:** Luxe Mono (`luxe`)

### Key & Porch (`homes`)

<img src="src/kit/shots/homes.webp" alt="Key & Porch" width="480">

**For:** Real estate, holiday homes, cars. Homes to buy and to rent, with every price in plain sight.

- **Has:** Search with filters, A page for each home, Selling
- **Main action:** Ask for a visit
- **Change first:** Add a home to homes.ts and its page appears
- **In the picture:** Fresh Ocean (`ocean`)

### Iron & Oak (`gym`)

<img src="src/kit/shots/gym.webp" alt="Iron & Oak" width="480">

**For:** A gym, dance or yoga studio. Small classes, good coaches and no mirrors to be afraid of.

- **Has:** The week's classes, Prices, First visit
- **Main action:** First visit
- **Change first:** CLASSES holds the week
- **In the picture:** Bold Brutalist (`bold`)

## Apps

### Lists (`lists`)

<img src="src/kit/shots/lists.webp" alt="Lists" width="480">

**For:** Any kind of checklist. Shopping, packing and to-do lists that tick off with one tap.

- **Has:** Lists, A list, Search
- **Main action:** Add an item
- **Change first:** The rules are in logic.ts
- **In the picture:** Warm Editorial (`warm`)

### Simple Budget (`budget`)

<img src="src/kit/shots/budget.webp" alt="Simple Budget" width="480">

**For:** Money for a person or a household. Set an amount for each group and see what's left.

- **Has:** This month, All spending, Limits
- **Main action:** Add spending
- **Change first:** START holds the first groups and limits
- **In the picture:** Pro Dashboard (`pro`)

### Small Habits (`habits`)

<img src="src/kit/shots/habits.webp" alt="Small Habits" width="480">

**For:** Anything done daily. Small daily habits, and a week you can fill in.

- **Has:** Today, This week
- **Main action:** Tick today
- **Change first:** MAX is how many habits fit
- **In the picture:** Earthy Calm (`nature`)

### One Thing (`focus`)

<img src="src/kit/shots/focus.webp" alt="One Thing" width="480">

**For:** A work or study timer. One thing at a time, for a set time.

- **Has:** Timer, This week
- **Main action:** Start
- **Change first:** The minutes are in index.tsx
- **In the picture:** Retro Terminal (`retro`)

### Quick Notes (`notes`)

<img src="src/kit/shots/notes.webp" alt="Quick Notes" width="480">

**For:** Notes, a diary, ideas. Notes that open at once and save as you type.

- **Has:** Notes, A note
- **Main action:** New note
- **Change first:** The first line is the title
- **In the picture:** Clean Minimal (`clean`)

### Recipe Box (`recipes`)

<img src="src/kit/shots/recipes.webp" alt="Recipe Box" width="480">

**For:** Recipes, or any steps to follow. Your recipes, for as many people as are coming.

- **Has:** Recipes, A recipe, Cook mode
- **Main action:** Add a recipe
- **Change first:** scale() changes the amounts
- **In the picture:** Warm Editorial (`warm`)

### Card Box (`learn`)

<img src="src/kit/shots/learn.webp" alt="Card Box" width="480">

**For:** Languages, exams, names. Flash cards that come back just before you'd forget them.

- **Has:** Practise, Cards
- **Main action:** Practise
- **Change first:** WAIT is how many days a card rests
- **In the picture:** Sunny Kids (`sunny`)

### Week Plan (`planner`)

<img src="src/kit/shots/planner.webp" alt="Week Plan" width="480">

**For:** Tasks for a week. Seven days and a place for later.

- **Has:** This week, Someday
- **Main action:** Add a task
- **Change first:** late() finds what was left behind
- **In the picture:** Soft Glass (`glass`)

### Fair Hour (`booking`)

<img src="src/kit/shots/booking.webp" alt="Fair Hour" width="480">

**For:** A salon, coach, repair shop or practice. An appointment book that never gives a time twice.

- **Has:** Welcome steps, Calendar, Services, Opening hours, Reminders
- **Main action:** Book someone in
- **Change first:** START holds the first services and hours
- **In the picture:** Playful Pastel (`pastel`)

### Clear Numbers (`dashboard`)

<img src="src/kit/shots/dashboard.webp" alt="Clear Numbers" width="480">

**For:** Sales, hours, distance, anything you count. Your own numbers, and how they're going.

- **Has:** Overview, Charts, All numbers, Spreadsheet import
- **Main action:** Add a number
- **Change first:** readCsv() reads the spreadsheet
- **In the picture:** Pro Dashboard (`pro`)

### Round Table (`chat`)

<img src="src/kit/shots/chat.webp" alt="Round Table" width="480">

**For:** A family, a team or a club. Private rooms for people who have the invite.

- **Has:** Rooms, A conversation, Invites
- **Main action:** Send
- **Change first:** Real rooms need supabase/chat.sql
- **In the picture:** Earthy Calm (`nature`)

## Games

### Hill Hopper (`runner`)

<img src="src/kit/shots/runner.webp" alt="Hill Hopper" width="480">

**For:** An endless runner. Run over the hills and jump over everything.

- **Has:** Start, Run, Score
- **Main action:** Jump
- **Change first:** FEEL holds speed, gravity and jump
- **In the picture:** Sunny Kids (`sunny`)

### Brick Garden (`bricks`)

<img src="src/kit/shots/bricks.webp" alt="Brick Garden" width="480">

**For:** A paddle and ball game. Knock down the wall, brick by brick.

- **Has:** Start, Levels, Score
- **Main action:** Throw the ball
- **Change first:** FEEL holds the ball, the paddle and the lives
- **In the picture:** Bold Brutalist (`bold`)

### Star Catcher (`stars`)

<img src="src/kit/shots/stars.webp" alt="Star Catcher" width="480">

**For:** A catching or dodging game. Catch the stars, let the rocks go by.

- **Has:** Start, Catch, Score
- **Main action:** Move
- **Change first:** FEEL holds the speed and the rocks
- **In the picture:** Midnight Neon (`neon`)

### Merge (`merge`)

<img src="src/kit/shots/merge.webp" alt="Merge" width="480">

**For:** A number puzzle. Slide the tiles; two of the same become one.

- **Has:** Board, Score
- **Main action:** Slide
- **Change first:** tone() picks the tile colours
- **In the picture:** Playful Pastel (`pastel`)

### Pairs (`pairs`)

<img src="src/kit/shots/pairs.webp" alt="Pairs" width="480">

**For:** A memory game. Turn over two cards and find the pairs.

- **Has:** Cards, Score
- **Main action:** Turn a card
- **Change first:** KINDS holds the pictures
- **In the picture:** Fresh Ocean (`ocean`)

## Make your own

Put a folder in `src/templates/<id>/` with an `index.tsx` (and `logic.ts` for the rules), and add a line to `src/catalog/templates.ts`. Then `npm test`, `npm run build`, `npm run shots -- --only <id>` and `npm run -s templates > TEMPLATES.md`.
