// ---------------------------------------------------------------
// Everything about the creatures and arenas lives in this file.
// To change a card, replace cards/<id>.webp. To change its cutout,
// replace creatures/<id>.webp. Every creature has the same health (MAX_HP),
// whatever HP its card shows.
// power / guard / speed run from 1 to 10.
// hit  = what kind of attack its move is (see COUNTERS)
// dodgeWhy = agile creatures only: how it dodges one attack from a slower rival
// tags = body features other creatures' attacks react to
// homeWhy / moveWhy / bodyWhy = the adaptation behind its strength at home / in its move / in any fight
// map  = where it stands on map.webp, in percent from the left and top
// face = the way the artwork looks: "left" or "right"
// ---------------------------------------------------------------
const MAX_HP = 100;
const CREATURES = [
  {id:"miratosaur", name:"Miratosaur", home:"desert", map:[6,41], power:9, guard:7, speed:4, hit:"water", move:"Hydro-Desert Burst", tags:["wet"], face:"right", traits:["Huge ears shed heat","Sprays a cooling mist from its back"],
   homeWhy:"huge ears shed heat, so it stays cool in hot places", moveWhy:"cooling back-spray doubles as a powerful water jet", bodyWhy:"big sensitive ears pick up every move its rival makes"},
  {id:"kookiki", name:"Kookiki", home:"desert", map:[13,34.5], power:6, guard:4, speed:8, hit:"sand", move:"Haired Foot Strike", tags:["fur","eyes"], face:"left", traits:["Insulated foot pads for hot sand","Long Loop of Henle saves water","Active at night"],
   homeWhy:"insulated foot pads let it fight on scorching ground", moveWhy:"padded feet land quick, sandy kicks", bodyWhy:"long hind legs spring it clear of danger", dodgeWhy:"long hind legs spring it clear of the attack"},
  {id:"fatiti", name:"Fatiti", home:"desert", map:[28.5,40], power:8, guard:7, speed:3, hit:"water", move:"Oasis Pocket Burst", tags:["fur","wet"], face:"right", traits:["Stores water in belly pouches","Large ears release heat"],
   homeWhy:"belly pouches keep it supplied with water in dry heat", moveWhy:"stored water turns into a crashing wave", bodyWhy:"soft, roomy body cushions the blows"},
  {id:"duneward", name:"Duneward", home:"desert", map:[34.5,48.5], power:9, guard:8, speed:4, hit:"trap", move:"Sand Cell Trap", tags:["wet"], face:"left", traits:["Stores water along its whole body","Openings underneath trap insects"],
   homeWhy:"full-body water store keeps it going in dry heat", moveWhy:"insect-trapping openings clamp down on its rival", bodyWhy:"long, low body is hard to knock over"},
  {id:"cactusan", name:"Cactusan", home:"desert", map:[5.5,54], power:9, guard:9, speed:1, hit:"spine", move:"Perimeter Bristle", tags:["plant","rooted","wet"], face:"left", traits:["Spines collect dew","Stores water in its green heart"],
   homeWhy:"dew-collecting spines and stored water beat the heat", moveWhy:"dense spines hit hard and keep rivals off", bodyWhy:"sharp spines make it painful to touch"},
  {id:"anatosaur", name:"Anatosaur", home:"desert", map:[12.5,52], power:6, guard:5, speed:9, hit:"dash", move:"Sand-Runner Assault", tags:["thinskin","fast","eyes"], face:"left", traits:["Smooth bald skin controls heat","Keen eyes","Very fast runner"],
   homeWhy:"smooth bald skin releases heat in hot places", moveWhy:"keen eyes and speed let it land hit after hit", bodyWhy:"very fast legs carry it out of reach", dodgeWhy:"fast running legs carry it clear of the attack"},
  {id:"platyroll", name:"Platyroll", home:"desert", map:[20,52], power:7, guard:7, speed:3, hit:"roll", move:"Shelled Rollout", tags:["armor","lashes"], face:"left", traits:["Jointed armor shell","Rolls into a ball","Long lashes keep sand out"],
   homeWhy:"long lashes and armor shrug off sun and sand", moveWhy:"jointed shell protects it and powers its roll", bodyWhy:"ball shape sends blows glancing off"},
  {id:"minhaha", name:"Minhaha", home:"desert", map:[27.5,54], power:7, guard:6, speed:7, hit:"night", move:"Nocturnal Prowl", tags:["fur","eyes"], face:"left", traits:["Hunts by moonlight","Thick coat","Long Loop of Henle saves water"],
   homeWhy:"long Loop of Henle saves water in dry heat", moveWhy:"night-hunting skill lets it strike unseen", bodyWhy:"thick coat softens the blows"},
  {id:"dobingocat", name:"Dobingo Cat", home:"desert", map:[9.5,65.5], power:7, guard:7, speed:7, hit:"sand", move:"Dune Shovel", tags:["eyes"], face:"right", traits:["Curved claws dig like shovels","Wide field of view","Ears radiate heat"],
   homeWhy:"wide ears radiate heat in hot places", moveWhy:"shovel-like claws fling sand with force", bodyWhy:"wide field of view catches attacks from the side"},
  {id:"sassyslath", name:"Sassy Slath", home:"desert", map:[19,64.5], power:7, guard:6, speed:6, hit:"bite", move:"Poisonous Fangs", tags:["armor","camo"], face:"left", traits:["Venom-injecting fangs","Thick skin armor","Sandy camouflage"],
   homeWhy:"sandy camouflage and thick skin suit hot, open land", moveWhy:"venomous fangs weaken its rival with each bite", bodyWhy:"thick skin armor soaks up damage"},
  {id:"liatosaur", name:"Liatosaur", home:"savanna", map:[42,48], power:9, guard:7, speed:7, hit:"punch", move:"Kangaroo Knockout", tags:["eyes"], face:"right", traits:["Boxing-glove forelimbs","One giant watchful eye"],
   homeWhy:"open-plains vigilance pays off on hot, open land", moveWhy:"boxing-glove forelimbs deliver knockout punches", bodyWhy:"giant watchful eye sees every attack coming"},
  {id:"kookoodo", name:"Kookoodo", home:"savanna", map:[54,48], power:8, guard:5, speed:7, hit:"stab", move:"Subsurface Probe", tags:["camo","light"], face:"left", traits:["Long beak reaches underground water","Tall cooling legs","Grass-colored feathers"],
   homeWhy:"tall legs keep its body cool above hot ground", moveWhy:"long probing beak strikes from a safe distance", bodyWhy:"tall legs let it step back from danger", dodgeWhy:"tall legs step it clear of the attack"},
  {id:"chromakeko", name:"Chromakeko", home:"rainforest", map:[72,40], power:5, guard:5, speed:8, hit:"water", move:"Aqua Tackle", tags:["camo","light","swims"], face:"left", traits:["Color-changing skin","Gliding wings","Sticky feet"],
   homeWhy:"sticky feet grip wet leaves and roots", moveWhy:"gliding wings let it strike from above", bodyWhy:"color-changing skin makes it hard to target", dodgeWhy:"gliding wings lift it clear of the attack"},
  {id:"bluffy", name:"Bluffy", home:"rainforest", map:[80.5,44.5], power:8, guard:5, speed:7, hit:"claw", move:"Mud-Claw Strike", tags:["fur"], face:"left", traits:["Strong climbing claws","Oil-coated waterproof fur","Large ears"],
   homeWhy:"oil-coated fur sheds water in wet places", moveWhy:"strong climbing claws cut deep", bodyWhy:"large ears hear attacks coming"},
  {id:"bikiki", name:"Bikiki", home:"rainforest", map:[66,61], power:5, guard:6, speed:8, hit:"swing", move:"Prehensile Tail Swing", tags:["fur","fast"], face:"left", traits:["Prehensile tail","Protective coated fur","Lives in big troops"],
   homeWhy:"prehensile tail lets it swing through the branches", moveWhy:"gripping tail powers fast, swinging strikes", bodyWhy:"strong grip and balance help it dodge", dodgeWhy:"prehensile tail swings it clear of the attack"},
  {id:"branchill", name:"Branchill", home:"rainforest", map:[72.5,63], power:7, guard:7, speed:6, hit:"swing", move:"Long-Arm Cartwheel", tags:["camo"], face:"left", traits:["Long climbing arms","Spots that blend in","Strong balancing tail"],
   homeWhy:"long climbing arms rule the branches", moveWhy:"long arms hit from farther away", bodyWhy:"balancing tail keeps it on its feet"},
  {id:"sayakofish", name:"Sayakofish", home:"rainforest", map:[76,75], power:7, guard:4, speed:8, hit:"electric", move:"Electrical Teeth", tags:["fish","wet","camo","eyes","swims"], face:"left", traits:["Teeth that shock prey","Big eyes for dim water","Mottled camouflage"],
   homeWhy:"maneuverable tail weaves through tangled water", moveWhy:"electrical teeth stun its rival", bodyWhy:"big eyes track every movement", dodgeWhy:"maneuverable tail darts it clear of the attack"},
  {id:"pouchawk", name:"Pouchawk", home:"rainforest", map:[86.5,61], power:7, guard:6, speed:7, hit:"throw", move:"Pouch Beak Barrage", tags:["eyes","light"], face:"right", traits:["Pouch beak stores food","Strong night vision","Gripping claws"],
   homeWhy:"gripping claws hold firm on wet branches", moveWhy:"pouch beak holds plenty of ammunition", bodyWhy:"sharp eyes pick out the perfect target", dodgeWhy:"feathered wings lift it clear of the attack"},
  {id:"deansfrog", name:"Dean's Frog", home:"rainforest", map:[79.5,63], power:7, guard:7, speed:6, hit:"toxin", move:"Slimy Poison Slam", tags:["toxic","camo","wet","swims"], face:"right", traits:["Toxic, slimy skin","Wide webbed feet","Leaf-litter camouflage"],
   homeWhy:"webbed feet and moist skin thrive in wet places", moveWhy:"toxic skin poisons its rival on contact", bodyWhy:"slimy skin makes it hard to hold"},
  {id:"verdospin", name:"Verdospin", home:"boreal", map:[85.5,11.5], power:8, guard:8, speed:2, hit:"wind", move:"Verdant Cyclone", tags:["plant","rooted"], face:"left", traits:["Broad leaves catch the wind","Spins up powerful gusts"],
   homeWhy:"flexible leaves ride out cold winds", moveWhy:"broad leaves whip up powerful gusts", bodyWhy:"spinning leaves push attackers away"},
  {id:"ponpon", name:"Pon-Pon", home:"arctic", map:[69.5,9], power:7, guard:8, speed:3, hit:"ice", move:"Frost Puff Nudge", tags:["fur","thickfur"], face:"right", traits:["Air-trapping thick fur","Rolls through deep snow"],
   homeWhy:"air-trapping fur keeps it warm in the cold", moveWhy:"rolling body builds up crushing momentum", bodyWhy:"thick fur cushions the blows"},
  {id:"albert", name:"Albert", home:"tundra", map:[47,16], power:8, guard:7, speed:5, hit:"ram", move:"Goat Horn Charge", tags:["thinskin"], face:"left", traits:["Curved ramming horns","Hooves like snowshoes","Cold-proof salamander body"],
   homeWhy:"salamander-like body stays active in deep cold", moveWhy:"curved horns ram with huge force", bodyWhy:"wide, sturdy hooves keep it steady"},
  {id:"frostraig", name:"Frostraig", home:"tundra", map:[56.5,25], power:7, guard:7, speed:3, hit:"ram", move:"Antler Upheaval", tags:["fur","thickfur","lashes"], face:"right", traits:["Strong single antler","Dense layered fur","Tiny ears and eyes"],
   homeWhy:"dense layered fur locks in heat", moveWhy:"strong antler upheaves its rival", bodyWhy:"dense layered fur softens the blows"},
  {id:"presprincess", name:"Pres (Princess)", home:"tundra", map:[64.5,21.5], power:7, guard:5, speed:7, hit:"ice", move:"Aurora Pounce", tags:["fur","thickfur","camo","fast"], face:"right", traits:["Double-jointed for speed","White fur blends with snow","Sees well in the dark"],
   homeWhy:"dense white fur keeps it warm and hidden in snow", moveWhy:"double-jointed limbs make its pounce hard to avoid", bodyWhy:"strong eyesight helps it time each strike", dodgeWhy:"double-jointed limbs twist it clear of the attack"},
  {id:"skillet", name:"Skillet", home:"mangrove", map:[41,72], power:7, guard:5, speed:8, hit:"bite", move:"Root Ambush", tags:["camo","thinskin","wet","swims"], face:"left", traits:["Breathes through lungs and skin","Hides among roots","Climbing claws"],
   homeWhy:"skin-and-lung breathing suits life between water and land", moveWhy:"small body hides until the perfect moment to bite", bodyWhy:"climbing claws keep a firm grip"},
  {id:"grory", name:"Grory", home:"mangrove", map:[60,72], power:7, guard:9, speed:1, hit:"root", move:"Stilt Root Surge", tags:["plant","rooted","swims"], face:"left", traits:["Stilt roots grip the mud","Leaves secrete salt","Floating seeds"],
   homeWhy:"stilt roots anchor it in soft, wet mud", moveWhy:"stilt roots burst up beneath its rival", bodyWhy:"many stilt roots make it hard to topple"},
  {id:"luminox", name:"Luminox", home:"marine", map:[63,86], power:9, guard:8, speed:3, hit:"flash", move:"Bioluminescent Flash", tags:["fish","wet","inflate","swims"], face:"left", traits:["Inflates to look huge","Glowing lure","Rows of replaceable teeth"],
   homeWhy:"fins and lure are made for the deep", moveWhy:"glowing lure stuns its rival with light", bodyWhy:"inflated body makes it look too big to bite"}
];

