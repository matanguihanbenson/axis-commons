import { type Point } from "../../../src/protocol.js";
import { MARKET } from "../../../src/world/townSquareLayout.js";
import { purpose, type CallView as StreetCall } from "../../../src/world/city/frame.js";

export type Visit = { tile:Point; sprite:string };
export const landmarks: Record<string,[string,string,string]> = {
  fairGate:["Orchard Fair","Explore the fair","The Ferris wheel and carousel are beside the arcade."],
  zooGate:["Canopy Zoo","Visit the habitats","Follow the garden paths and select an animal to watch it."],
  elephant:["Elephant grove","Watch the elephants","The calf follows the adult through the shade."],
  panda:["Bamboo grove","Watch the pandas","The smaller panda has come out to explore."],
  giraffe:["Giraffe lookout","Watch the giraffes","The pair are moving along the tree line."],
  zebra:["Zebra meadow","Watch the zebras","Compare the stripes on the two zebras."],
  flamingo:["Flamingo lagoon","Watch the flamingos","Look for their long legs in the shallows."],
  penguin:["Penguin cove","Watch the penguins","The youngest penguin stays near the water."],
  tower:["Skyview Tower","See the skyline","Use + to return to street level."],
  mall:["Liwasan Mall","Try an outfit","Choose a look for your next walk."],
  cinema:["Star Cinema","Watch a short","A boat slips under the old bridge. A blossom lands on deck."],
  museum:["City Museum","View the collection","The brass sun in the square was cast from a retired train bell."],
  books:["Corner Books","Read a page","A sparrow crossed the city on the roof of the last train."],
  hospital:["General Hospital","Visit emergency reception","Ambulances leave these bays on a call. The emergency team receives patients here."],
  house:["Garden house","Visit the front door","The family keeps its car in a private garage."],
  precinct:["Police precinct","Meet the local patrol","District officers respond to reports from these streets."],
  policeHQ:["City Police","Visit headquarters","Patrol officers cover the district by car and motorcycle."],
  clinic:["Community Clinic","Meet the team","The nurse welcomes arrivals. The doctor and medic work by the entrance."],
  arcade:["Arcade","Play a round","Find the star behind one of three doors."],
  carousel:["Carousel","Light the carousel","The horses are ready for the evening fair."],
  gate:["Lantern Gate","Light the lanterns","Follow the lanterns to the fair."],
  wheel:["Ferris wheel","Take in the view","See the lanterns, carousel and gardens of Orchard Fair."],
  playground:["Playground","Play a round","Find the star behind one of three doors."],
  office:["Harbor Offices","See the skyline","The plaza is just below the west windows."],
  hotel:["Bay Hotel","See the skyline","You can see the railway from the roof."],
  apartment:["Garden Flats","Visit the tailor","Choose an outfit."],
  gazebo:["Island pavilion","Hang lanterns","Lanterns reflect off the inlet."],
  post:["Post office","Read a postcard","Meet me at the pavilion beyond the pink trees."],
  mart:["Corner Mart","Browse produce","Fresh fruit is on sale along Market Street."],
  bakery:["Bakery","Find a snack","Follow the scent of banana cue to Market Street."],
  florist:["Flower shop","Find a bouquet","Find the orchids at the west market."],
  dessert:["Cake shop","Find a sweet drink","Try a melon cooler in the west market."],
  clock:["Plaza clock","Check the time",""],
  parasol:["Terrace","Find a drink","A glass of calamansi juice is waiting by the fountain."],
  bench:["Park bench","Rest","Take a break under the trees. Move to stand up."],
  bridge:["Harbor bridge","Cross the inlet","Follow the waterfront path to the pavilion."],
  boat:["Water taxi","Visit the pier","The pier is on the west bank of the inlet."],
  shelter:["Bus terminal","Check the service",""],
  station:["Rail station","Choose a destination",""],
  train:["City train","Visit the station",""],
  stage:["Bandstand","Start the light show","The string lights glow over the square."],
  fountain:["Liwasan fountain","Make a wish","Your wish ripples across the pool."],
  birds:["Sparrows","Read the plaque","For travelers finding their way home."],
  sun:["Morning sun","Read the plaque","A gift from the railway workers to the people of Liwasan."],
  lamp:["Street lamp","Switch the light",""],
  planter:["Flower box","Water the flowers","The flower box is blooming."],
  tree:["Shade tree","Shake the branches","Leaves flutter over the path."],
  palm:["Palm","Shake the fronds","The fronds catch the sea breeze."],
  pink:["Blossom tree","Shake the branches","Pink petals drift away."],
  flowers:["Flower bed","Water the garden","New buds open in the sunshine."]
};

export function stallAt(p:Point) {
  return MARKET.find(s=>s.x===p.x && s.y===p.y);
}

export function availableStall(position:Point, moving:boolean, requested?:string) {
  if (moving) return;
  const adjacent = (s:Point)=>Math.abs(s.x-position.x)+Math.abs(s.y-position.y)===1;
  return MARKET.find(s=>s.id===requested && adjacent(s)) ?? MARKET.find(adjacent);
}

export function callStatus(c:StreetCall) {
  if (c.stage==="complete") return "Call completed";
  if (c.stage==="unloading") return c.kind==="ambulance" ? "At the hospital" : "At the destination";
  if (c.stage==="leaving") return c.kind==="ambulance" ? "To the hospital" : "In transit";
  const i = {incident:1,waiting:1,responding:2,helping:3}[c.stage];
  return purpose[c.kind][i];
}

export function conversation(role:string, state:string) {
  const greetings:Record<string,string> = {
    nurse:"The clinic is beside the museum. Look for the green cross.",
    doctor:"I’m on duty at the clinic today.", medic:"I take first aid calls from the avenues.",
    police:"A patrol can respond when someone reports a theft.",
    "taxi-driver":"I wait for a fare before pulling over.",
    "bus-driver":"Commuters board at the covered terminal.",
    gardener:"The cherry trees bloom on the island.", postman:"I deliver letters along Station Row.",
    chef:"Try the skewers while they’re hot.", cashier:"Each purchase takes one market ticket.",
    architect:"The four home lots sit at the corners of town.",
    engineer:"The elevated tracks pass over the avenue.",
    "construction-worker":"Pick a house design after you claim your lot.",
    barista:"Take a seat before ordering your coffee.", waiter:"Try a toast with a friend at your table.",
    citizen:"Have you tried the arcade by the plaza?", elder:"The best view is from the tower.",
    shopper:"There are fresh mangoes by the square."
  };
  return greetings[role] ?? role+" · "+state;
}
