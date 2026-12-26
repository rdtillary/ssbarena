// Server only. Every photo a Current Affairs card may use. Each one was looked at by hand and
// ships in public/media/ca, so a card can never show a random search result (on 26 Dec 2026 a
// Wikipedia search put a TV personality on an Army story).
//
// To add a photo: put a WebP (about 800px wide) in public/media/ca/<id>.webp, look at it, read its
// description on Wikimedia Commons, then add a line below.
//   weight 3 = a specific thing (Tejas, BSF), 2 = a broader subject, 1 = filler
//   match  = whole words or phrases (regex) that must appear in the story
import type { CaCategory } from '@/lib/current-affairs';

type CaPhoto = { id: string; weight: 1 | 2 | 3; match: string; credit: string; file: string };

export const CA_PHOTOS: CaPhoto[] = [
  { id: 'army-contingent', weight: 2, match: 'army|soldiers?|jawans?|regiment|troops|agniveers?|agnipath', credit: 'mannat sharma / CC BY 3.0 br', file: 'Indian Army-Madras regiment.jpeg' },
  { id: 'army-training', weight: 2, match: 'yudh abhyas|joint training|joint (?:military )?exercise|military exercise|indra', credit: 'Russian Ministry of Defence / CC BY 4.0', file: 'Indra 2010 (02).JPG' },
  { id: 'tri-services', weight: 3, match: 'armed forces|tri-?services?|guard of honour|joint (conclave|command|operations?|planning|exercises?)|theatre commands?|synergy|jointness|defence forces|army(?: and |-| & )air force|army, navy', credit: 'Press Information Bureau India Prime… / GODL-India', file: 'March-past during India\'s 80th Independence Day celebrations.jpg' },
  { id: 'war-memorial', weight: 2, match: 'war memorial|martyrs?|vijay diwas|1971|1965|kargil|veterans?|anniversary|sacrifice|gallantry|killed in action', credit: 'DiplomatTesterMan / CC BY-SA 4.0', file: 'National War Memorial India.jpg' },
  { id: 'war-memorial-wall', weight: 2, match: 'war memorial|martyrs?|op(eration)? sindoor|sacrifice|gallantry|veterans?|vijay diwas', credit: 'Pinakpani / CC BY-SA 4.0', file: 'National War Memorial in India gate premises in New Delhi 23.jpg' },
  { id: 'south-block', weight: 2, match: 'defence minist(ry|er)|ministry of defence|rajnath|defence secretary|defence talks|defence cooperation|defence procurement|defence acquisition|defence budget|\\bmod\\b', credit: 'Gayathri vutlapally / CC BY-SA 3.0', file: 'Parliament1.JPG' },
  { id: 'secretariat', weight: 2, match: 'prime minister|pm modi|modi|government|cabinet|home ministry|finance ministry|centre approves|scheme', credit: 'Laurie Jones aka ljonesimages on Flickr / CC BY-SA 2.0', file: 'Delhi India Government.jpg' },
  { id: 'arjun-tank', weight: 2, match: '(?<!think |water |fuel )tanks?|arjun|armoured|zorawar|t-90|t-72', credit: 'Ajai Shukla / CC BY 2.5 in', file: 'Arjun MBT bump track test.JPG' },
  { id: 'k9-vajra', weight: 2, match: 'artillery|howitzers?|vajra|dhanush|atags|gun systems?|m777', credit: 'Sigma147 / CC BY-SA 4.0', file: 'Indian K9 SPH at Ladakh during Indo-China Clashes .jpg' },
  { id: 'k9-parade', weight: 3, match: 'artillery|howitzers?|vajra|defence production|defence exports?|defence manufactur\\w+|defence industr\\w+', credit: 'Press Information Bureau, Government of India / GODL-India', file: 'K-9 VAJRA-T passes through the Rajpath, at the 71st Republic Day Celebrations, at Rajpath, in New Delhi on January 26, 2020.jpg' },
  { id: 'siachen-soldiers', weight: 3, match: 'siachen|high-?altitude|avalanche', credit: 'Arshsangh / CC BY-SA 4.0', file: 'Siachen warriors.jpg' },
  { id: 'women-officers', weight: 3, match: 'women in uniform|women officers?|women (soldiers|cadets|in)|nari shakti|women-led', credit: 'Ministry of Defence / GODL-India', file: 'The Women Officers contingent passes through the Rajpath during the 66th Republic Day Parade 2015, in New Delhi on January 26, 2015.jpg' },
  { id: 'women-riders', weight: 3, match: 'daredevils?|women in uniform|women (soldiers|bikers|officers?|in)', credit: 'Ministry of Defence / GODL-India', file: 'Rajpath comes alive with the dare devil stunts of Women’s Motor Cycle team ‘Seema Bhawani’ of Border Security Force, on the occasion of the 69th Republic Day Parade 2018, in New Delhi on January 26, 2018 (7).jpg' },
  { id: 'ima-parade', weight: 3, match: 'indian military academy|\\bima\\b|passing.?out parade|cadets?|commissioned officers|officers training academy|\\bota\\b', credit: 'Indian Army / GODL-India', file: '2012 IMA POP.jpg' },
  { id: 'nda', weight: 3, match: 'national defence academy|\\bnda\\b|cadets?|khadakwasla', credit: 'Abhinavgarule / CC BY-SA 4.0', file: 'National Defence Academy Sudan Block.jpg' },
  { id: 'marcos', weight: 2, match: 'marcos|commandos?|special forces|garud|para sf|anti-?piracy', credit: 'Ministry of Defence / GODL-India', file: 'Naseem al-Bahr 2026 (6).jpg' },
  { id: 'marcos-heli', weight: 2, match: 'marcos|commandos?|special forces|garud|seahawk|naval helicopter', credit: 'Indian Navy / GODL-India', file: 'An operational demonstration by helicopters and Marine Commandos on Navy Day 2015.jpg' },
  { id: 'nsg', weight: 2, match: 'nsg|national security guard|black cat|counter-?terror\\w*|anti-?terror\\w*|terror\\w*', credit: 'Shikher Singh / CC BY-SA 4.0', file: 'Resolve to fight.jpg' },
  { id: 'ins-visakhapatnam', weight: 2, match: 'navy|naval|destroyers?|warships?|\\bins\\b|frigates?|corvettes?', credit: 'U.S. Navy photo by Lt. j.g. Alexandra Morris / Public domain', file: 'INS Visakhapatnam (D66) (front) exercises with the USS Theodore Roosevelt (CVN 71).jpg' },
  { id: 'navy-fleet', weight: 2, match: 'navy|naval|fleet|malabar|exercise milan|maritime|indian ocean|carrier|vikrant|vikramaditya', credit: 'Indian Navy / CC0', file: 'Carrier Battle Group India.jpg' },
  { id: 'navy-formation', weight: 2, match: 'navy|naval|fleet|maritime|indian ocean|carrier|vikrant|sea lanes?|indo-pacific|quad', credit: 'Ministry of Defence / GODL-India', file: 'Multiple carrier operations by Indian Navy.jpg' },
  { id: 'kalvari', weight: 3, match: 'submarines?|kalvari|scorpene|p-?75i?|arihant|aridhaman', credit: 'Government of India / GODL-India', file: 'Indian Navy in A&N.jpg' },
  { id: 'submarine-launch', weight: 3, match: 'submarines?|scorpene|mazagon', credit: 'Charlie Kumar / CC BY-SA 4.0', file: 'Sub Marine.jpg' },
  { id: 'coast-guard-ship', weight: 3, match: 'coast guard|icgs|patrol vessels?|interceptor boats?|smuggling at sea|imbl', credit: 'Ministry of Defence / GODL-India', file: 'ICSG Amulya (257) during a patrol.jpg' },
  { id: 'crew-module-recovery', weight: 3, match: 'crew module recovery|splashdown', credit: 'Indian Coast Guard / GODL-India', file: 'Indian Coast Guard CARE.jpg' },
  { id: 'fast-boats', weight: 2, match: 'interceptor boats?|coastal security|coast guard|fast boats?|pollution response|fishing', credit: 'Indian Navy / GODL-India', file: 'Indian Navy participates in the 7th National Minicoy Festival.jpg' },
  { id: 'tejas', weight: 3, match: 'tejas|lca|mark-?1a|mk-?1a', credit: 'Rahuldevnath / CC BY 3.0', file: 'HAL Tejas.jpg' },
  { id: 'tejas-ground', weight: 3, match: 'tejas|lca|mark-?1a|mk-?1a', credit: 'Pathfinder.Kilo / CC BY-SA 4.0', file: 'HAL Tejas KH-2017 (LSP-07) with Griffin Laser Guided Bomb, Litening LDP and Vympel R-73E SRAAM.jpg' },
  { id: 'rafale', weight: 3, match: 'rafales?|dassault', credit: 'Ashwin Kumar from Bengaluru, India / CC BY-SA 2.0', file: 'Dassault Rafale (52710072755).jpg' },
  { id: 'su30', weight: 2, match: 'air exercise|pilots?|combat readiness|operational readiness|highest readiness|sukhoi|su-?30\\w*|air force|iaf|fighters?|combat aircraft|squadrons?', credit: 'U.S. Air Force photo by Tech. Sgt. Keith Brown / Public domain', file: 'SU-30MKI India.jpg' },
  { id: 'su30-formation', weight: 2, match: 'sukhoi|air force day|air force|iaf|air show|fly-?past|air superiority', credit: 'Press Information Bureau India Government of… / GODL-India', file: 'Three Su-30MKI fighter aircraft perform a flypast over Rajpath during the 72nd Republic Day parade in New Delhi, 26 January 2021.jpg' },
  { id: 'jaguar', weight: 3, match: 'jaguars?', credit: 'SSGT Mathew Hannen, USAF / Public domain', file: 'IAF Jaguar.jpg' },
  { id: 'c17', weight: 2, match: 'c-?17|globemaster|airlift\\w*|air-lift\\w*|humanitarian|evacuat\\w+|relief', credit: 'Dylan Agbagni (CC0) / CC0', file: 'CB-8002 - Boeing C-17A Globemaster III - Indian Air Force.jpg' },
  { id: 'c130', weight: 3, match: 'c-?130\\w*|hercules|transport aircraft|lockheed', credit: 'hemant rawat / CC BY-SA 3.0', file: 'Indian Air Force C-130J.jpg' },
  { id: 'mi17-snow', weight: 3, match: 'air.?lift\\w*|snow.?(blocks?|trapped|bound|blocked)|evacuat\\w+', credit: 'Ministry of Defence / GODL-India', file: 'Snow trapped civilians of Nawapachi area of Kishtwar region going for air lift by MI-17 helicopter. IAF’s Jammu based 130 helicopter unit launched massive rescue relief operation in snow covered remotest part of kishtar.jpg' },
  { id: 'mi17', weight: 2, match: 'helicopters?|mi-?17\\w*|chopper', credit: 'Sean d\'Silva / GFDL 1.2', file: 'Indian Air Force Mil Mi-17-IV SDS-1.jpg' },
  { id: 'mi17-flood', weight: 2, match: 'floods?|cyclones?|rescue|disaster relief|hadr|ndrf|landslides?|disaster', credit: 'Ministry of Defence / GODL-India', file: 'IAF MI-17 V5 helicopter during Rescue and Relief operation, in J&K on September 13, 2014.jpg' },
  { id: 'prachand', weight: 3, match: 'prachand|light combat helicopters?|attack helicopters?|apache', credit: 'Ashwin Kumar / CC BY-SA 2.0', file: 'HAL Prachand (cropped).jpg' },
  { id: 'prachand-pair', weight: 3, match: 'prachand|light combat helicopters?|attack helicopters?', credit: 'Government of India / GODL-India', file: 'IAF LCH-Image2.jpg' },
  { id: 'dhruv', weight: 2, match: 'dhruv|sarang|alh|helicopters?', credit: 'Arpingstone / Public domain', file: 'Indian air force dhruv helicopter j4042 arp.jpg' },
  { id: 'htt40', weight: 3, match: 'htt.?40|ankur|trainer aircraft|basic trainer|training pipeline|pilot training', credit: 'Arunjith Avaneendran / CC BY-SA 4.0', file: 'HAL HTT40 aeroIndia.jpg' },
  { id: 'htt40-ground', weight: 3, match: 'htt.?40|ankur|trainer aircraft|basic trainer|training pipeline|pilot training', credit: 'Government of India / GODL-India', file: 'HAL HTT-40 RFP Indian Air Force AeroIndia 2021 Img1.jpg' },
  { id: 'suryakiran', weight: 2, match: 'surya ?kiran|air show|aerobatic|air force day|aero india', credit: 'Government of India / GODL-India', file: 'Surya Kiran Aero India Day1.jpg' },
  { id: 'brahmos', weight: 3, match: 'brahmos|cruise missiles?', credit: 'Anirvan Shukla / CC BY-SA 3.0', file: 'Indian Army\'s BrahMos Mobile Autonomous Launchers (MAL) (2).JPG' },
  { id: 'brahmos-model', weight: 2, match: 'brahmos|missiles?|hypersonic|astra', credit: 'Mike1979 Russia / CC BY-SA 3.0', file: 'BrahMos missile at Engineering Technologies 2012 01.jpg' },
  { id: 'agni', weight: 3, match: 'agni.?\\w*|ballistic missiles?|icbm|strategic forces|pralay|k-?4', credit: 'Defense Research and Development Organisation / GODL-India', file: 'Agni V Ballistic missile successfully launched on 15 September 2013 (6).jpg' },
  { id: 'akash-missile', weight: 2, match: 'akash\\w*|missiles?|drdo|air defence|rocket system|pinaka|sudarshan chakra', credit: 'DRDO / GODL-India', file: 'Akash Prime (1).jpg' },
  { id: 'drdo-radar', weight: 2, match: 'radars?|electronic warfare|surveillance', credit: 'Chamal Pathirana / CC BY-SA 3.0', file: 'Indra-I radar SriLanka.JPG' },
  { id: 's400', weight: 3, match: 's-?400|air defence systems?|triumf', credit: 'Aleksey Toritsyn / CC BY-SA 3.0', file: 'S-400 SAM during the Victory parade 2010.jpg' },
  { id: 'counter-drone', weight: 3, match: 'counter.?drones?|anti-?drones?|counter-?uas|bhargavastra', credit: 'Solar Defence / CC0', file: 'Bhargavastra.jpg' },
  { id: 'drone', weight: 2, match: 'drones?|uavs?|unmanned aerial|quadcopters?', credit: 'Vallabhdhootwtn / CC BY-SA 4.0', file: 'People watching drone.jpg' },
  { id: 'auv', weight: 3, match: 'underwater vehicles?|auvs?|underwater drones?|unmanned underwater', credit: 'Paul Esparon, Sunil Shah, Dr Timothy Nickels… / CC BY-SA 3.0', file: 'Blackghost.jpg' },
  { id: 'nbc-vehicle', weight: 1, match: 'drdo|defence technology|defence research', credit: 'PIB / GODL-India', file: 'CBRN Recce vehicle during Republic Day Parade 2017.jpg' },
  { id: 'bsf', weight: 3, match: 'bsf|border security force', credit: 'Partho72 / CC BY-SA 4.0', file: 'BSF in Ceremonial Dress.JPG' },
  { id: 'attari', weight: 3, match: 'attari|wagah|india[-–‑ ,]+pakistan|pakistan', credit: 'Kamran Ali / CC BY-SA 3.0', file: 'International border at Wagah - evening flag lowering ceremony.jpg' },
  { id: 'itbp', weight: 3, match: 'itbp|indo-?tibetan', credit: 'Ministry of Home Affairs / GODL-India', file: 'The Union Home Minister, Shri Rajnath Singh in a group photo with the ITBP Officers & personnel, during his visit to the 12th Battalion of Indo-Tibetan Border Police (ITBP), at Matli, Uttarkashi, in Uttarakhand.jpg' },
  { id: 'itbp-parade', weight: 3, match: 'itbp|indo-?tibetan|raising day', credit: 'Ministry of Home Affairs / GODL-India', file: 'The Union Home Minister, Shri Rajnath Singh inspecting the 56th Raising Day Parade of Indo-Tibetan Border Police (ITBP), at 39th Bn, ITBP, Lakhnawali Camp, Surajpur, Greater Noida on October 24, 2017.jpg' },
  { id: 'crpf', weight: 2, match: 'crpf|capf|paramilitary|central armed police|rapid action|cisf|ssb jawans?|maoists?|naxal\\w*', credit: 'Adven98 / CC BY-SA 4.0', file: '6 3 The RAF contingent saluting Sh Prakash Mishra DG CRPF during his farewell parade.jpg' },
  { id: 'srinagar-leh-snow', weight: 3, match: 'srinagar.?leh|zoji ?la|snowfall|ladakh|kargil|\\bleh\\b|\\blac\\b|galwan', credit: '100rabpec / CC BY-SA 3.0', file: 'On the way to LEH.jpg' },
  { id: 'nubra', weight: 3, match: 'nubra|ladakh|siachen base|\\bleh\\b', credit: 'Addy6697 / CC BY-SA 4.0', file: '5 Nubra valley.jpg' },
  { id: 'snow-road', weight: 2, match: 'border roads?|\\bbro\\b|snow|tunnels?|himalaya\\w*|arunachal|sela', credit: 'Ruchijhonsa / CC BY-SA 4.0', file: 'On route ladakh.jpg' },
  { id: 'parliament', weight: 2, match: 'parliament|lok sabha|rajya sabha|bill|sansad|elections?|constitution\\w*|delimitation|one nation', credit: 'Ministry of Parliamentary Affairs / GODL-India', file: 'Glimpses of the new Parliament Building, in New Delhi (2).jpg' },
  { id: 'rashtrapati', weight: 2, match: 'president murmu|president of india|rashtrapati|padma awards?|governors?|gallantry awards?|bharat ratna', credit: 'Ankur Panchbudhe from Pune, India / CC BY 2.0', file: 'Rashtrapati Bhavan, New Delhi (29473872940).jpg' },
  { id: 'rashtrapati-garden', weight: 1, match: 'cabinet|union cabinet|government', credit: 'Tamjeed Ahmed / CC BY-SA 4.0', file: 'Rashtrapati Bhavan, 2024.jpg' },
  { id: 'india-gate', weight: 1, match: 'india|national|delhi|kartavya', credit: 'Abhishekwanderer / CC BY-SA 4.0', file: 'India Gate, Rajpath Marg 02.jpg' },
  { id: 'flag', weight: 1, match: 'india\\w*|national|tricolour|independence day|republic day|self.?reliant|atmanirbhar', credit: 'Matthew T Rader / CC BY-SA 4.0', file: 'The Flag of India on Republic Day.jpg' },
  { id: 'supreme-court', weight: 3, match: 'supreme court|chief justice|\\bcji\\b|verdict|high court|judges?', credit: 'Subhashish Panigrahi / CC BY-SA 4.0', file: 'Supreme Court of India 01.jpg' },
  { id: 'un-hq', weight: 3, match: 'united nations|\\bun\\b|unsc|security council|unga|peacekeep\\w+|un charter', credit: 'Superbass / CC BY-SA 4.0', file: '2024-11-18-Headquarters of the United Nations-0605.jpg' },
  { id: 'un-hall', weight: 3, match: 'united nations|\\bun\\b|unga|un resolution|general assembly|un charter|envoy', credit: 'Mojnsen / CC BY-SA 4.0', file: 'United Nations General Assembly 2024.jpg' },
  { id: 'un-women-peacekeepers', weight: 3, match: 'peacekeep\\w+|unifil|undof|unmiss|blue helmets?', credit: 'MONUSCO Photos / CC BY-SA 2.0', file: '703A0789.jpg' },
  { id: 'equal-earth', weight: 3, match: 'equal.?area|maps?', credit: 'Strebe / CC BY-SA 4.0', file: 'Equal Earth projection SW.jpg' },
  { id: 'bharat-mandapam', weight: 2, match: 'bharat mandapam|brics|new delhi summit|india ai summit', credit: 'Ministry of Information and Broadcasting / GODL-India', file: 'Glimpses of Bharat Mandapam during the BRICS Summit 2026, in New Delhi on September 13, 2026.jpg' },
  { id: 'brics', weight: 3, match: 'brics', credit: 'Ministry of Information and Broadcasting / GODL-India', file: 'Bharat Mandapam during the BRICS Summit 2026, in New Delhi on September 13, 2026.jpg' },
  { id: 'hyderabad-house', weight: 2, match: 'jaishankar|\\bmea\\b|foreign (minister|policy|secretary)|bilateral|external affairs|diploma\\w+|ambassadors?|envoys?|egypt|uae|japan|france|russia|china|sri lanka|bangladesh|nepal|mauritius|strategic partnership|trade (deal|agreement|pact)|talks|ties|labour mobility|g-?20|sco|quad|summit|multilateral\\w*', credit: 'Aloofmanish / CC BY-SA 4.0', file: 'Hyderabad House, India Gate, New Delhi.jpg' },
  { id: 'eu', weight: 3, match: 'india.?eu\\b|\\beu\\b|european union|europe', credit: 'EmDee / CC BY-SA 4.0', file: 'Belgique - Bruxelles - Schuman - Berlaymont - 01.jpg' },
  { id: 'white-house', weight: 3, match: 'white house|united states|\\bu\\.?s\\.?\\b|trump|america\\w*|washington', credit: 'Martin Falbisoner / CC BY-SA 3.0', file: 'White House north side.JPG' },
  { id: 'crimea', weight: 3, match: 'crimea\\w*|kerch', credit: 'Росавтодор / CC BY 4.0', file: 'Крымский мост 13 сентября 2019 года (1).jpg' },
  { id: 'earth', weight: 2, match: 'climate|global|planet|cop3\\d|environment|earth|countries', credit: 'Harrison Schmitt / Apollo 17 / Public domain', file: 'The Blue Marble, AS17-148-22727.jpg' },
  { id: 'gslv', weight: 3, match: 'gslv\\w*|nvs.?\\w*|navic|satellites?|rocket launch', credit: 'Indian Space Research Organisation / GODL-India', file: 'GSLV-F14, INSAT-3DS - Lift off from SLP 01.jpg' },
  { id: 'gslv-pad', weight: 2, match: 'gslv\\w*|isro|space|launch vehicles?|cryogenic|semi-?cryogenic|rocket engines?', credit: 'Indian Space Research Organisation / GODL-India', file: 'GSLV F11 GSAT-7A campaign- Vehicle roll out 03.jpg' },
  { id: 'pslv', weight: 2, match: 'pslv\\w*|isro|space|launch vehicles?|sriharikota', credit: 'Indian Space Research Organisation / GODL-India', file: 'PSLV-CA-C29.jpg' },
  { id: 'isro-lander', weight: 3, match: 'chandrayaan\\w*|lunar|moon|lander|lupex', credit: 'Indian Space Research Organisation / GODL-India', file: 'Chandrayaan-3 Integrated Module going through Dynamic Testing 03.webp' },
  { id: 'gaganyaan-tvd1', weight: 3, match: 'gaganyaan|human spaceflight|astronauts?|crew escape', credit: 'ISRO,Dept of space, Govt of India / GODL-India', file: 'Gaganyaan vehicle used for TVD1 mission.webp' },
  { id: 'gaganyaan-parachute', weight: 3, match: 'gaganyaan|parachutes?|crew module|astronauts?', credit: 'ISRO,Dept of Space, Govtd of India / GODL-India', file: 'IADT2 in descent.webp' },
  { id: 'rbi', weight: 3, match: '\\brbi\\b|reserve bank|repo rate|monetary policy|banks?|forex|fx reserves|rate hikes?|inflation', credit: 'Subhrasingh / CC BY-SA 4.0', file: 'RBI Bhubaneswar.jpg' },
  { id: 'rupee', weight: 2, match: 'rupee|currency|forex|reserves|credit|loans?|upi|gst|tax\\w*|sme|msme|micro units?|small enterprises', credit: 'Reserve Bank of India / GODL-India', file: 'Banknote of india.png' },
  { id: 'bse', weight: 2, match: 'sensex|nifty|stock\\w*|market|econom\\w+|gdp|growth|investors?|bse|earnings|budget', credit: 'Niyantha Shekhar / CC BY 2.0', file: 'BSE - Bombay Stock Exchange Building.jpg' },
  { id: 'port', weight: 2, match: 'ports?|exports?|imports?|trade|shipping|shipments?|econom\\w+|tariffs?|logistics', credit: 'Jaxer / CC BY 3.0', file: 'Jawaharlal Nehru Trust Port.jpg' },
  { id: 'container-ship', weight: 2, match: 'supply.?chains?|shipping|sea lanes?|trade|maritime trade|red sea|hormuz|exports?', credit: 'NOAA / Public domain', file: 'Container ships President Truman (IMO 8616283) and President Kennedy (IMO 8616295) at San Francisco.jpg' },
  { id: 'shipyard', weight: 3, match: 'shipyards?|shipbuild\\w+|garden reach|grse|cochin shipyard|bidder|to build', credit: 'Ranjithsiji / CC BY-SA 3.0', file: 'Cochin Ship Yard Cranes.JPG' },
  { id: 'shipyard-launch', weight: 2, match: 'shipyards?|shipbuild\\w+|garden reach|grse|launched ship|warship launch\\w*', credit: 'Indian Navy / GODL-India', file: 'Launching of INS Visakhapatnam - 4.JPG' },
  { id: 'industrial-plant', weight: 2, match: 'manufactur\\w+|factor(y|ies)|industr\\w+|make in india|self.?reliant|fertili[sz]ers?|urea', credit: 'Natfert / CC BY 3.0', file: 'NFL Vijaipur Unit.jpg' },
  { id: 'solar', weight: 3, match: 'solar|green energy|renewables?|clean energy|green hydrogen|pm.?dhara|net zero', credit: 'Stausifr / CC BY-SA 3.0', file: 'AstonField-Solar-plant.jpg' },
  { id: 'wind', weight: 2, match: 'wind (power|energy|farm)|renewables?', credit: 'UY Scuti / CC BY-SA 3.0', file: 'A Wind turbine near Kanyakumari.jpg' },
  { id: 'nuclear', weight: 3, match: 'nuclear (power|energy|plant|reactors?)|reactors?|kudankulam|shanti act|atomic', credit: 'Petr Pavlicek/IAEA / Attribution', file: 'Kudankulam NPP.jpg' },
  { id: 'dam', weight: 3, match: 'dams?|narmada|river|hydro(?:power|electric)|indus waters?|water diversion|irrigation', credit: 'Vijayakumarblathur / CC BY-SA 4.0', file: 'Sardar sarovar dam, on the Narmada river (32).jpg' },
  { id: 'vande-bharat', weight: 3, match: 'railways?|vande bharat|bullet train|passenger trains?|express trains?|rail', credit: 'Harshul12345 / CC BY-SA 4.0', file: 'Vande Bharat Express around Mumbai.jpg' },
  { id: 'toll-road', weight: 2, match: 'highways?|expressways?|nhai|toll|road (project|safety|accident)\\w*', credit: 'In Transit / CC BY-SA 4.0', file: 'Hilalpur Toll Plaza.jpg' },
  { id: 'airport', weight: 2, match: 'airports?|aviation|civil airport|airlines?|udan|dgca', credit: 'Ravi Dwivedi / CC BY-SA 4.0', file: 'Delhi airport terminal 3 (cropped).jpg' },
  { id: 'wheat', weight: 3, match: 'grains?|wheat|farmers?|agricultur\\w+|msp|food|ration|\\bpds\\b|sarthak|kisan|crops?', credit: 'Indrapal Jangid / CC BY-SA 3.0', file: 'Wheat - panoramio (5).jpg' },
  { id: 'harvest', weight: 2, match: 'farmers?|agricultur\\w+|rural|poverty|inclusive|villages?|harvest|welfare', credit: 'Yann Forget / CC BY-SA 3.0', file: 'Woman harvesting wheat, Raisen district, Madhya Pradesh, India ggia version.jpg' },
  { id: 'semiconductor', weight: 3, match: 'semiconductors?|chips?|electronics|critical minerals', credit: 'J Doll / CC BY 3.0', file: 'Framed 100mm S (142157139).jpeg' },
  { id: 'chip', weight: 2, match: 'semiconductors?|chips?|electronics|\\bai\\b|artificial intelligence|quantum|technology', credit: 'Raimond Spekking / CC BY-SA 4.0', file: 'Laptop Acrobat Model NBD 486C, Type DXh2 - Parex-V9E on motherboard-9761.jpg' },
  { id: 'data-centre', weight: 2, match: '\\bai\\b|artificial intelligence|data|digital|statistic\\w*|cyber\\w*|supercomput\\w+|cloud computing', credit: 'Florian Hirzinger - www.fh-ap.com / CC BY-SA 3.0', file: 'CERN Server 03.jpg' },
  { id: 'hospital', weight: 3, match: 'aiims|hospitals?|health|medical|vaccines?|doctors?|ayushman|disease|virus', credit: 'Dr.saptarshi / Public domain', file: 'AIIMS central lawn.jpg' },
  { id: 'laboratory', weight: 2, match: 'research|scientists?|laborator\\w+|vaccines?|medicine|biotech\\w*|drug|science', credit: 'Majordoc / CC BY-SA 4.0', file: 'Toxicology Lab.jpg' },
  { id: 'classroom', weight: 3, match: 'schools?|education|teachers?|students?|exam\\w*|nep|universit\\w+|recruitment', credit: 'Billjones94 / CC BY-SA 4.0', file: 'A classroom of the CU, Kolkata.jpg' },
  { id: 'himachal', weight: 3, match: 'himachal|shimla|kullu|manali|uttarakhand', credit: 'dainismatisons / CC BY 2.0', file: 'Himalayas from Kullu Valley, Himachal Pradesh.jpg' },
  { id: 'hockey', weight: 3, match: 'hockey', credit: 'Ashlyak / CC BY-SA 3.0', file: 'Hockey Game.JPG' },
  { id: 'cricket', weight: 3, match: 'cricket\\w*|bcci|\\bicc\\b|\\bipl\\b|test match|\\bodi\\b|\\bt20\\b', credit: 'Ministry of Railways / GODL-India', file: 'A view of the league match of 53rd All India Railway Cricket Championship for men organized by Railway Board Sports Association, in New Delhi on March 04, 2008.jpg' },
  { id: 'archery', weight: 3, match: 'archer\\w*', credit: 'Wacky1976 / CC BY-SA 4.0', file: 'Archery Robin Hood X10 X27.jpg' },
  { id: 'running-track', weight: 3, match: 'athletics?|\\d+,?\\d*\\s?m\\b|sprint\\w*|marathon|javelin|runner|long jump|steeplechase|khelo india|cwg|commonwealth games', credit: 'Mk2010 / CC BY-SA 4.0', file: 'All-weather running track.jpg' },
  { id: 'kabaddi', weight: 3, match: 'kabaddi', credit: 'Avinashsatamraju / CC BY-SA 4.0', file: 'Kabaddi Game play(2273574).jpg' },
  { id: 'shooting', weight: 3, match: 'shooters?|shooting (?:world cup|championships?|team|medal)|air rifle|air pistol|rifle event|issf', credit: 'IndyMeister / CC BY-SA 4.0', file: 'Laser Run Targets 2023.jpg' },
  { id: 'badminton', weight: 3, match: 'badminton|bwf|shuttlers?', credit: 'Wilson Dias/Abr / CC BY 3.0 br', file: 'Badmintonpan.jpg' },
  { id: 'medal', weight: 2, match: 'medals?|(?:gold|silver|bronze) medal\\w*|wins? (?:gold|silver|bronze)|awards?|championships?', credit: 'Edgars Košovojs / CC BY-SA 3.0', file: '1980 Summer Olympics – Dainis Kūla gold medal.jpg' },
  { id: 'stadium', weight: 2, match: 'asian games|olympics?|sports?|youth games|national games|championships?|tournaments?|medal tally|stadium|khelo india|fifa|football', credit: 'Ministry of Youth Affairs and Sports / GODL-India', file: 'XIX Commonwealth Games-2010 Delhi The view of the Jawaharlal Nehru Stadium, in New Delhi on October 11, 2010.jpg' },
  { id: 'stadium-inside', weight: 2, match: 'asian games|commonwealth games|cwg|sports?|youth games|national games|championships?|khelo india|para(?:lympics?| athletes?| games)|athletics?', credit: 'Bhaumik J / CC BY 3.0', file: 'Jawaharlal Nehru Stadium1.jpg' },
  { id: 'oil-refinery', weight: 3, match: 'oil|crude|petroleum|refiner(y|ies)|lng|fuel', credit: 'Reliance Industries / CC BY-SA 4.0', file: 'Jamnagar Refinery.jpg' },
  { id: 'ncc', weight: 3, match: '\\bncc\\b|cadet corps', credit: 'Pulakit Singh / CC BY-SA 4.0', file: 'National Cadet Corps.jpg' },
  { id: 'army-snow', weight: 1, match: 'army|soldiers?|troops|jawans?|yudh abhyas', credit: 'Spc. Ashley M. Armstrong, 94th Army Air and… / Public domain', file: 'Yudh Abhyas 2010 IA reconnaissance mission training.jpg' },
];

