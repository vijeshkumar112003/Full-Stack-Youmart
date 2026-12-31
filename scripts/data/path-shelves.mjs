// Shelves for the "sub categories" delivery (37 Target Names, 2026-12-31).
// Its Target Names catch many other things ("Dishwashers" = detergents, "Rain Covers" = motorcycle
// covers, "Glitter" = eyeshadow), while its Amazon paths are reliable. So each product is placed by
// its PATH: first the paths that belong to the name itself (OWN), then the shelf for the path.
// Items with no shelf in the app (medicine, medical devices) are skipped, never put on a wrong one.

const AG = 'Agri and Gardening';
const TOOL = `${AG} › Gardening Tools`;
const AC = 'Arts and Crafts';
const AF = 'Artificial Flowers and Plants';
const AUTO = 'Auto Accessories';
const BB = 'Baby Care';
const BATH = 'Bath Fittings';
const CL = 'Cleaning Products';
const COS = 'Cosmetics';
const EL = 'Electronics';
const LT = 'Electrical and Lights';
const FU = 'Furniture';
const FJ = 'Fashion Jewellery';
const GF = 'Gifts & Frames';
const HW = 'Hardwares';
const HA = 'Home Appliances';
const HF = 'Home Furnishing';
const KW = 'Kitchenware';
const PD = 'Party Decorations';
const PET = 'Pet Supplies';
const SP = 'Sports & Fitness';
const ST = 'Stationary';
const CLO = 'Clothing';
const TL = 'Tools';
const TG = 'Toys & Games';
const TR = 'Travel & Accessories';
const WA = 'Wall Clock & Watches';
const RE = 'Religion';
const SKIP = false;
// Names the menu has in more than one place: filed once, listed on every one.
const KITCHEN_ORG = [
  `${KW} › Kitchen Organizers › Kitchen Organizers`,
  [`${KW} › Plastic Household › Kitchen Organizers`],
];
const ART_SUPPLIES = [
  `${ST} › Art Supplies › Art Supplies`,
  [`${AC} › Art Supplies › Art Supplies`, `${ST} › School Supplies › Art Supplies`],
];

/**
 * Paths, or title words (except on the `away` paths), that really are the Target Name: these
 * products stay on it.
 */
const OWN = {
  Anklets: { path: 'anklets', title: 'anklet|payal|pajeb' },
  'Maang Tikka': { path: 'maang tikkas|women > jewelry sets', title: 'tikka|matha ?patti|passa' },
  Brooches: { path: 'brooches|lapel pins', title: 'brooch|lapel' },
  Kamarband: {
    path: 'belly chains',
    title: 'kamar|waist chain|belly chain|hip chain|waist ?band|vaddanam|chain belt|body chain',
  },
  'Jewellery Sets': { path: 'jewell?e?ry sets' },
  'Bridal Jewellery': { path: 'jewelry sets', title: 'bridal' },
  'Kids Jewellery': {
    path: '^jewellery > (girls|boys) > (?!hair accessories|brooches)|dress-up accessories > (jewellery|makeup & jewelry)',
    title: '\\b(kids?|girls?|baby|child|children|toddler|cartoon|princess)\\b',
    away: 'hair|brooches|watches|craft|costume|make-?up|gps|storage',
  },
  Charms: { path: 'jewellery-making > charms|beads & charms|bead charms' },
  Sequins: { path: 'embellishments > sequins' },
  Glitter: { path: 'craft materials > glitter|decorations > glitter' },
  Quilling: { path: 'quilling', title: 'quilling' },
  Scrapbooking: { path: 'scrapbooking', title: 'scrapbook' },
  'Kids Art & Craft': {
    path: 'arts & crafts > craft kits|painting materials > kits|diamond painting|fabric decorating|arts & crafts > (mosaics|craft|$)|art & craft supplies > pom|> paper craft$',
  },
  'Art Supplies': {
    path: 'art sets|painting materials > kits|art blenders|painting supply sets|craft materials > art & craft supplies$|art & craft supplies > cases|craft materials > drawing materials$|painting materials$|technical drawing',
  },
  'Artificial Grass': {
    path: 'artificial grass',
    title: 'grass|turf|lawn mat|green wall|hedge|boxwood',
    away: 'football|> vases|plant stands|golf|potty|dried|scissors|aquarium|aquatics',
  },
  'Artificial Plant Pots': {
    path: 'artificial (plants|flowers|trees|mixed|shrubs)|dried',
    title: 'artificial',
  },
  Irons: {
    path: 'ironing > irons, steamers & accessories(?! > lint)|ironing accessories|ironing boards',
    title: 'ironing|steam iron|iron press|dry iron|iron box',
  },
  Refrigerators: { path: 'refrigerator' },
  'Room Heaters': { path: 'room heaters|heater parts', title: 'room heater' },
  'Sewing Machines': {
    path: 'sewing & embroidery machines|sewing > sewing machines',
    title:
      '(mini|electric|portable|handheld|hand) .*sewing machine(?!.*(needle|bobbin|thread|oil))',
    away: 'toys|pretend',
  },
  Chimneys: {
    path: 'range hood',
    title:
      '(kitchen|auto ?clean|electric) chimney(?!.*(cleaner|spray))|chimney (pipe|filter|cover|cowl|cap|duct|hose|motor|light|bulb|switch|pcb|board)|duct pipe',
  },
  Dishwashers: {
    path: 'large appliances > (dishwashers|parts & accessories$)|dishwashing equipment > dishwashers',
    title: 'dishwasher.*\\b(cover|stand)|\\b(cover|stand)\\b.*dishwasher',
    away: 'detergents|cleaners|dishwashing supplies|kitchen appliances',
  },
  'Rain Covers': {
    path: 'bag accessories > bag covers|rain & wind covers|camera rain covers',
    title:
      '(bag|backpack|luggage|trolley|pram|stroller)s? .*(rain|dust).*cover|rain cover for (bag|backpack|luggage|stroller|pram)',
    away: 'rainwear|backpacks|motorcycle|suitcases|luggage accessories',
  },
  'Plastic Furniture': {
    path: 'collapsible wardrobe|plastic furniture',
    title: 'plastic (furniture|almirah|cupboard)',
  },
  Aprons: { path: 'aprons', title: 'apron' },
  'Home Furnishing Sets': {
    path: 'diwan cover sets|linen sets|towel sets',
    title: 'diwan set|furnishing set',
  },
  'Baby Cots & Cradles': {
    path: 'infant & toddler beds|carry cots|nursery > furniture > hammocks|car(e|s) & |baby toys > stroller',
    title:
      '\\b(cot|crib|cradle|bassinet|jhula|ghodiyu)\\b(?!.*(sheet|protector|bedding set|mobile))',
  },
  'Baby Monitors': { path: 'baby monitors', title: 'baby monitor' },
  'Return Gifts': {
    path: 'favou?rs|kaleidoscopes|decorative (bowls|boxes)|coin purses|potlis',
    title: 'return gift',
  },
  'Decorative Showpieces': {
    path: 'decorative accessories|idols|figurines|sculptures|wind chimes|fountains|decorative (bowls|boxes)|signs & plaques|home & décor$',
    title: 'showpiece|show piece|statue|figurine|sculpture|idol',
  },
  'Soft Toys': {
    path: 'soft toys|soft dolls|puppets',
    title: 'soft toy|stuffed|plush(?!.*(dog|cat|pet))',
    away: 'pet supplies|toy guns|jewellery|diaries|keyrings',
  },
  'Pet Clothing': {
    path: 'dogs > apparel|cats > apparel',
    title: '(dog|cat|puppy|pet) .*(coat|sweater|shirt|dress|jacket|costume|hoodie|clothes)',
  },
  'Pet Training': {
    path: 'training & behaviour|training pads|training trays|housebreaking$|potty training$',
    title: 'training',
    away: 'treats|> toys|> collars >|> collars$|> harnesses|leashes > (basic|retractable)|muzzles|feeding|birdcage|disc sports',
  },
  'Pet Waste Bags': {
    path: 'pooper|litter',
    title: '\\b(dog|pet|cat|puppy)\\b.*(poop|waste|litter)|poop bag',
  },
  Clamps: {
    path: 'workholding devices|clamps(?!.*camera)|connectors > clamp|clamp holders',
    title: '\\b(hose|pipe|c|g|f|wood|bar|spring|toggle|u|band) ?-?clamps?\\b',
  },
  'Musical Toys': {
    path: 'sound toys|musical toy|phones & mobile phones|plush interactive|electronic pets',
    title: 'music|piano|drum|guitar|xylophone|singing|sound|rattle',
  },
};

