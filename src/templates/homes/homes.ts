import type { Home } from "./logic.ts";

// Your homes, newest first. The id becomes the page's address. These are samples.
export const HOMES: Home[] = [
  { id: "porch-house", name: "Porch House", street: "Elm Row 4", area: "Northside", how: "buy", price: 385000, rooms: 4, size: 118, art: "house", text: "A brick house with a deep porch and morning sun in the kitchen.", more: ["Garden on the south side", "New roof", "Room for a bicycle or six"] },
  { id: "top-floor", name: "Top Floor", street: "Canal Street 21", area: "Old Town", how: "rent", price: 1150, rooms: 2, size: 58, art: "flat", text: "Two light rooms above the canal, five floors up with a lift.", more: ["Lift", "Balcony", "Free from the first of the month"] },
  { id: "hill-cabin", name: "Hill Cabin", street: "Ridge Road 9", area: "The Hills", how: "buy", price: 219000, rooms: 2, size: 64, art: "hills", text: "A wooden cabin on a slope, with the whole valley in one window.", more: ["Wood stove", "Its own well", "Twenty minutes to town"] },
  { id: "corner-flat", name: "Corner Flat", street: "Market Square 2", area: "Old Town", how: "buy", price: 264000, rooms: 3, size: 81, art: "flat", text: "Windows on two sides, and the market downstairs on Saturdays.", more: ["Cellar", "Bath and shower"] },
  { id: "garden-house", name: "Garden House", street: "Mill Lane 30", area: "Northside", how: "rent", price: 1690, rooms: 5, size: 132, art: "house", text: "A family house with an old apple tree and a school around the corner.", more: ["Garden", "Garage", "Pets are fine"] },
  { id: "first-studio", name: "First Studio", street: "Station Road 77", area: "Riverside", how: "rent", price: 690, rooms: 1, size: 29, art: "flat", text: "Small, warm and two minutes from the train.", more: ["Kitchen included", "Bicycle room"] },
];