/** When nothing in the story matches a photo, use a neutral one for its category. */
const FALLBACK: Record<CaCategory, string[]> = {
  Defence: ['tri-services', 'army-contingent', 'south-block', 'flag'],
  National: ['parliament', 'secretariat', 'india-gate', 'rashtrapati-garden', 'flag'],
  International: ['hyderabad-house', 'earth', 'bharat-mandapam', 'un-hq'],
  'Sci-Tech': ['laboratory', 'data-centre', 'chip', 'earth'],
  Economy: ['rupee', 'bse', 'port', 'industrial-plant'],
  'Sports & Awards': ['stadium', 'medal', 'stadium-inside', 'flag'],
};

export type CaImage = { url: string; credit: string; link: string };
export type CaStory = { category: string; headline: string; points: string[]; image_query?: string };

const photoUrl = (id: string) => `/media/ca/${id}.webp`;
const toImage = (p: CaPhoto): CaImage => ({
  url: photoUrl(p.id),
  credit: p.credit,
  link: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file.replace(/ /g, '_'))}`,
});

// The AI writes non-breaking hyphens and spaces; matching needs plain ones.
const plain = (s: string) => s.replace(/[\u2010-\u2015]/g, '-').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u2018\u2019]/g, "'");

const matchers = new Map(CA_PHOTOS.map((p) => [p.id, new RegExp(`(?<![\\w])(?:${p.match})(?![\\w])`, 'gi')]));

function hits(id: string, text: string): number {
  const found = plain(text).match(matchers.get(id)!) || [];
  return new Set(found.map((f) => f.toLowerCase())).size;
}

/** The headline counts most, then the subject the AI named, then the points. */
function score(p: CaPhoto, s: CaStory): number {
  const h = hits(p.id, s.headline);
  const q = hits(p.id, s.image_query || '');
  const b = hits(p.id, s.points.join(' . '));
  if (!h && !q && !b) return 0;
  const base = h ? 10 : q ? 6 : 3;
  // The subject usually comes first in a headline ("Hockey team wins..." is about hockey).
  const at = h ? plain(s.headline).search(matchers.get(p.id)!) : -1;
  const early = at >= 0 && at < s.headline.length * 0.35 ? 3 : 0;
  return p.weight * base + early + 3 * Math.min(h, 3) + 2 * Math.min(q, 2) + Math.min(b, 3);
}

/**
 * One photo per card, never the same one twice in a set. `recentUrls` are the photos of the last
 * few days: between photos that fit about equally well, the one not shown lately wins.
 */
export function pickCaPhotos(stories: CaStory[], recentUrls: string[] = []): (CaImage | null)[] {
  const recent = new Set(recentUrls);
  const used = new Set<string>();
  const result: (CaImage | null)[] = stories.map(() => null);

  const pairs: { i: number; p: CaPhoto; score: number }[] = [];
  stories.forEach((s, i) => {
    for (const p of CA_PHOTOS) {
      const v = score(p, s);
      if (v >= 9) pairs.push({ i, p, score: v - (recent.has(photoUrl(p.id)) ? 4 : 0) });
    }
  });
  // Best fits first, so a photo goes to the story it suits most.
  pairs.sort((a, b) => b.score - a.score || a.i - b.i);
  for (const { i, p } of pairs) {
    if (result[i] || used.has(p.id)) continue;
    used.add(p.id);
    result[i] = toImage(p);
  }

  stories.forEach((s, i) => {
    if (result[i]) return;
    const ids = (FALLBACK[s.category as CaCategory] || FALLBACK.National).filter((id) => !used.has(id));
    const id = ids.find((x) => !recent.has(photoUrl(x))) || ids[0];
    const p = CA_PHOTOS.find((x) => x.id === id);
    if (!p) return; // the card then shows its category emoji
    used.add(p.id);
    result[i] = toImage(p);
  });
  return result;
}