/** [path, shelf, [also listed on], not when the title has...] in order: the first match wins. */
const SHELVES = [
  // --- no home in the app
  ['egg handling', ...KITCHEN_ORG],
  ['exam gloves', `${CL} › Home Cleaning Sets › Cleaning Gloves`],
  ['livestock equipment', `${HW} › Ropes & Chains › Chains`],
  ['livestock fencing', `${HW} › Building Hardware`],
  [
    'diet & nutrition|allergy|homeopath|pregnancy|healing crystals|fetal monitors|oximeters|health monitors|child care > thermometers|health care > thermometers|clinical laboratory|breast petals|underpads|ankle braces|capacitors|coins & bars|waxing|razors',
    SKIP,
  ],
  // --- gardening
  ['gardening scissors|loppers', `${TOOL} › Pruners/Secateurs`, ['Tools › Gardening Tools']],
  ['hedge shears|grass shears', `${TOOL} › Pruning Tools`, ['Tools › Gardening Tools']],
  [
    'pruning saws|garden saws|gardening tools > axes',
    `${TOOL} › Pruning Tools`,
    ['Tools › Gardening Tools'],
  ],
  ['gardening trowels', `${TOOL} › Trowels`, ['Tools › Gardening Tools']],
  ['gardening tools > rakes', `${TOOL} › Rakes`, ['Tools › Gardening Tools']],
  [
    'cultivators|gardening hoes|gardening picks|manual weeders',
    `${TOOL} › Cultivators`,
    ['Tools › Gardening Tools'],
  ],
  ['gardening tools > shovels|spades', `${TOOL} › Shovels`, ['Tools › Gardening Tools']],
  ['gardening forks', `${TOOL} › Garden Forks`, ['Tools › Gardening Tools']],
  ['gardening > accessories > gloves', `${TOOL} › Gardening Gloves`],
  ['watering cans', `${TOOL} › Watering Cans`],
  ['sprayers & accessories|high pressure pumps', `${TOOL} › Sprayers`],
  ['hose nozzles|hose reels', `${TOOL} › Garden Hoses`],
  ['drip irrigation|irrigation', `${AG} › Irrigation Equipment › Drip Irrigation`],
  ['hose parts & connectors', `${AG} › Irrigation Equipment › Hose Connectors`],
  ['plant accessories > plant stands', `${AG} › Plant Stands`, [`${AF} › Plant Stands`]],
  ['plant cages|bonsai training|garden twine', `${AG} › Plant Supports`],
  ['flower pots|plant bags|hanging planters', `${AG} › Pots & Planters`],
  ['germination trays', `${AG} › Greenhouse Accessories › Plant Trays`],
  ['fertilizers', `${AG} › Fertilizers › Organic Fertilizers`],
  ['planting media > soils', `${AG} › Garden Soil › Potting Mix`],
  ['grow your own|seeds & bulbs', `${AG} › Seeds › Flower Seeds`],
  ['sport & outdoor > garden tools', `${TG} › Role Play Toys › Pretend Play`],
  [
    'outdoor living > gardening > (gardening tools|accessories|plant & soil)',
    `${TOOL} › Garden Hand Tools`,
    ['Tools › Gardening Tools'],
  ],
  ['outdoor living > gardening$', `${TOOL} › Garden Hand Tools`],
  [
    'decorative fences|wind spinners|bird feeders|pond liners|outdoor hanging',
    `${AG} › Garden Decor`,
  ],
  ['pebbles', `${AG} › Garden Decor`],
  ['pressure washers|leaf blowers', `${AUTO} › Car Care › Car Cleaning`],
  ['pest control > mosquito nets', `${HF} › Laundry Bags & Mosquito Nets › Mosquito Nets`],
  ['pest control', `${AG} › Pesticides › Insecticides`],
  ['fire pits|charcoal starters|picnicware', `${FU} › Outdoor Furniture`],

  // --- artificial flowers & vases
  ['artificial trees|dried plants', `${AF} › Artificial Plants › Artificial Leaves`],
  ['artificial (plants|shrubs)', `${AF} › Artificial Plants`],
  ['artificial (flowers|mixed)|dried', `${AF} › Artificial Flowers › Decorative Flowers`],
  ['floral arranging', `${AF} › Artificial Flowers › Flower Sticks`],
  ['décor > vases|vase fillers', `${AF} › Flower Vases › Decorative Vases`],

  // --- cleaning
  ['personal care > household supplies$', `${CL} › Dishwashing Liquids › Dishwasher Tablets`],
  ['washing machine covers|washer parts', `${HA} › Washing Machines`],
  ['dishwashing bars', `${CL} › Dishwashing Liquids › Dishwashing Bars`],
  ['dishwash liquids', `${CL} › Dishwashing Liquids`],
  [
    'dishwasher detergents|dishwashing supplies|detergent capsules|de-scalers',
    `${CL} › Dishwashing Liquids › Dishwasher Tablets`,
  ],
  ['drain openers|grease traps', `${CL} › Floor Cleaners › Drain Cleaners`],
  ['kitchen cleaners', `${CL} › Floor Cleaners › Kitchen Cleaners`],
  [
    'all-purpose cleaners|industrial cleaning|window cleaners',
    `${CL} › Floor Cleaners › All Purpose Cleaners`,
  ],
  [
    'cleaning tools > scrubbers|scrubs & sponges|cleaning sets',
    `${CL} › Home Cleaning Sets › Scrubbers`,
  ],
  ['dustbin bags', `${CL} › Garbage Bags`],
  ['diaper pail', `${CL} › Garbage Bags › Small Garbage Bags`],
  ['waste & recycling > dustbins', `${KW} › Plastic Household › Dustbins`],
  [
    'room sprays|incense|oil burners|diffuser|aromatherapy|fragrance',
    `${CL} › Air Fresheners › Electric Diffusers`,
  ],
  ['pooja supplies|diyas & lanterns', `${RE} › Aarti & Puja Accessories › Diyas & Akhand Lamps`],

  // --- beauty
  ['eyeshadow', `${COS} › Makeup › Eyeshadow`],
  ['eyeliners|eyebrow', `${COS} › Makeup › Eyeliner`],
  ['highlighters & illuminators|body glitter', `${COS} › Face Makeup › Highlighter`],
  ['lip glosses|lips > balms', `${COS} › Makeup › Lip Gloss`],
  ['lipsticks|make-up kits', `${COS} › Makeup › Lipstick`],
  ['nail polish', `${COS} › Makeup › Nail Polish`],
  ['manicure', `${COS} › Makeup › Nail Care`],
  ['sindoors', `${COS} › Makeup`],
  ['temporary tattoos', `${COS} › Body Care`],
  ['cosmetic bags', `${TR} › Travel Organizers › Toiletry Bags`],
  ['make-up brushes', `${COS} › Makeup › Makeup Brushes`],
  [
    'make-up mirrors|wall mirrors|mirror cabinets',
    `${BATH} › Bathroom Accessories › Bathroom Mirrors`,
  ],
  ['skin care', `${COS} › Body Care`],

  // --- hair + jewellery
  [
    'claws|hair clips|hair accessories > clips|comb slides|ponytail|hair decoration',
    `${FJ} › Hair Accessories › Hair Clips`,
  ],
  ['headbands|hair accessories > (bands|tiaras)', `${FJ} › Hair Accessories › Hair Bands`],
  ['hair accessories > pins|hair pins', `${FJ} › Hair Accessories › Hair Pins`],
  [
    'jewellery > (women|girls) > hair accessories$|hair styling accessories$',
    `${FJ} › Hair Accessories`,
  ],
  ['maang tikkas', `${FJ} › Maang Tikka`],
  ['beauty > hair care', `${COS} › Hair Care`],
  ['anklets', `${FJ} › Anklets`],
  ['nose rings|nose pins', `${FJ} › Rings › Nose Rings`],
  ['jewelry sets|jewellery sets', `${FJ} › Jewellery Sets`],
  ['jewellery > .*earrings', `${FJ} › Earrings › Drop Earrings`],
  ['jewellery > .*(necklaces|chains$)', `${FJ} › Necklaces › Pendant Necklaces`],
  ['jewellery > .*(bangles$|kadas|armlets)', `${FJ} › Body Jewellery › Bangles`],
  ['jewellery > .*bracelets', `${FJ} › Body Jewellery › Charm Bracelets`],
  ['jewellery > .*rings', `${FJ} › Rings › Fashion Rings`],
  ['jewellery > .*(brooches|lapel)', `${FJ} › Brooches`],
  ['jewellery > men > pendants', `${FJ} › Necklaces › Pendant Necklaces`],
  ['jewellery > .*(charms)', `${FJ} › Charms`],
  ['wardrobe jewelry', `${FJ} › Jewellery Boxes › Jewellery Organizers`],
  ['belts$', `${CLO} › Accessories › Clothing and Accessories`],

  // --- arts, crafts, stationery
  ['> glitter$', `${AC} › Glitter`],
  ['clothing forms', `${CLO} › Sarees and Saree Essentials › Blouses`],
  ['beads & bead|fuse beads', `${AC} › Beads`],
  ['jewellery-making|jewelry making', `${AC} › Craft Kits › Jewellery Making Kits`],
  [
    'diamond painting|paint by number|glass arts|sand art|scratch art|mosaics|weaving',
    `${AC} › Craft Kits › DIY Craft Kits`,
  ],
  ['crochet|yarn|embroidery > kits', `${AC} › Craft Kits › Embroidery Kits`],
  [
    'painting craft kits|painting materials > kits|craft kits|fabric decorating|soap making|candle making > (?!moulds)|> paper craft$',
    `${AC} › Craft Kits › DIY Kits`,
  ],
  ['molding & casting|moulds', `${AC} › Clay & Moulding › Moulds`],
  ['clay|modeling compounds|molding & sculpture', `${AC} › Clay & Moulding › Modelling Clay`],
  ['pottery', `${AC} › Clay & Moulding › Clay Tools`],
  ['wire sculpting', `${AF} › Artificial Flowers › Flower Sticks`],
  ['drawing pads|colouring books|mandalas', `${ST} › Notebooks › Sketchbooks`],
  ['loose drawing paper|watercolour paper', `${AC} › Drawing Materials › Drawing Sheets`],
  ['whiteboard|highlighters$', `${ST} › Markers › Highlighters`],
  [
    'drawing media > markers|colouring pens',
    `${AC} › Drawing Materials › Markers`,
    [`${ST} › Markers`],
  ],
  [
    'coloured pencils',
    `${AC} › Drawing Materials › Color Pencils`,
    [`${ST} › Pencils & Erasers › Color Pencils`],
  ],
  ['mechanical pencils', `${ST} › Pencils & Erasers › Mechanical Pencils`],
  ['wooden pencils|school supplies > pencils', `${AC} › Drawing Materials › Drawing Pencils`],
  ['erasers', `${ST} › Pencils & Erasers › Erasers`],
  ['crayons', `${AC} › Drawing Materials › Crayons`, [`${ST} › Pencils & Erasers › Crayons`]],
  ['paintbrush|paint sponges', `${AC} › Art Supplies › Paint Brushes`],
  ['palettes', `${AC} › Art Supplies › Palettes`],
  ['watercolour paint', `${AC} › Drawing Materials › Water Colors`],
  [
    'painting materials > paints|textile paints|spray paint|spray cans',
    `${AC} › Drawing Materials › Acrylic Colors`,
  ],
  ['canvas panels|wood art boards', `${AC} › Art Supplies › Canvas`],
  ['drawing boards|doodle', `${AC} › Art Supplies › Drawing Boards`],
  ['easels', `${AC} › Art Easels`],
  ['stencils', `${AC} › Craft Tools › Stencils`],
  ['> punches', `${AC} › Craft Tools › Punches`],
  ['hot glue guns|hot glue sticks', `${AC} › Craft Tools › Glue Guns`],
  [
    'glue|art pastes|adhesives & removers|universal adhesives',
    `${AC} › Craft Tools › Glue & Adhesives`,
  ],
  [
    'cutting tools > scissors|kitchen scissors',
    `${AC} › Craft Tools › Scissors`,
    [`${ST} › Office Supplies › Scissors`],
  ],
  [
    'cutting mats|paper trimmers|cutters|utility knives|paper craft tools|embossing',
    `${AC} › Craft Tools › Cutting Tools`,
  ],
  [
    'origami|metallic paper|coloured paper|quilling|decoupage',
    `${AC} › Craft Paper › Origami Paper`,
  ],
  ['card stock', `${AC} › Craft Paper › Cardstock`, undefined, 'greeting|card for'],
  [
    'paper crafts > paper|chipboard|die-cutting|scrapbooking > (tape|stickers|stamps|embell|ink|scrapbooking tools|kits)',
    `${AC} › Craft Paper › Scrapbook Paper`,
  ],
  ['scrapbooking|photo albums', `${GF} › Photo Albums › Scrapbooks`],
  ['gift bags|retail bags|shopping bags', `${PD} › Festival Decorations › Gift Bags`],
  [
    'gift boxes|gift wrap|gift card|gift wrapping',
    `${GF} › Gift Sets & Greeting Cards › Gift Boxes`,
  ],
  ['greeting cards', `${GF} › Gift Sets & Greeting Cards › Greeting Cards`],
  ['confetti|pom poms', `${PD} › Backdrop Decorations › Confetti`],
  ['photobooth|headwear', `${PD} › Party Decoration Kits › Photo Booth Props`],
  ['cake decorating|cake sculpting', `${PD} › Birthday Decorations › Cake Toppers`],
  ['party supplies|party favou?rs', `${PD} › Party Decoration Kits`],
  ['safety pins|pins & pincushions', `${CLO} › Clothing Accessories › Hooks & Eyes`],
  ['thread > sewing', `${CLO} › Clothing Accessories › Polyester Threads`],
  ['machine needles', `${CLO} › Clothing Accessories › Machine Needles`],
  ['hand sewing needles', `${CLO} › Clothing Accessories › Hand Sewing Needles`],
  ['bobbins', `${CLO} › Clothing Accessories › Bobbins`],
  ['appliqué', `${CLO} › Accessories › Applique Patch`],
  ['> lace$|> braids', `${CLO} › Clothing Accessories › Laces`],
  ['haberdashery > buttons', `${CLO} › Clothing Accessories › Hooks & Eyes`],
  ['craft materials > sewing', `${CLO} › Clothing Accessories › Sewing Kits`],
  ['pencil cases', `${ST} › School Supplies › Pencil Cases`],
  ['school supply|globes|magnetic boards|planning boards|classroom', `${ST} › School Supplies`],
  ['fountain pens', `${ST} › Pens › Fountain Pens`],
  ['calligraphy pens', `${AC} › Calligraphy Supplies › Calligraphy Pens`],
  ['gel ink|porous', `${ST} › Pens › Gel Pens`],
  ['pens & refills|drawing media|writing supplies', `${ST} › Pens › Ball Pens`],
  [
    'labels & stickers|arts & crafts > stickers|tags & tickets|self-stick',
    `${ST} › Office Supplies › Labels`,
  ],
  ['clips, clamps & rings|spine binding', `${ST} › Office Supplies`],
  ['expanding files|file sorters|clipboards', `${ST} › Files & Folders › File Folders`],
  ['diaries', `${ST} › Notebooks › Diaries`],
  ['rulers', `${ST} › Geometry Boxes › Rulers`],
  ['packaging tape|sealing tape', `${HW} › Adhesives & Tapes › Packaging Tapes`],
  ['mounting tape|masking tape', `${HW} › Adhesives & Tapes › Adhesive Tapes`],
  ['office products', `${ST} › Office Supplies`],
  ['art prints|posters|mixed media', `${GF} › Photo Frames › Painting Frames`],
  [
    'drawing materials|art & craft supplies|craft materials|toys & games > arts & crafts',
    ...ART_SUPPLIES,
  ],

  // --- clothing
  ['ethnic wear > blouses|shirts > blouses', `${CLO} › Sarees and Saree Essentials › Blouses`],
  ['ethnic wear > sarees', `${CLO} › Sarees and Saree Essentials › Sarees`],
  ['dupattas', `${CLO} › Ethnic Wear › Dupattas`],
  ['dress material|home furnishing > fabric', `${CLO} › Fabrics › Dress Materials`],
  ['kurtas|kurta sets', `${CLO} › Ethnic Wear › Kurtas`],
  ['salwar suit|women > ethnic wear$', `${CLO} › Ethnic Wear › Ethnic Sets`],
  ['dhotis', `${CLO} › Ethnic Wear › Dhotis`],
  ['(boys|girls|baby).*rainwear|girls > rainwear', `${CLO} › Kids' Clothing › Kids' Raincoats`],
  ['rainwear|rain ponchos|waterproof jackets', `${CLO} › Winter Wear › Raincoats`],
  ['costumes|costume kits', `${CLO} › Kids' Clothing › Kids' Costume Wear`],
  ['girls > dresses|baby girls > dresses|girls > clothing sets', `${CLO} › Kids' Clothing`],
  ['jumpsuits > jumpsuits', `${CLO} › Dresses & Western Wear › Women's Jumpsuits and Dungarees`],
  ['women > .*dresses', `${CLO} › Dresses & Western Wear › Dresses`],
  ['skirts', `${CLO} › Bottomwear › Skirts`],
  ['trousers', `${CLO} › Bottomwear › Trousers`],
  ['shrugs|sweaters > twin', `${CLO} › Winter Wear › Sweaters and Cardigans`],
  ['ponchos', `${CLO} › Winter Wear › Ponchos`],
  ['coats, jackets|men > jackets', `${CLO} › Winter Wear › Jackets`],
  ['sweatshirts', `${CLO} › Winter Wear › Sweatshirts`],
  ['thermal|base layers', `${CLO} › Winter Wear › Thermals`],
  ['t-shirts( & tops)?$', `${CLO} › Topwear › T-Shirts`],
  ['tops, t-shirts|dance > women > tops|tops & tees|tournament', `${CLO} › Topwear › Tops`],
  ['boys > shirts|button-down', `${CLO} › Topwear › Shirts`],
  ['waistcoats', `${CLO} › Formal Wear › Waistcoats`],
  ['camisoles|bustiers', `${CLO} › Lingerie, Sleep & Swimwear › Camisoles and Slips`],
  ['socks', `${CLO} › Accessories › Socks`],
  ['> ties >', `${CLO} › Accessories › Ties and Cufflinks`],
  ['clothing & accessories > .*hats', `${CLO} › Accessories › Caps`],
  ['stoles|scarves', `${CLO} › Accessories › Stoles`],
  ['cold weather gloves|foot warmers', `${CLO} › Winter Wear › Gloves`],
  [
    'clothing & accessories|sports clothing|merchandise',
    `${CLO} › Accessories › Clothing and Accessories`,
  ],

  // --- bags, watches, toys
  ['novelty & gag toys > key rings|keyrings', `${GF} › Personalized Gifts › Keychains`],
  ['bag covers', `${TR} › Rain Covers`],
  ['umbrellas > (folding|stick)|accessories > umbrellas', `${TR} › Travel Accessories`],
  ['shoe bags', `${TR} › Travel Organizers › Shoe Bags`],
  ['laptop backpacks|casual backpacks|rucksacks|drawstring', `${TR} › Travel Bags › Backpacks`],
  ['> sling|handbags, purses|messenger & sling|tote', `${TR} › Travel Bags › Sling Bags`],
  ['wallets', `${TR} › Luggage Accessories › Travel Wallets`],
  ['suitcases', `${TR} › Suitcases › Trolley Bags`],
  ['luggage accessories', `${TR} › Luggage Accessories › Luggage Tags`],
  [
    'overshoes',
    `${KW} › Disposable Items › Shoe Covers`,
    ['Footwear › Shoe Care › Shoe Accessories'],
  ],
  ['shoe decoration', 'Footwear › Shoe Care › Shoe Accessories'],
  ['wrist watches', `${WA} › Watches › Kids Watches`],
  ['alarm clocks|teaching clocks', `${WA} › Alarm Clocks › Table Clocks`],
  ['wall clocks', `${WA} › Wall Clocks › Designer Wall Clocks`],
  ['smart watches', `${WA} › Smart Watches › Smart Bands`],
  ['teethers', `${BB} › Baby Toys › Teethers`],
  ['rattles', `${BB} › Baby Toys › Rattles`],
  ['bath toys', `${BB} › Baby Toys › Bath Toys`, [`${TG} › Baby & Bath Toys › Bath Toys`]],
  [
    'foam ammunition|foam blasters|toy guns|toy weapons',
    `${TG} › Outdoor & Ride-On Toys › Sports Toys`,
  ],
  ['football', `${SP} › Football › Footballs`],
  ['basketball', `${SP} › Basketball`],
  ['volleyball', `${SP} › Volleyball`],
  ['stuffed animals|plush pillows|soft dolls|soft toys|puppets', `${TG} › Soft Toys`],
  ['vehicles > cars', `${TG} › Toy Cars & Vehicles › Remote Control Toys`],
  ['trains & train', `${TG} › Toy Cars & Vehicles › Toy Trains`],
  ['toy vehicles|remote & app', `${TG} › Toy Cars & Vehicles › Die-Cast Cars`],
  ['squirting|slime|fidget', `${TG} › Role Play Toys › Slime & Putty`],
  [
    'learning & education|early development|flash cards|magnetic building|sorting, stacking|robotic kits',
    `${TG} › Educational & Building Toys › Learning Toys`,
  ],
  ['puzzles|brain teasers', `${TG} › Board Games & Puzzles › Puzzles`],
  ['toys & games > games', `${TG} › Board Games & Puzzles › Family Games`],
  ['dollhouse|dolls', `${TG} › Dolls & Action Figures › Fashion Dolls`],
  ['swings, bouncers|hammocks|swing chairs|birdcage', `${FU} › Outdoor Furniture › Swings`],
  ['walkers', `${BB} › Baby Strollers & Prams › Baby Walkers`],
  [
    'sand & beach|pogo|flying discs|toys & games > sport',
    `${TG} › Outdoor & Ride-On Toys › Sports Toys`,
    undefined,
    '\\bdog\\b',
  ],
  ['karaoke', 'Musical Instruments › Music Accessories & Audio › Karaoke Machines'],
  ['musical toy|sound toys', `${TG} › Musical Toys`],
  ['baby & toddler toys|playmats', `${BB} › Baby Toys › Activity Toys`],
  [
    'dress up|action & toy|electronic toys|novelty|toys & games',
    `${TG} › Role Play Toys › Pretend Play`,
  ],
  ['whistles|woodwind', 'Musical Instruments › Wind Instruments › Mouth Organs'],
  ['hand drums', 'Musical Instruments › Drums & Percussion › Percussion Instruments'],
  ['musical instruments > microphones', 'Musical Instruments › Music Accessories & Audio › Stands'],
  ['pa & stage|projection', `${LT} › Decorative Lights › Night Lamps`],

  ['step stools|bathroom stools', `${BATH} › Bathroom Accessories › Bathroom Stools`],
  ['nursery > furniture > (chests|storage)', `${FU} › Wardrobes › Storage Units`],
  // --- baby
  [
    'crib sheets|bedding sets|baby bedding|nursery > bedding$|sleeping bag|cot mattresses|cradle mattresses',
    `${BB} › Baby Bedding › Baby Bedding Sets`,
  ],
  ['mattress protection', `${BB} › Baby Bedding › Baby Mats`],
  ['swaddlers|wearable blankets|nursery > .*blankets', `${BB} › Baby Bedding › Baby Blankets`],
  ['prams > .*mosquito|mosquito protection', `${BB} › Baby Bedding › Baby Mosquito Nets`],
  ['kids mobile|baby room', `${BB} › Baby Toys › Activity Toys`],
  ['door & stair gates|safety harness', `${BB} › Baby Safety › Baby Safety Gates`],
  ['edge & corner', `${BB} › Baby Safety › Corner Guards`],
  ['guards & locks', `${BB} › Baby Safety`],
  ['feeding bibs|clothing protectors', `${BB} › Baby Feeding Bottles › Bottle Accessories`],
  ['baby > feeding|pacifiers', `${BB} › Baby Feeding Bottles › Bottle Accessories`],
  ['changing pads|diapering', `${BB} › Baby Diapering & Wipes › Diaper Changing Mats`],
  ['strollers', `${BB} › Baby Strollers & Prams › Strollers`],
  ['car seats & acc', `${BB} › Baby Strollers & Prams › Baby Car Seats`],
  ['nursery > furniture|baby > nursery$', `${BB} › Baby Cots & Cradles`],
  ['baby > baby care', `${BB} › Baby Bath & Skin Care`],

  // --- pets
  ['treats', `${PET} › Pet Food › Pet Treats`],
  ['vest harnesses|halter harnesses', `${PET} › Pet Collars & Leashes › Harnesses`],
  ['collar charms', `${PET} › Pet Collars & Leashes › ID Tags`],
  ['collars, harnesses|muzzles|leashes', `${PET} › Pet Collars & Leashes › Dog Leashes`],
  ['cats > toys', `${PET} › Pet Toys › Cat Toys`],
  ['dogs > toys > (interactive|balls)', `${PET} › Pet Toys › Interactive Toys`],
  ['dogs > toys', `${PET} › Pet Toys › Chew Toys`],
  ['feeding & watering', `${PET} › Pet Bowls & Feeders › Pet Feeding Accessories`],
  ['dogs > beds|doors, gates', `${PET} › Pet Beds & Houses › Dog Beds`],
  ['grooming > (brushes|combs|hair removal)', `${PET} › Pet Grooming › Pet Brushes`],
  ['dogs > grooming > shampoos', `${PET} › Pet Grooming › Pet Shampoo`],
  ['dogs > (grooming|health)|odor', `${PET} › Pet Grooming › Grooming Kits`],
  ['dogs > food', `${PET} › Pet Food › Dry Dog Food`],
  ['litter & housebreaking > (litter|pooper)', `${PET} › Pet Waste Bags`],
  ['dogs > litter', `${PET} › Pet Training`],
  ['apparel', `${PET} › Pet Clothing`],
  ['fish & aquatics', `${PET} › Aquariums › Aquarium Accessories`],

  // --- vehicles
  ['motorcycle covers|cycle covers', `${AUTO} › Bike Accessories › Bike Covers`],
  ['full car covers', `${AUTO} › Car Exterior Accessories › Car Covers`],
  ['interior accessories > refrigerators', `${AUTO} › Car Accessories`],
  [
    'dashboard figurines|interior accessories|car parts|car & motorbike care',
    `${AUTO} › Car Accessories`,
  ],
  ['battery tools|battery wiring', `${AUTO} › Jump Starters › Jump Starter Cables`],
  ['mud flaps', `${AUTO} › Car Exterior Accessories › Mud Flaps`],
  ['car & motorbike', `${AUTO} › Bike Accessories › Bike Riding Gear`],
  ['cycling', `${SP} › Cycling`],

  // --- electronics
  [
    'phone charms|lanyards|mobiles & accessories > mobile accessories(?!.*cases)',
    `${EL} › Mobile Accessories`,
  ],
  ['cases & covers', `${EL} › Mobile Accessories › Mobile Cases`],
  ['security cameras|surveillance|video inspection', `${EL} › Cameras › CCTV`],
  ['cameras & photography', `${EL} › Cameras › Camera Accessories`],
  ['gps', `${EL} › Smart Devices`],
  ['indoor thermometers|thermometers', `${EL} › Smart Devices › Smart Sensors`],
  ['power cords|extension cords', `${LT} › Extension Boards › Extension Cords`],
  ['power strips|plug adapters', `${LT} › Extension Boards › Power Strips`],
  ['skin stickers|usb gadgets|networking', `${EL} › Computer Accessories › Laptop Stands`],
  ['chimes', `${EL} › Smart Devices`],

  // --- appliances
  ['ac covers', `${HA} › Air Conditioners › AC Accessories`],
  ['refrigerators$', `${HA} › Refrigerators`],
  ['exhaust fans|ventilation equipment|ventilators', `${LT} › Fans › Exhaust Fans`],
  ['ceiling fans', `${LT} › Fans › Ceiling Fans`],
  ['table fans|fan parts', `${LT} › Fans › Table Fans`],
  ['humidifiers', `${HA} › Air Purifiers › Humidifiers`],
  ['duct hoses|chimney caps', `${HA} › Chimneys`],
  ['water heaters', `${HA} › Water Heaters › Instant Water Heaters`],
  ['timer switches|push button', `${LT} › Switches › Smart Switches`],
  ['waffle', `${HA} › Small Kitchen Appliances › Sandwich Makers`],
  ['blender|food processors', `${HA} › Mixer Grinders › Hand Blenders`],
  ['water dispensers|water softeners', `${HA} › Water Purifiers › RO Purifiers`],
  ['soldering|printed circuit', `${TL} › Power Tools › Soldering Tools`, undefined, 'chimney'],

  // --- lighting, furniture, bath
  ['pendant lights|lamp shades', `${LT} › Ceiling Lights › Pendant Lights`],
  ['wall lamps', `${LT} › Ceiling Lights › Wall Lights`],
  ['desk lights|floor lamps', `${LT} › Decorative Lights › Table Lamps`],
  ['led bulbs', `${LT} › LED Bulbs`],
  ['night lights|indoor lighting', `${LT} › Decorative Lights › Night Lamps`],
  ['tealight|candle lamps|candles', `${PD} › Birthday Decorations › Candles`],
  ['casters|table dollies|transport equipment', `${HW} › Furniture Fittings › Castors & Wheels`],
  ['furniture (pads|legs|cups)|furniture hardware|bed elevators', `${HW} › Furniture Fittings`],
  ['shoe (racks|boxes|cabinets)', `${FU} › Wardrobes › Shoe Racks`],
  ['bathroom shelves', `${BATH} › Bathroom Accessories › Bathroom Shelves`],
  ['bathroom stools|step stools', `${BATH} › Bathroom Accessories › Bathroom Stools`],
  ['towel bars', `${BATH} › Bathroom Accessories › Towel Racks`],
  ['towel rings', `${BATH} › Bathroom Accessories › Towel Rings`],
  ['soap', `${BATH} › Bathroom Accessories › Soap Dishes`],
  ['bathroom hardware|kitchen & bath fixtures|toilets', `${BATH} › Bathroom Accessories`],
  ['storage carts|islands', `${KW} › Plastic Household › Plastic Racks`],
  [
    'armchairs|desk chairs|stacking chairs|dining chairs$',
    `${KW} › Plastic Household › Plastic Chairs`,
  ],
  ['folding chairs', `${FU} › Chairs › Folding Chairs`],
  ['stools', `${FU} › Chairs › Stools`],
  ['patio benches', `${FU} › Chairs › Benches`],
  ['coffee tables', `${FU} › Tables › Coffee Tables`],
  ['end tables', `${FU} › Tables › Side Tables`],
  ["kids' furniture > tables|utility tables", `${FU} › Tables › Study Tables`],
  ['wardrobes|collapsible', `${FU} › Wardrobes › Plastic Wardrobes`],
  ['patio|outdoor furniture', `${FU} › Outdoor Furniture`],
  ['bookcases|wall shelves|kids. furniture > shelves|shelving', `${FU} › Wardrobes › Bookshelves`],
  [
    'footrests|seat cushions|kitchen > furniture|shelves & drawers|storage furniture',
    `${FU} › Wardrobes › Storage Units`,
  ],

  // --- home furnishing
  ['doormats', `${HF} › Rugs & Mats › Door Mats`],
  ['> carpets$', `${HF} › Rugs & Mats › Carpets`],
  ['> rugs$', `${HF} › Rugs & Mats › Area Rugs`],
  ['kitchen rugs|baking mats|hitting mats', `${HF} › Rugs & Mats › Mats`],
  ['bath mats', `${HF} › Rugs & Mats › Bath Mats`],
  [
    'cushion covers > cushion covers',
    `${HF} › Cushions & Pillows › Cushion Covers`,
    [`${HF} › Sofa & Chair Covers › Cushion Covers`],
  ],
  ['cushion covers > cushions', `${HF} › Cushions & Pillows › Cushions`],
  ['pillow cases', `${HF} › Cushions & Pillows › Pillow Covers`],
  ['pillow protectors', `${HF} › Cushions & Pillows › Pillow Protectors`],
  ['> pillows', `${HF} › Cushions & Pillows › Sleeping Pillows`],
  ['curtains & accessories > accessories', `${HW} › Door & Cabinet Handles › Hooks`],
  ['curtains', `${HF} › Curtains › Door Curtains`],
  ['bath towels|towel sets', `${HF} › Towels › Bath Towels`],
  ['hand towels', `${HF} › Towels › Hand Towels`],
  ['face towels', `${HF} › Towels › Face Towels`],
  ['dish cloths|linen sets|table napkins|oven mitts', `${HF} › Towels › Kitchen Towels`],
  ['fitted bedsheets|sheet fasteners', `${HF} › Bed Linen › Fitted Sheets`],
  ['flat sheets', `${HF} › Bed Linen › Flat Sheets`],
  ['sheet & pillowcase|bedding accessories', `${HF} › Bed Linen › Bedsheet Sets`],
  ['blankets', `${HF} › Blankets › Fleece Blankets`],
  ['comforters', `${HF} › Blankets › Comforters`],
  ['chair slipcovers', `${HF} › Sofa & Chair Covers › Chair Covers`],
  ['slipcovers', `${HF} › Sofa & Chair Covers › Sofa Covers`],
  ['table cloths', `${HF} › Table Linen › Table Cloths`],
  ['table runners', `${HF} › Table Linen › Table Runners`],
  ['place mats|sinkmats', `${KW} › Plastic Household › Plastic Mats`],
  ['aprons & shields', `${TL} › Safety Equipment`],
  ['aprons', `${HF} › Aprons`],
  [
    'laundry organization|lint shavers|clothes bags|clothes pegs',
    `${HF} › Laundry Bags & Mosquito Nets › Laundry Bags`,
  ],

  // --- kitchen
  ['kadhai', `${KW} › Cookware › Kadhai`],
  ['tawas', `${KW} › Cookware › Tawas`],
  ["frying pans|chef's pans", `${KW} › Cookware › Frying Pans`],
  ['cooking turners|spatulas|cooking utensils', `${KW} › Kitchen Tools › Spatulas`],
  ['ladles', `${KW} › Kitchen Tools › Ladles`],
  ['chopping boards', `${KW} › Kitchen Tools › Cutting Boards`],
  ['choppers|garlic', `${KW} › Knives › Choppers`],
  ['gas stove|gas lighters', `${KW} › Kitchen Tools`],
  [
    'bottle coolers|bottles',
    `${KW} › Plastic Household › Water Bottles`,
    [`${TR} › Travel Bottles › Water Bottles`],
  ],
  [
    'lunch boxes',
    `${KW} › Storage Containers › Lunch Boxes`,
    [`${KW} › Plastic Household › Lunch Boxes`],
  ],
  [
    'spice racks|racks & holders|storage accessories|organisation sets|kitchen sink',
    ...KITCHEN_ORG,
  ],
  [
    'jars & containers|food storage|produce storage|bag sealers',
    `${KW} › Plastic Household › Food Containers`,
  ],
  ['coffee cups|mug sets|cups$', `${KW} › Crockery › Coffee Mugs`],
  ['dinner plates|dinner sets|soup plates', `${KW} › Crockery › Dinner Plates`],
  ['dessert plates', `${KW} › Crockery › Side Plates`],
  ['bowls', `${KW} › Crockery › Serving Bowls`],
  ['serving trays|butter|jugs|serveware|tableware', `${KW} › Crockery › Serving Platters`],
  ['kitchen tools|barbecue', `${KW} › Kitchen Tools`],
  ['storage baskets', `${KW} › Plastic Household › Storage Baskets`],
  [
    'storage boxes|under-bed|storage trunks|chests|storage$|home storage hooks',
    `${KW} › Plastic Household › Plastic Storage Boxes`,
  ],
  ['packaging bags', `${CL} › Garbage Bags › Large Garbage Bags`],
  ['food service|kitchen appliances|tea & coffee', ...KITCHEN_ORG],

  // --- décor
  ['magnets|decorative stickers|switch panel', `${GF} › Personalized Gifts › Photo Gifts`],
  ['christmas', `${PD} › Festival Decorations › Christmas Decorations`],
  ['rangoli', `${RE} › Festival Decor › Rangoli`],
  ['signs & plaques|clip photo', `${GF} › Trophies & Awards › Plaques`],
  ['home & décor|artwork', `${GF} › Decorative Showpieces`],

  // --- hardware & tools
  ['clamp meters|electrical testing|test, measure', `${TL} › Measuring Tools`],
  ['welding', `${TL} › Power Tools › Welding Machines`],
  ['handsaws', `${TL} › Power Tools › Saws`],
  ['pliers', `${TL} › Hand Tools › Pliers`],
  ['sanding|jigs', `${TL} › Power Tools › Sanders`],
  ['tool organisers', `${TL} › Tool Boxes & Organizers › Tool Organizers`],
  ['wire brushes', `${CL} › Home Cleaning Sets › Brushes`],
  ['brackets|shelf brackets|solar', `${HW} › Building Hardware › Brackets`],
  ['wire rope|chain & rope|carabiners|bungee', `${HW} › Ropes & Chains › Wire Ropes`],
  [
    'tarps|drop cloths|plastic sheeting|sunscreen fabric',
    `${AG} › Greenhouse Accessories › Greenhouse Covers`,
  ],
  ['> locks|door closers', `${HW} › Door Locks › Latches`],
  ['cabinet hardware|springs', `${HW} › Door & Cabinet Handles › Pull Handles`],
  ['bolts', `${HW} › Fasteners › Bolts`],
  ['clamps', `${HW} › Clamps`],
  ['pipe|valves|protective caps|hydraulics', `${HW} › Clamps`],
  ['occupational health|medical supplies|safety', `${TL} › Safety Equipment`],
  ['cable|surface wiring|electrical', `${LT} › Electrical Wires › Flexible Wires`],
  ['tile grout|building|wallpaper|painting supplies', `${TL} › Construction Tools`],
  ['home improvement|industrial & scientific', `${HW} › Building Hardware`],
  ['exercise', `${SP} › Fitness & Gym › Fitness Accessories`],
  ['cricket', `${SP} › Cricket › Cricket Accessories`],
  ['camping', `${TR} › Travel Accessories`],
];

