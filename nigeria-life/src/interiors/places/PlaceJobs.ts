import type { Builder } from '../../world/kit/ArchKit';
import type { ArmPose } from '../../interactions/Poses';
import type { StaffSpec } from './PlaceInterior';

/**
 * Work done inside the places along the expressway: who takes people on there, and the tasks
 * one shift is made of, each at the counter, bed, desk or stage where it is done. The tasks are
 * acted out in turn and the shift is paid once, when the last is done. The rates, grades and
 * the record of work are the employer's in `jobs/employers.ts`.
 */

export interface WorkTask {
  /** Where the worker stands, and what they face, in the room's own space */
  at: [number, number];
  look: [number, number];
  arms: ArmPose;
  sit?: boolean;
  seconds: number;
  /** What was done, as it is finished */
  says: string;
}

export interface WorkSpec {
  employer: string;
  /** The one in charge, who takes people on and keeps the book */
  boss: StaffSpec;
  /** One shift, in words: "serve a customer at the counter" */
  shift: string;
  /** The word for one shift's work, and for those done: "shift", "shifts" */
  piece?: string;
  /** How the boss offers the work */
  offer: string;
  /** What someone just taken on is told */
  ready: string;
  tasks: WorkTask[];
  /** Anything more the work needs in the room (a teller's counter, a mixing desk) */
  build?(b: Builder): void;
}

const W = (employer: string, boss: StaffSpec, shift: string, offer: string, ready: string, tasks: WorkTask[], build?: (b: Builder) => void): WorkSpec => ({ employer, boss, shift, offer, ready, tasks, build });
const task = (at: [number, number], look: [number, number], arms: ArmPose, seconds: number, says: string, sit = false): WorkTask => ({ at, look, arms, seconds, says, sit });
const HALF = Math.PI / 2;