CREATURES.forEach(c => c.hp = MAX_HP);

const ARENAS = [
  {id:"desert", name:"Desert", region:"Saharune", group:"hot"}, {id:"savanna", name:"Savanna", region:"Golden Plains", group:"hot"},
  {id:"rainforest", name:"Rainforest", region:"Emerald Basin", group:"wet"}, {id:"mangrove", name:"Mangrove", region:"Brackmire", group:"wet"},
  {id:"boreal", name:"Boreal forest", region:"Northpine", group:"cold"}, {id:"tundra", name:"Tundra", region:"Frostpeak", group:"cold"},
  {id:"arctic", name:"Arctic", region:"Frostpeak", group:"cold"}, {id:"marine", name:"Marine", region:"Azure Expanse", group:"sea"}
];

// [attack kind, target feature, strength, sentence]   {a} attacks, {d} defends
const COUNTERS = [
  ["electric","wet",1.3,"{a}'s electric teeth shock {d}'s water-filled body"],
  ["water","plant",.75,"{d} simply drinks up {a}'s water"],
  ["claw","plant",1.2,"{a}'s claws shred {d}'s leaves"],
  ["claw","armor",.75,"{d}'s tough hide turns {a}'s claws aside"],
  ["punch","armor",.8,"{d}'s tough hide soaks up {a}'s punches"],
  ["punch","fur",.88,"{d}'s fur cushions {a}'s punches"],
  ["stab","armor",.75,"{a}'s beak can't pierce {d}'s tough hide"],
  ["stab","rooted",1.2,"{d} is rooted, so {a}'s beak never misses"],
  ["bite","armor",.8,"{d}'s tough hide blunts {a}'s teeth"],
  ["bite","toxic",.75,"{d}'s toxic skin spoils {a}'s bite"],
  ["bite","thinskin",1.2,"{a}'s teeth sink into {d}'s thin skin"],
  ["electric","rooted",.8,"{d}'s roots carry {a}'s shock into the ground"],
  ["spine","inflate",1.3,"{a}'s spines pop {d}'s inflated body"],
  ["spine","armor",.78,"{a}'s spines bounce off {d}'s tough hide"],
  ["spine","thinskin",1.2,"{a}'s spines pierce {d}'s thin skin"],
  ["sand","lashes",.75,"{d}'s shielded eyes ignore {a}'s sand"],
  ["sand","eyes",1.2,"{a}'s sand blinds {d}'s wide eyes"],
  ["sand","rooted",.85,"{d} has no eyes for {a}'s sand to blind"],
  ["night","eyes",.82,"{d}'s sharp eyes spot {a} in the dark"],
  ["night","rooted",1.2,"{d} can't step away from {a}'s ambush"],
  ["ice","thickfur",.75,"{d}'s thick fur shrugs off {a}'s cold"],
  ["ice","plant",1.2,"{a}'s frost freezes {d}'s leaves"],
  ["ice","thinskin",1.15,"{a}'s frost bites {d}'s thin skin"],
  ["wind","light",1.25,"{a}'s cyclone tosses lightweight {d} around"],
  ["wind","rooted",.8,"{d}'s roots hold firm against {a}'s wind"],
  ["roll","rooted",.85,"{d}'s roots stop {a}'s roll"],
  ["roll","light",1.2,"{a} bowls lightweight {d} over"],
  ["ram","inflate",.8,"{a}'s charge bounces off inflated {d}"],
  ["ram","rooted",1.2,"{d} can't dodge {a}'s charge"],
  ["ram","armor",1.15,"{a}'s charge cracks right through {d}'s guard"],
  ["dash","rooted",1.2,"{a} runs circles around rooted {d}"],
  ["dash","armor",.8,"{a}'s quick hits barely dent {d}'s tough hide"],
  ["trap","light",.8,"{d} lifts off before {a}'s trap shuts"],
  ["trap","rooted",.85,"{d}'s roots jam {a}'s trap"],
  ["trap","thinskin",1.2,"{a}'s trap clamps onto {d}'s thin skin"],
  ["root","fast",.8,"{d} is too quick for {a}'s roots"],
  ["root","armor",1.15,"{a}'s roots flip heavy {d} over"],
  ["root","light",.85,"{d} flutters above {a}'s roots"],
  ["swing","rooted",1.15,"{d} can't duck {a}'s swing"],
  ["swing","armor",.8,"{a}'s swing glances off {d}'s tough hide"],
  ["throw","armor",.8,"{a}'s berries splat harmlessly on {d}'s tough hide"],
  ["throw","eyes",1.15,"{a}'s berries splatter {d}'s big eyes"],
  ["toxin","thinskin",1.2,"{a}'s poison soaks through {d}'s thin skin"],
  ["toxin","thickfur",.82,"{d}'s thick fur keeps {a}'s poison off its skin"],
  ["flash","eyes",1.25,"{a}'s light dazzles {d}'s sensitive eyes"],
  ["flash","plant",.75,"{d} turns {a}'s light into food"]
];