/** Rules that must win over OWN (a name's own word in the title would keep the wrong item). */
const FIRST = {
  Irons: [
    ['clothing protectors', 'Irons'],
    ['robotic kits', `${TL} › Power Tools › Soldering Tools`],
    ['minerals|supplements', SKIP],
    ['soldering', `${TL} › Power Tools › Soldering Tools`],
  ],
  Refrigerators: [
    [
      'interior accessories > refrigerators',
      `${HA} › Refrigerators`,
      [`${AUTO} › Car Accessories`],
    ],
    ['floor trays|washer parts|table dollies', 'Refrigerators', [`${HA} › Washing Machines`]],
    ['refrigerator.* > (bins|trays)', ...KITCHEN_ORG],
  ],
  Aprons: [['radiology', `${TL} › Safety Equipment`]],
  // Bag, shoe and phone charms go to their own shelf and stay listed on Charms.
  Charms: [
    ['keyrings', `${GF} › Personalized Gifts › Keychains`, [`${FJ} › Charms`]],
    ['shoe decoration', 'Footwear › Shoe Care › Shoe Accessories', [`${FJ} › Charms`]],
    ['phone charms|lanyards', `${EL} › Mobile Accessories`, [`${FJ} › Charms`]],
  ],
  'Pet Waste Bags': [
    ['litter box liners|pooper scoopers$|litter scoops|> litter$', `${PET} › Pet Waste Bags`],
  ],
  // On the menu in three places: kept on Toys & Games, listed on Musical Instruments too.
  'Musical Toys': [
    [
      'baby & toddler toys > sound toys',
      `${TG} › Musical Toys`,
      [`${BB} › Baby Toys › Musical Toys`, 'Musical Instruments › Musical Toys'],
    ],
    ['musical toy instruments', `${TG} › Musical Toys`, ['Musical Instruments › Musical Toys']],
    ['rattles', `${BB} › Baby Toys › Rattles`],
    ['stuffed animals', `${TG} › Soft Toys`],
  ],
  Clamps: [
    ['cameras & photography', `${EL} › Cameras › Camera Accessories`],
    ['clips, clamps & rings', `${ST} › Office Supplies`],
  ],
  Sequins: [['> glitter$|jewelry making|jewellery-making kits|embellishments$', `${AC} › Sequins`]],
  'Room Heaters': [['storage water heaters', 'Room Heaters']],
  'Sewing Machines': [['lubricants|industrial hardware', 'Sewing Machines']],
  'Gardening Tools': [
    ['gardening tool sets', `${TOOL} › Garden Hand Tools`, ['Tools › Gardening Tools']],
  ],
  Chimneys: [
    ['pest control|building supplies|hvac|ventilators|hydroponics|fan parts', 'Chimneys'],
    ['cleaners|drain openers', `${CL} › Floor Cleaners › Kitchen Cleaners`],
    ['> filters', `${HA} › Chimneys`],
  ],
};
/** Where a name that needs a full place goes when nothing else matches. */
const HOME = {
  'Art Supplies': ART_SUPPLIES,
  'Musical Toys': [`${TG} › Musical Toys`, ['Musical Instruments › Musical Toys']],
  'Gardening Tools': [`${TOOL} › Garden Hand Tools`, ['Tools › Gardening Tools']],
};