export const PLACE_WORK: Record<string, WorkSpec[]> = {
  'marina-towers': [W('first-bank-marina',
    { name: 'Mr Eze', title: 'Branch manager', at: [10, -1], facing: -HALF, outfit: 0x0f172a, gender: 'male', tie: true, says: 'Good afternoon. We need tellers who can count.' },
    'serve a customer at the teller\'s window',
    'The bank takes tellers on by the customer served',
    'Your window is the first one. Next customer!',
    [
      task([5.5, -4.6], [5.5, -3.5], 'reach', 2.5, 'You take the deposit slip and the bundle of cash.'),
      task([7, -4.6], [7, -3.5], 'carry', 3, 'The notes run through the counting machine: ₦250,000, correct.'),
      task([8.4, -4.6], [8.4, -5.8], 'reach', 2.5, 'Posted to the account, and the receipt prints.'),
      task([5.5, -4.6], [5.5, -3.5], 'greet', 1.5, '"Thank you for banking with us." The customer smiles.'),
    ],
    (b) => {
      // The teller's counter of the bank in the tower, glass to the ceiling of it
      b.box(0x1e3a8a, 5.2, 1.05, 0.9, 7, 0, -3.5).box(0xf8fafc, 5.3, 0.06, 1, 7, 1.05, -3.5).box(0xbfe3ff, 5.2, 1, 0.04, 7, 1.11, -3.5);
      b.box(0x0f172a, 0.5, 0.3, 0.4, 7, 1.11, -3.8).box(0x334155, 4, 0.75, 0.6, 7, 0, -5.9).box(0x38bdf8, 0.5, 0.32, 0.03, 8.4, 0.95, -5.6, { glow: true });
    }),
  ],
  'afrika-shrine': [W('new-afrika-shrine',
    { name: 'Femi', title: 'Bandleader', at: [-7.5, -4], facing: HALF, outfit: 0xf59e0b, gender: 'male', says: 'You fit blow horn? The band needs hands.' },
    'play a set with the band',
    'The band pays its session players by the set',
    'Horns are on the stand. We start on the downbeat.',
    [
      task([2, -4.6], [2, -7], 'carry', 4, 'You blow the horn line with the band; the hall is moving.'),
      task([6, -0.8], [6, -2], 'reach', 3, 'At the desk you bring the horns up over the drums.'),
      task([2, -4.6], [2, -7], 'wave', 3, 'The last chorus, and the whole Shrine sings it back.'),
    ],
    (b) => b.box(0x111827, 2.2, 0.9, 1, 6, 0, -2).box(0x22c55e, 2, 0.04, 0.8, 6, 0.91, -2, { glow: true })),
  ],
  'balogun-market': [W('balogun-textiles',
    { name: 'Alhaji Danjuma', title: 'Cloth wholesaler', at: [13, -1], facing: -HALF, outfit: 0xf8fafc, gender: 'male', says: 'My bales no dey carry themselves. You want work?' },
    'bring in the bales and sell some lace',
    'I pay my boys by the delivery',
    'The bales are by the gate. Bring them to Alhaja\'s stall.',
    [
      task([2, 9], [2, 10.4], 'reach', 1.4, 'You heave a bale of lace off the pile.'),
      task([8.2, 0.6], [7, -1], 'carry', 1.4, 'It thumps down by the cloth stall.'),
      task([2, 9], [2, 10.4], 'reach', 1.4, 'Another bale onto your head.'),
      task([8.2, 0.6], [7, -1], 'carry', 1.4, 'Down by the stall. Alhaja counts them.'),
      task([6, 0.8], [6, 2.2], 'talk', 3, '"Original Swiss lace, ₦24,000 a yard." The buyer takes five.'),
    ],
    (b) => { for (let i = 0; i < 6; i++) b.box([0xfef3c7, 0xe0f2fe, 0xfce7f3][i % 3], 1, 0.5, 0.7, 1.4 + (i % 2) * 1.1, Math.floor(i / 2) * 0.5, 10.6); }),
  ],
  'amala-shitta': [W('amala-shitta-surulere',
    { name: 'Mr Shitta', title: 'Kitchen manager', at: [9.4, -4.4], facing: -HALF, outfit: 0x15803d, gender: 'male', chef: true, says: 'Na hot work. You fit turn amala?' },
    'turn the amala and serve a plate',
    'The kitchen pays by the shift',
    'Wash your hands. The omorogun is by the pot.',
    [
      task([-5, -7.25], [-5, -8.1], 'reach', 4, 'You turn the amala with the omorogun over the gas till it is smooth and black.'),
      task([1.6, -6.35], [1.6, -5.5], 'reach', 2.5, 'Gbegiri and ewedu ladled over it, and assorted on top.'),
      task([-3.35, 0.15], [-4.6, -0.8], 'carry', 1.5, 'The plate goes down at the table: "Enjoy!"'),
    ]),
  ],
  'i-fitness': [W('i-fitness-lekki',
    { name: 'Mrs Ibru', title: 'Gym manager', at: [-6.7, 6.75], facing: Math.PI, outfit: 0xea580c, gender: 'female', says: 'Our trainers work by the session. Are you fit enough?' },
    'train a client',
    'Trainers are paid by the session',
    'Your client is on the treadmill.',
    [
      task([-5.8, -4.6], [-5.8, -6], 'talk', 3, 'You talk your client through five kilometres.'),
      task([5.2, 1.2], [4, 0], 'reach', 3, 'You spot them on the bench press: "Push! One more!"'),
      task([0, 4], [0, 2.5], 'wave', 3, 'You lead the class: "Up! Down! Again!"'),
    ]),
  ],
  'ikeja-city-mall': [W('shoprite-ikeja',
    { name: 'Mr Okafor', title: 'Store manager', at: [-11.5, -2], facing: HALF, outfit: 0xdc2626, gender: 'male', tie: true, says: 'We need cashiers and shelf staff. Smart ones.' },
    'work a till and fill a shelf',
    'The supermarket pays by the shift',
    'Till three is yours. Smile at the customers.',
    [
      task([-19, 3.9], [-18.15, 3.9], 'reach', 3, 'Beep, beep, beep: a whole trolley through the till.'),
      task([-19, 4.6], [-18.15, 4.6], 'carry', 2, 'Bagged, and the customer pays: ₦38,400.'),
      task([-20.95, -8], [-19.85, -8], 'reach', 3, 'Cartons of noodles stacked on the shelf, labels to the front.'),
    ]),
  ],
  'dangote-refinery': [W('dangote-refinery-ops',
    { name: 'Engr. Ade', title: 'Shift supervisor', at: [8, -6], facing: -HALF, outfit: 0xf8fafc, gender: 'male', says: 'Operators work by the shift. Hard hat, always.' },
    'run a shift in the control room',
    'Operators are paid by the shift',
    'Desk two is yours. Watch the crude unit.',
    [
      task([-3.5, -4.75], [-3.5, -6], 'reach', 4, 'You watch the crude unit\'s temperatures climb, and hold them.', true),
      task([3.5, -4.75], [3.5, -6], 'reach', 3, 'The hydrotreater pressure is balanced back into the green.', true),
      task([0, 1.6], [0, 0], 'reach', 3, 'Out on the floor, you check the valve by hand. Tight.'),
    ]),
  ],
  'chrisland-school': [W('chrisland-teacher',
    { name: 'Mr Adeyemi', title: 'Head teacher', at: [-7.9, 3.6], facing: 0, outfit: 0x7f1d1d, gender: 'male', tie: true, says: 'We are always looking for good teachers. Can you hold a class?' },
    'teach a lesson to SS2',
    'Teachers are paid by the day',
    'SS2 are waiting. Mathematics, simultaneous equations. Chalk is on the desk.',
    [
      task([-1.8, -12.7], [-1.8, -13.8], 'reach', 4, 'You work the equations on the board: x = 3, y = 1. Hands go up all over the class.'),
      task([-0.85, -10.2], [-1.8, -7], 'talk', 4, '"Who can tell me how we got y?" Adaeze can, and she gets it right.'),
      task([2.4, -12.4], [2.4, -11.6], 'reach', 4, 'You mark the exercise books at your desk: most of SS2 got it right.'),
    ]),
  ],
  'greensprings-school': [W('greensprings-teacher',
    { name: 'Dr Bankole', title: 'Head teacher', at: [-7.9, 3.6], facing: 0, outfit: 0x166534, gender: 'male', tie: true, says: 'We are always looking for good teachers. Can you hold a class?' },
    'teach a lesson to SS2',
    'Teachers are paid by the day',
    'SS2 are waiting. Mathematics, simultaneous equations. Chalk is on the desk.',
    [
      task([-1.8, -12.7], [-1.8, -13.8], 'reach', 4, 'You work the equations on the board: x = 3, y = 1. Hands go up all over the class.'),
      task([-0.85, -10.2], [-1.8, -7], 'talk', 4, '"Who can tell me how we got y?" Adaeze can, and she gets it right.'),
      task([2.4, -12.4], [2.4, -11.6], 'reach', 4, 'You mark the exercise books at your desk: most of SS2 got it right.'),
    ]),
  ],
  'chevron-hq': [W('chevron-engineer',
    { name: 'Mrs Adebayo', title: 'HR manager', at: [10.0, -5.0], facing: HALF * 2, outfit: 0x0c4a6e, gender: 'female', says: 'We take on qualified engineers only. Show me your certificate.' },
    'work a day on the engineering floor',
    'Engineers are paid by the day',
    'Your desk is by the window. The Agbami data is waiting.',
    [
      task([-13, -7.25], [-13, -8], 'reach', 4, 'You run the reservoir model: pressure holding, output steady.', true),
      task([-10, -4.25], [-10, -5], 'reach', 4, 'The facilities report checked and signed off.', true),
      task([6, 5.0], [6, 3.5], 'talk', 3, 'You walk the visitors round the platform model: "This is where the oil comes from."'),
    ]),
  ],
  lasuth: [W('lasuth-nursing',
    { name: 'Matron Okoro', title: 'Matron', at: [10.6, -4.2], facing: -HALF, outfit: 0x1e40af, gender: 'female', says: 'The ward needs nurses. Are you trained?' },
    'do a ward round',
    'Nurses are paid by the shift',
    'Bed one first. Gloves on.',
    [
      task([5.55, -8.4], [4.2, -9.2], 'reach', 3, 'Bed one: temperature 37.2, blood pressure 120 over 80.'),
      task([8.55, -8.4], [7.2, -9.2], 'reach', 3, 'Bed two: the drip changed, the injection given. The patient thanks you.'),
      task([8.7, -4.45], [8.7, -5.4], 'reach', 3, 'All of it written on the chart at the nurses\' station.'),
    ]),
  ],
  'ladipo-auto': [W('ladipo-mechanic',
    { name: 'Baba Ladipo', title: 'Workshop owner', at: [2.4, 2], facing: HALF, outfit: 0x78350f, gender: 'male', says: 'I take apprentices. Your hand must be strong.' },
    "fix a customer's car",
    'I pay by the car fixed',
    'The Camry on the jack is yours. It is overheating.',
    [
      task([4.2, 6.2], [5.5, 6.2], 'reach', 3, 'Bonnet up. The fault: a worn fan belt.'),
      task([-3.1, -8.5], [-4.6, -8.5], 'reach', 2, "A new fan belt from Alhaji's shop."),
      task([4.2, 6.2], [5.5, 6.2], 'reach', 4, 'Fitted, tightened, and the engine purrs.'),
    ]),
  ],
  'computer-village': [W('cv-phone-repair',
    { name: 'Oga Chinedu', title: 'Shop owner', at: [-5.6, 5.2], facing: HALF, outfit: 0x1d4ed8, gender: 'male', says: 'My table needs another engineer. You get steady hand?' },
    'repair a phone at the table',
    'I pay by the phone repaired',
    'The cracked one on the mat is yours.',
    [
      task([-5.3, -0.25], [-5.3, 1], 'reach', 3, 'Heat pad, pick, and the cracked screen lifts off.'),
      task([-5.3, -0.25], [-5.3, 1], 'reach', 4, 'The new screen fitted and sealed.'),
      task([-5.3, -0.25], [-5.3, 1], 'greet', 2, 'It turns on. The customer: "Like new!"'),
    ]),
  ],
  'radio-house': [W('naijafm-radio',
    { name: 'Mr Bankole', title: 'Station manager', at: [7, 5], facing: -HALF, outfit: 0x111827, gender: 'male', tie: true, says: 'You get voice for radio? Let me hear you.' },
    'present a segment on air',
    'The station pays by the segment',
    'You are on after the news. Mic two.',
    [
      task([-1, -4], [-1, -5], 'talk', 4, '"Third Mainland is locked; use Carter Bridge." The traffic is read.', true),
      task([-1, -4], [-1, -5], 'reach', 3, 'The next song is up, and a caller from Ikorodu is on the line.', true),
      task([-5, 6.3], [-5, 5], 'reach', 2, 'The adverts logged with the producer.'),
    ]),
  ],
  'eko-grand-hotel': [W('eko-grand-staff',
    { name: 'Mr Lawal', title: 'Hotel manager', at: [-9.5, -3], facing: HALF, outfit: 0xb45309, gender: 'male', tie: true, says: 'Five-star service. Can you give it?' },
    'look after guests for a shift',
    'The hotel pays by the shift',
    'Reception first, then room 204.',
    [
      task([-3.5, -7], [-3.5, -6], 'reach', 3, 'A guest checked in: passport, key card, "Welcome to Eko Grand."'),
      task([10.5, 7.3], [11.1, 7.3], 'reach', 4, 'Towels rolled and stacked for the guests by the pool.'),
      task([-7.75, 4.3], [-6.9, 3.6], 'carry', 2, 'Seafood okra served at table two.'),
    ]),
  ],
  'chop-express': [W('chop-express-crew',
    { name: 'Mr Ibe', title: 'Branch manager', at: [6.2, -6.6], facing: 0, outfit: 0xdc2626, gender: 'male', says: 'Crew wanted. Fast hands, clean hands.' },
    'serve orders on the counter',
    'Crew are paid by the shift',
    'Cap on. You are on the jollof.',
    [
      task([2.6, -9.2], [2.6, -10.2], 'reach', 3, 'Jollof scooped, and a chicken thigh out of the fryer.'),
      task([0.4, -5.6], [0.4, -4.6], 'carry', 2, 'Packed for takeaway: "Order 47!"'),
      task([-5.4, 1.9], [-5.4, 0.9], 'reach', 2, 'Table three wiped clean.'),
    ]),
  ],
  'abuja-town-office': [W('abuja-offices',
    { name: 'Mrs Amina', title: 'Office manager', at: [6.2, -2.2], facing: -HALF, outfit: 0x1e3a8a, gender: 'female', says: 'We need someone at a desk. The Jobs app has the rest of the openings.' },
    'work a shift at the desk',
    'The office pays by the shift, and the job is in the Jobs app',
    'Your desk is the one by the window. The post is on it.',
    [
      task([5, -2.4], [5, -1], 'reach', 3, 'The morning post opened and sorted.', true),
      task([0, -3.6], [0, -5], 'talk', 3, 'A visitor signed in and sent up.'),
      task([5, -2.4], [5, -1], 'reach', 3, 'The letters filed. The shift is done.', true),
    ]),
  ],
  'port_harcourt-town-office': [W('ph-offices',
    { name: 'Mr Tamuno', title: 'Office manager', at: [6.2, -2.2], facing: -HALF, outfit: 0x1e3a8a, gender: 'male', tie: true, says: 'Sit down. There is work, and it is on the Jobs app too.' },
    'work a shift at the desk',
    'The office pays by the shift, and the job is in the Jobs app',
    'Your desk is ready. Start with the post.',
    [
      task([5, -2.4], [5, -1], 'reach', 3, 'The morning post opened and sorted.', true),
      task([0, -3.6], [0, -5], 'talk', 3, 'A visitor signed in and sent up.'),
      task([5, -2.4], [5, -1], 'reach', 3, 'The letters filed. The shift is done.', true),
    ]),
  ],
  // ---- Abuja
  'national-hospital-abuja': [W('nha-nursing',
    { name: 'Matron Danjuma', title: 'Matron', at: [10.6, -4.2], facing: -HALF, outfit: 0x1e40af, gender: 'female', says: 'The capital\'s wards are full. Are you a nurse?' },
    'do a ward round',
    'Nurses are paid by the shift',
    'Bed one first. Wash your hands.',
    [
      task([5.55, -8.4], [4.2, -9.2], 'reach', 3, 'Bed one: temperature 38.1. You tell the doctor, and the fever drip goes up.'),
      task([8.55, -8.4], [7.2, -9.2], 'reach', 3, 'Bed two: the dressing changed, the patient sitting up and asking for pap.'),
      task([8.7, -4.45], [8.7, -5.4], 'reach', 3, 'Everything written on the chart at the nurses\' station.'),
    ]),
  ],
  'transcorp-hilton': [W('hilton-guest-services',
    { name: 'Mrs Okafor', title: 'Duty manager', at: [-10.2, -2], facing: HALF, outfit: 0x0c4a6e, gender: 'female', says: 'Ministers sleep here. Can you look after them?' },
    'look after guests for a shift',
    'The hotel pays by the shift',
    'The front desk first. A delegation is arriving from the airport.',
    [
      task([-3, -7], [-3, -5.6], 'reach', 3, 'A guest checked in: passport, key card, "Welcome to Transcorp Hilton."'),
      task([3.2, -6.2], [2, -7], 'carry', 3, 'Two suitcases loaded on the trolley and taken up to the ninth floor.'),
      task([-4.6, 4.6], [-6, 3], 'carry', 2, 'Pepper soup and pounded yam served at the buffet table.'),
    ]),
  ],
  'wuse-market': [W('wuse-foodstuff',
    { name: 'Hajiya Binta', title: 'Foodstuff wholesaler', at: [-11.2, -1], facing: HALF, outfit: 0x15803d, gender: 'female', says: 'The lorry from Kano don land. You fit carry bag?' },
    'bring the rice in and sell some beans',
    'I pay by the load',
    'The bags are by the gate. Bring them to my stall.',
    [
      task([8.4, 8.6], [10, 8.6], 'reach', 1.6, 'A 50 kg bag of rice lifted off the pile.'),
      task([-2, -4.5], [-2, -6], 'carry', 1.6, 'It thumps down at Hajiya Binta\'s stall.'),
      task([8.4, 8.6], [10, 8.6], 'reach', 1.6, 'Another bag onto your head.'),
      task([-2, -4.5], [-2, -6], 'carry', 1.6, 'Down at the stall. Hajiya counts them.'),
      task([-6, 0.6], [-6, 2], 'talk', 3, '"Honey beans, ₦2,500 a derica." The customer takes four.'),
    ],
    (b) => { for (let i = 0; i < 6; i++) b.box([0xf5f5f4, 0xfde68a][i % 2], 0.9, 0.45, 0.6, 10.2 + (i % 2) * 1, Math.floor(i / 2) * 0.45, 8.6); }),
  ],
  'abuja-passport': [W('abuja-immigration',
    { name: 'Comptroller Bello', title: 'Passport comptroller', at: [6.6, 1], facing: -HALF, outfit: 0x166534, gender: 'male', cap: true, says: 'The Service is recruiting. Can you keep a queue moving?' },
    'work the passport counter',
    'The Service pays by the shift',
    'Window two is yours. The capture machine is on.',
    [
      task([-2, -6], [-2, -5], 'reach', 3, 'Biometrics captured: ten fingers, and a photo against the white wall.'),
      task([4, -5.2], [4, -4], 'reach', 3, 'The file checked against the NIN record. Approved.'),
      task([-5.6, -6], [-5.6, -5], 'talk', 3, 'A green booklet handed over: "Check your name, and sign here."'),
    ]),
  ],
  'national-assembly': [W('nass-security',
    { name: 'Mr Garba', title: 'Chief security officer', at: [-9.6, 4], facing: HALF, outfit: 0x111827, gender: 'male', cap: true, says: 'Nobody enters this chamber without a pass. Can you hold the line?' },
    'work a security shift',
    'Security is paid by the shift',
    'Take the gate first. Check every bag.',
    [
      task([-1.6, 8.2], [0, 8.2], 'reach', 3, 'A visitor\'s bag checked at the door, and the gallery pass stamped.'),
      task([9.6, -6], [8, -6], 'greet', 3, 'The corridor patrolled. All clear, and the mace is on its table.'),
      task([-4.5, -4.6], [-3, -6], 'talk', 3, 'Reported to the Sergeant-at-Arms: "All quiet, sir."'),
    ]),
  ],
  // ---- Port Harcourt
  upth: [W('upth-nursing',
    { name: 'Matron Briggs', title: 'Matron', at: [3.6, -1.4], facing: -HALF, outfit: 0x0e7490, gender: 'female', says: 'The ward needs hands. Are you trained?' },
    'do a ward round',
    'Nurses are paid by the shift',
    'Start with the bed by the window. Gloves on.',
    [
      task([-6, 2.3], [-6, 3.8], 'reach', 3, 'Bed one: temperature 37.4, blood pressure 130 over 85.'),
      task([0, 2.3], [0, 3.8], 'reach', 3, 'Bed three: the drip changed and the antibiotics given.'),
      task([2.3, -5.3], [1, -6.2], 'reach', 3, 'All of it written on the chart at the triage desk.'),
    ]),
  ],
  'mile-one-market': [W('mile-one-seafood',
    { name: 'Mama Ibiere', title: 'Seafood seller', at: [-11.2, -1], facing: HALF, outfit: 0x0891b2, gender: 'female', says: 'The canoe don bring periwinkle from Bonny. Come and help me.' },
    'carry the seafood in and sell to a customer',
    'I pay by the load',
    'The baskets are by the gate. Bring them to the stall.',
    [
      task([8.4, 8.6], [10, 8.6], 'reach', 1.6, 'A basket of periwinkle lifted off the pile.'),
      task([-2, -4.5], [-2, -6], 'carry', 1.6, 'It goes down at the stall, still wet from the creek.'),
      task([-4.4, 2.8], [-4.4, 4], 'reach', 3, 'A basin of periwinkle tails cut for the native soup.'),
      task([-8, -4.5], [-8, -6], 'talk', 3, '"Fresh crayfish, ₦3,000 a mudu." The customer takes two.'),
    ],
    (b) => { for (let i = 0; i < 6; i++) b.cylinder([0x78350f, 0x92400e][i % 2], 0.4, 0.45, 10.2 + (i % 2) * 1, 0, 8 + Math.floor(i / 2) * 0.6, { sides: 10 }); }),
  ],
  'mama-ibinabo': [W('ibinabo-kitchen',
    { name: 'Aunty Tonye', title: 'Kitchen manager', at: [7.6, -3], facing: -HALF, outfit: 0x7c2d12, gender: 'female', chef: true, says: 'Mama\'s soups sell out by two. You fit cook?' },
    'cook and serve a table',
    'The kitchen pays by the shift',
    'Apron on. The fisherman soup is on the middle fire.',
    [
      task([-4, -6.6], [-4, -7.6], 'reach', 4, 'The pot stirred: the fish, the prawns, the periwinkle and the uziza.'),
      task([1.6, -6.4], [1.6, -5.5], 'reach', 2.5, 'Fisherman soup dished into a bowl, with starch beside it.'),
      task([1.2, 0.5], [0, 0], 'carry', 1.5, 'The bowl goes down at the table: "Enjoy, my brother!"'),
    ]),
  ],
  'ph-mall': [W('shoprite-ph',
    { name: 'Mr Wokoma', title: 'Store manager', at: [-10.6, 3], facing: HALF, outfit: 0xdc2626, gender: 'male', tie: true, says: 'We need cashiers and shelf staff. Sharp ones.' },
    'work a till and fill a shelf',
    'The supermarket pays by the shift',
    'Till two is yours. Smile at the customers.',
    [
      task([-3, -1], [-3, -2], 'reach', 3, 'Beep, beep, beep: a whole trolley through the till. The customer pays ₦24,600.'),
      task([-4.5, -4.6], [-4.5, -6], 'carry', 3, 'Cartons of Indomie stacked on the shelf, labels to the front.'),
      task([-1, -4.6], [-1, -6], 'reach', 2, 'Prices checked on the drinks shelf, and the Malta re-tagged.'),
    ]),
  ],
  'ph-passport': [W('ph-immigration',
    { name: 'Comptroller Amadi', title: 'Passport comptroller', at: [6.6, 1], facing: -HALF, outfit: 0x166534, gender: 'male', cap: true, says: 'The Service is recruiting. Can you keep a queue moving?' },
    'work the passport counter',
    'The Service pays by the shift',
    'Window two is yours. The capture machine is on.',
    [
      task([-2, -6], [-2, -5], 'reach', 3, 'Biometrics captured: ten fingers, and a photo against the white wall.'),
      task([4, -5.2], [4, -4], 'reach', 3, 'The file checked against the NIN record. Approved.'),
      task([-5.6, -6], [-5.6, -5], 'talk', 3, 'A green booklet handed over: "Check your name, and sign here."'),
    ]),
  ],
  'ikeja-gra': [W('gra-interiors',
    { name: 'Mrs Bello', title: 'Interior designer', at: [6.5, -5.5], facing: -HALF, outfit: 0x7c3aed, gender: 'female', says: 'I design homes in the GRA. I need a decorator with taste.' },
    'design a room for a client',
    'Decorators are paid by the room',
    'The client wants a living room by Friday.',
    [
      task([0, -6.8], [0, -7.9], 'reach', 3, 'Fabric and paint swatches pinned on the mood board.'),
      task([3, -3.25], [3, -4], 'reach', 4, 'The plan drawn: POP ceiling, gold curtains, a cream rug.', true),
      task([4.5, 1.5], [6, 1.5], 'talk', 3, 'You show the client the plan: "I love it! Start on Monday."'),
    ]),
  ],
};