/** The routing rules for one Target Name: [{ test(text) }, shelf | false, also]. */
export function pathShelfRules() {
  // The text is "title | amazon path", lower-cased (see routeProduct).
  const onPath = (seg, notTitle) => {
    const re = new RegExp(seg);
    const not = notTitle && new RegExp(notTitle);
    return {
      test(text) {
        const cut = text.lastIndexOf(' | ');
        return re.test(text.slice(cut + 3)) && !(not && not.test(text.slice(0, cut)));
      },
    };
  };
  const onTitle = (words) => {
    const re = new RegExp(words);
    return { test: (text) => re.test(text.slice(0, text.lastIndexOf(' | '))) };
  };
  const both = (a, b) => ({ test: (text) => a.test(text) && !b?.test(text) });
  // Medical items filed under ordinary paths: no shelf in the app.
  const medical = [onTitle('umbilical|fetal doppler'), SKIP];
  const shelves = SHELVES.map(([seg, to, also, notTitle]) => [onPath(seg, notTitle), to, also]);
  const rules = {};
  for (const name of [...Object.keys(OWN), 'Gardening Tools']) {
    const [home, also] = HOME[name] ?? [name];
    rules[name] = [
      medical,
      ...(FIRST[name] ?? []).map(([seg, to, more]) => [onPath(seg), to, more]),
      ...(OWN[name]?.path ? [[onPath(OWN[name].path), home, also]] : []),
      ...(OWN[name]?.title
        ? [[both(onTitle(OWN[name].title), OWN[name].away && onPath(OWN[name].away)), home, also]]
        : []),
      ...shelves,
      ...(HOME[name] ? [[/./, home, also]] : []),
    ];
  }
  return rules;
}