/** Which place each of these employers works out of */
export const WORKPLACE: Record<string, string> = Object.fromEntries(Object.entries(PLACE_WORK).flatMap(([key, works]) => works.map((w) => [w.employer, key])));

/**
 * Work in the airport's own hall (its coordinates): agents at the check-in counters, screeners at the
 * security lanes. The cards keep the old place's key, mmia-terminal, so the jobs app and the book find them.
 */
export const AIRPORT_WORK: WorkSpec[] = [
  W('dana-checkin-desk',
    { name: 'Mrs Coker', title: 'Duty manager', at: [-26.6, 8.6], facing: HALF, outfit: 0x0b7a43, gender: 'female', says: 'Check-in agents work by the flight. Can you smile at 5 am?' },
    'check in a flight\'s passengers',
    'Agents are paid by the flight checked in',
    'Counter three is free. The Abuja flight is open.',
    [
      task([-17.5, 3.4], [-17.5, 5.2], 'reach', 2.5, 'Passport and ticket checked against the list. "Window or aisle?"'),
      task([-16.4, 3.4], [-16.05, 4.4], 'carry', 2.5, 'The bag goes on the scale: 19 kg, tagged and sent down the belt.'),
      task([-17.5, 3.4], [-17.5, 5.2], 'reach', 2, '"Gate 1, boarding at three." The boarding pass prints.'),
    ]),
  W('faan-aviation-sec',
    { name: 'Commander Yusuf', title: 'AVSEC commander', at: [7.6, 4.6], facing: -HALF, outfit: 0x0f172a, gender: 'male', cap: true, says: 'Security is a serious job. Are you serious?' },
    'screen passengers at the checkpoint',
    'Screeners are paid by the shift',
    'Lane two is yours. Nothing gets past us.',
    [
      task([1.55, 4.6], [2.3, 4.6], 'reach', 2.5, 'Belt, phone and keys checked in the tray.'),
      task([1.55, 2.3], [1.2, 2.3], 'reach', 2.5, 'On the X-ray: a laptop, a charger, a tin of milk. Clear.'),
      task([3.8, 0.9], [3.8, 2.3], 'greet', 2.5, 'The arch beeps; you wand the passenger. Only a coin. "Go on, safe flight."'),
    ]),
];

// The airport's work is listed with the others: "Go" rides to the terminal
for (const w of AIRPORT_WORK) WORKPLACE[w.employer] = 'mmia-terminal';
