import * as THREE from 'three';
import { Activity, type ActivityEvent } from './Activity';
import { HumanMeshBuilder, type HumanConfig } from '../graphics/HumanMeshBuilder';
import { InteriorManager } from '../interiors/InteriorManager';
import { PlaceActions, type PlaceHost } from '../destinations/PlaceActions';
import type { PlaceInterior } from '../interiors/places/PlaceInterior';

/**
 * Stories: five storylines told in episodes, out in Lagos. An episode starts with a phone call
 * (what happened last time, then what is wanted now); the player goes to the place by their own
 * car on the road arrows, by cab, or on foot behind the marker; the person waits inside; the talk
 * is close up, and what the player answers is remembered: later episodes are told by it, and the
 * last one ends by it. Then the end card, and the next episode finds the player the next day.
 */

export type StoryKind = 'Career' | 'Love' | 'Money' | 'Fame' | 'Adventure';
type Flags = Record<string, string>;
type Told = string | ((f: Flags) => string);

export interface Choice {
  label: string;
  /** Remembered: later lines and endings read it */
  set?: Flags;
  /** What the player did, for the next episode's "last time" */
  remember: string;
  /** Their answer back, before the next question (or before they close) */
  reply: Told;
  /** Closer to the caller (Ties) */
  warm?: number;
}

export interface Beat {
  text: Told;
  choices: Choice[];
}

export interface Episode {
  title: string;
  /** The caller's words on the phone */
  call: Told;
  place: string;
  who: string;
  role: string;
  avatar: string;
  look: HumanConfig;
  talk: Beat[];
  /** The last thing said before the end card */
  close: Told;
  pay: number | ((f: Flags) => number);
  /** The line on the end card */
  card: Told;
}

export interface Storyline {
  id: string;
  kind: StoryKind;
  title: string;
  icon: string;
  blurb: string;
  caller: { name: string; role: string; avatar: string };
  episodes: Episode[];
}

const look = (gender: 'male' | 'female', outfit: HumanConfig['outfit'], outfitColor: number, hairstyle: HumanConfig['hairstyle']): HumanConfig => ({ gender, username: '', outfit, outfitColor, hairstyle, lod: 'street' });
const told = (t: Told, f: Flags): string => (typeof t === 'function' ? t(f) : t);

export const STORYLINES: Storyline[] = [
  {
    id: 'story-career', kind: 'Career', title: 'The Marina Offer', icon: '💼',
    blurb: 'A fintech on the Marina wants you. The question is what kind of worker you will be.',
    caller: { name: 'Mrs Funmi Adebayo', role: 'Head of People, KudiBridge', avatar: '👩🏾‍💼' },
    episodes: [
      {
        title: 'The Interview',
        call: 'Good afternoon. This is Funmi Adebayo from KudiBridge. Somebody forwarded your CV and our founder liked it. Can you come to Marina Towers today? Wear your confidence, we have enough suits.',
        place: 'marina-towers', who: 'Mrs Funmi Adebayo', role: 'Head of People, KudiBridge', avatar: '👩🏾‍💼',
        look: look('female', 'peplum_skirt', 0x1e3a8a, 'bob_wig'),
        talk: [
          {
            text: 'Welcome. One question before the founder sees you. Your CV says you "led a team of twelve". Tell me about the twelve.',
            choices: [
              { label: '😅 Honestly, it was three of us', set: { cv: 'honest' }, remember: 'You told Funmi the truth about your CV.', reply: 'Three. Thank you. You would not believe how many twelves walk in here and cannot name one of them.', warm: 4 },
              { label: '😎 Twelve, and every one a star', set: { cv: 'bluff' }, remember: 'You stood by the twelve on your CV.', reply: 'Hm. Twelve stars. Our founder will love that. I will make a note.' },
            ],
          },
          {
            text: (f) => f.cv === 'honest' ? 'Last one. If the app goes down at 2 a.m. on salary day, where are you?' : 'Last one, star leader. If the app goes down at 2 a.m. on salary day, where are your twelve?',
            choices: [
              { label: '💻 At my laptop, fixing it', set: { night: 'yes' }, remember: 'You promised to be there at 2 a.m.', reply: 'That is the answer. Not the right one for your sleep, but the right one here.' },
              { label: '📞 Asleep, with my phone on loud', set: { night: 'phone' }, remember: 'You said you would sleep, with the phone on loud.', reply: 'Honest. Rest is not a crime. As long as the phone truly rings.' },
            ],
          },
        ],
        close: 'Go home and wait for my call. In Lagos, "we will get back to you" usually means no. From me, it means wait.',
        pay: 15_000, card: (f) => f.cv === 'honest' ? 'You walked in with the truth. Funmi will remember that.' : 'Twelve stars on your CV. Let us hope nobody counts them.',
      },
      {
        title: 'Computer Village',
        call: (f) => `Funmi again. ${f.cv === 'honest' ? 'The founder liked that you did not pad your CV.' : 'The founder wants to meet your famous twelve some day.'} First test: our office laptops are going missing and coming back as "refurbished" from Computer Village. Go and see a supplier called Chinedu. Find out who is selling them.`,
        place: 'computer-village', who: 'Chinedu', role: 'Laptop dealer, Computer Village', avatar: '👨🏾‍💻',
        look: look('male', 'casual_tee', 0x111827, 'fade'),
        talk: [
          {
            text: 'My guy! KudiBridge laptops? Fine machines. I get them from somebody inside your office. Listen: you look like person wey sabi. ₦150,000 for you every month, you close your eyes, everybody happy.',
            choices: [
              { label: '🙅🏾 No. Who is your person inside?', set: { bribe: 'refused' }, remember: 'You refused Chinedu\'s ₦150,000.', reply: 'Ehen. Principle. Okay. The person is the IT manager, Ola. Do not say I said it.', warm: 4 },
              { label: '🤝🏾 Let me think about it…', set: { bribe: 'tempted' }, remember: 'You let Chinedu think you could be bought.', reply: 'Think fast. Ola from your IT does not think, he just collects. Ah, I have said too much.' },
            ],
          },
          {
            text: 'So what will you tell your oga?',
            choices: [
              { label: '📝 Everything, with Ola\'s name', set: { report: 'full' }, remember: 'You told Funmi everything, Ola included.', reply: 'Hmm. Then I will find a new supplier. Lagos is big.' },
              { label: '🤐 Only that it happens', set: { report: 'half' }, remember: 'You kept Ola\'s name to yourself.', reply: 'Wise. In Lagos, a name is a heavy load to carry.' },
            ],
          },
        ],
        close: 'Go well. And if you change your mind about that ₦150k, you know where the Village is.',
        pay: 25_000, card: (f) => f.bribe === 'refused' ? 'You turned down easy money in Computer Village.' : 'Easy money winked at you. You did not wink back, yet.',
      },
      {
        title: 'The Rooftop Launch',
        call: (f) => `Funmi here. ${f.report === 'full' ? 'Ola is gone. Security walked him out this morning, and the laptops have stopped walking.' : 'The laptops keep walking. Somebody is still selling them.'} Tonight is the KudiBridge launch at the Ivory Rooftop. Tunde, our founder, wants a word with you. Come.`,
        place: 'ivory-rooftop', who: 'Tunde Bakare', role: 'Founder, KudiBridge', avatar: '🧑🏾‍💼',
        look: look('male', 'lecturer_suit', 0x0f172a, 'short_crop'),
        talk: [
          {
            text: (f) => f.cv === 'honest' && f.bribe === 'refused'
              ? 'So you are the one who told the truth in the interview and turned down Chinedu\'s money. In this city that is rarer than light at night. I want you running operations.'
              : f.bribe === 'tempted'
                ? 'Chinedu told a friend of mine you "thought about it". Thinking is not doing. But in my company, it is close. I can give you a junior role, on trial.'
                : 'Funmi speaks well of you. You still have things to prove, but I like people who show up. There is a role for you.',
            choices: [
              { label: '🙏🏾 I accept, sir', set: { end: 'accepted' }, remember: 'You took the job at KudiBridge.', reply: 'Good. Monday, 8 a.m. Not Lagos 8 a.m., real 8 a.m.', warm: 6 },
              { label: '🤔 I want more money first', set: { end: 'haggled' }, remember: 'You asked Tunde for more money.', reply: (f) => f.bribe === 'refused' ? 'Someone who refuses bribes can ask for a raise. Fine. Twenty percent more.' : 'Bold. Prove yourself and we will talk money in three months.' },
            ],
          },
        ],
        close: 'Enjoy the party. The small chops are free; the future is not.',
        pay: (f) => (f.cv === 'honest' && f.bribe === 'refused' ? 250_000 : f.bribe === 'tempted' ? 80_000 : 150_000),
        card: (f) => f.cv === 'honest' && f.bribe === 'refused' ? 'Operations lead at KudiBridge: earned straight.' : f.bribe === 'tempted' ? 'A junior role, on trial. The Village remembers.' : 'You are in at KudiBridge. Now the real work.',
      },
    ],
  },
  {
    id: 'story-love', kind: 'Love', title: 'Jollof and Questions', icon: '❤️',
    blurb: 'Aunty Kemi has found "a fine girl from a good home". Tolani has her own ideas.',
    caller: { name: 'Aunty Kemi', role: 'Your mother\'s best friend', avatar: '👵🏾' },
    episodes: [
      {
        title: 'Freedom Park',
        call: 'My dear! It is Aunty Kemi. How is your body? Listen, there is a girl, Tolani, a pharmacist, God-fearing, beautiful. I have told her you are a serious person. She is at Freedom Park now. Go! Do not disgrace me.',
        place: 'freedom-park', who: 'Tolani', role: 'Pharmacist, Yaba', avatar: '👩🏾',
        look: look('female', 'casual_blouse', 0xec4899, 'braids'),
        talk: [
          {
            text: 'So you are Aunty Kemi\'s "serious person". She told me you have a house in Lekki and drive a Benz. Do you?',
            choices: [
              { label: '😂 Aunty Kemi exaggerates', set: { first: 'truth' }, remember: 'You laughed off Aunty Kemi\'s stories and told Tolani the truth.', reply: 'Thank God. The last one she sent me said he owned a refinery. He owned a generator.', warm: 4 },
              { label: '😏 Something like that', set: { first: 'show' }, remember: 'You let Tolani believe Aunty Kemi\'s stories.', reply: 'Mm-hm. We will see that Benz one day then.' },
            ],
          },
          {
            text: 'What do you actually like about Lagos?',
            choices: [
              { label: '🍲 The food, every corner', set: { likes: 'food' }, remember: 'You told her you live for Lagos food.', reply: 'Then you will take me to Amala Shitta. Next time. If there is a next time.' },
              { label: '🌆 The hustle, nobody sleeps', set: { likes: 'hustle' }, remember: 'You told her you love the Lagos hustle.', reply: 'A hustler. My mother will either love you or pray for you.' },
            ],
          },
        ],
        close: 'I have a shift in an hour. You can have my number. Do not make me regret it.',
        pay: 0, card: (f) => f.first === 'truth' ? 'Tolani liked that you laughed at Aunty Kemi\'s stories.' : 'Tolani is waiting to see that Benz.',
      },
      {
        title: 'Lunch at Amala Shitta',
        call: (f) => `Ah, you this boy! Tolani called me laughing. ${f.first === 'truth' ? 'She said you are "refreshingly honest". I said, of course, I raised you small.' : 'She asked about your Benz. Which Benz? Do not let me down.'} Her brother Seyi wants to "check you out". Lunch at Amala Shitta. Go!`,
        place: 'amala-shitta', who: 'Seyi', role: 'Tolani\'s big brother', avatar: '🧔🏾',
        look: look('male', 'senator', 0x0f766e, 'fade'),
        talk: [
          {
            text: 'Sit. Eat. Ewedu or gbegiri? Tell me, what are your intentions with my sister?',
            choices: [
              { label: '🙏🏾 To know her properly first', set: { seyi: 'patient' }, remember: 'You told Seyi you want to know Tolani properly first.', reply: 'Good answer. Slow is good. Fast men are fast to leave.', warm: 3 },
              { label: '💍 Serious. I want to marry her', set: { seyi: 'rush' }, remember: 'You told Seyi you want to marry Tolani, after one meeting.', reply: 'After one meeting? Take your time, my friend. She is not a danfo.' },
            ],
          },
          {
            text: 'The bill has come. ₦18,000. Who is paying?',
            choices: [
              { label: '💳 I will pay', set: { bill: 'paid' }, remember: 'You paid for lunch with Seyi.', reply: 'Okay o. Big man.' },
              { label: '🤝🏾 Let us split it', set: { bill: 'split' }, remember: 'You split the bill with Seyi.', reply: 'Fair. I like a man who knows ₦18,000 is ₦18,000.' },
            ],
          },
        ],
        close: 'I will tell her you are… acceptable. That is the highest mark I give.',
        pay: 0, card: (f) => f.seyi === 'patient' ? 'Seyi rated you "acceptable". That is a pass.' : 'Seyi thinks you are in a hurry.',
      },
      {
        title: 'Sunset at Elegushi',
        call: 'My dear, Tolani wants to see you at Elegushi Beach this evening. Just the two of you. Me, I will be on my knees in my house praying. Go and make me proud!',
        place: 'lagoon-beach', who: 'Tolani', role: 'Pharmacist, Yaba', avatar: '👩🏾',
        look: look('female', 'blue_dress', 0x7c3aed, 'braids'),
        talk: [
          {
            text: (f) => f.first === 'truth' && f.seyi === 'patient'
              ? 'Seyi actually likes you. Do you know how rare that is? So. What are we doing, you and I?'
              : f.first === 'show'
                ? 'Before anything: there is no Benz, is there? I asked around. Tell me the truth now.'
                : 'Seyi says you are in a rush. Are you? What are we doing, you and I?',
            choices: [
              { label: '❤️ I want this, slowly and properly', set: { end: 'together' }, remember: 'You told Tolani you want to do this properly.', reply: (f) => f.first === 'show' ? 'At least you are honest now. One more chance. Do not waste it.' : 'Then we are doing this. Properly.', warm: 8 },
              { label: '🌊 Let us stay friends for now', set: { end: 'friends' }, remember: 'You chose friendship with Tolani.', reply: 'Friends. Okay. Lagos is full of surprises. So am I.' },
            ],
          },
        ],
        close: 'Look at that sun going down over the water. Aunty Kemi will be calling you in five minutes. Do not pick up yet.',
        pay: 0, card: (f) => f.end === 'together' ? 'You and Tolani are together. Aunty Kemi is already planning the owambe.' : 'Friends with Tolani, for now. Aunty Kemi has another girl in mind.',
      },
    ],
  },
  {
    id: 'story-money', kind: 'Money', title: 'Uncle Bayo\'s Container', icon: '💰',
    blurb: 'Your uncle has a "sure deal": a container of spare parts at Ladipo. Is it a fortune, or a wahala?',
    caller: { name: 'Uncle Bayo', role: 'Your father\'s younger brother', avatar: '👨🏾‍🦳' },
    episodes: [
      {
        title: 'Ladipo Market',
        call: 'Omo mi! It is your uncle. I have a deal that will change our family. A container of Toyota parts at Ladipo, clearing for ₦2 million, worth ₦8 million. My partner Ifeanyi is at Ladipo now. Go and see the goods with your own eyes.',
        place: 'ladipo-auto', who: 'Ifeanyi', role: 'Spare-parts dealer, Ladipo', avatar: '👨🏾‍🔧',
        look: look('male', 'mechanic_overalls', 0x1e3a8a, 'short_crop'),
        talk: [
          {
            text: 'You are Bayo\'s nephew? See the parts: alternators, shocks, brake pads. All original, Tokunbo Japan. The container is still at the port, but I have the papers here.',
            choices: [
              { label: '📄 Let me read the papers properly', set: { papers: 'read' }, remember: 'You read Ifeanyi\'s papers line by line.', reply: 'Eh, read. Read. You will see the Bill of Lading, all correct.' },
              { label: '👍🏾 If Uncle says it is fine, it is fine', set: { papers: 'trusted' }, remember: 'You trusted the papers without reading them.', reply: 'That is how family business works! Trust.' },
            ],
          },
          {
            text: (f) => f.papers === 'read' ? 'You see? Everything in order. Ehn, that date there is a small mistake by the shipping company. No problem.' : 'So. When can you bring the money?',
            choices: [
              { label: '🏦 I need a proper loan first', set: { plan: 'bank' }, remember: 'You decided to go to the bank before paying anything.', reply: 'Bank? Banks are slow. But okay, go and come.' },
              { label: '💸 Can I pay half now?', set: { plan: 'half' }, remember: 'You offered Ifeanyi half the money now.', reply: 'Half is good! Bring it tomorrow, in cash.' },
            ],
          },
        ],
        close: 'This deal will make you a big man. Greet your uncle for me.',
        pay: 0, card: (f) => f.papers === 'read' ? 'The date on the Bill of Lading did not look right to you.' : 'You took the papers on trust.',
      },
      {
        title: 'The Bank on Allen',
        call: (f) => `Omo mi, ${f.plan === 'bank' ? 'you went to the bank? Ehn, the slow road. Okay.' : 'Ifeanyi says you are bringing half. Good, good.'} The bank people want to see you about the container money. Their officer is Mrs Okafor at the Allen branch.`,
        place: 'allen-bank', who: 'Mrs Okafor', role: 'Credit officer, Eko Commercial Bank', avatar: '👩🏾‍💼',
        look: look('female', 'casual_blouse', 0x111827, 'bob_wig'),
        talk: [
          {
            text: (f) => f.papers === 'read' ? 'You noticed the date too? This Bill of Lading number belongs to a container that was cleared and emptied in March. These papers are recycled.' : 'Before any loan, we check. This Bill of Lading number belongs to a container that was emptied in March. These papers are old.',
            choices: [
              { label: '😠 So it is a scam', set: { saw: 'scam' }, remember: 'Mrs Okafor showed you the papers were recycled.', reply: 'Not my word. But I would not lend you one kobo for it.' },
              { label: '🤷🏾 Maybe it is a mistake', set: { saw: 'doubt' }, remember: 'You hoped the papers were only a mistake.', reply: 'In my twenty years, "mistake" on a Bill of Lading has never once been a mistake.' },
            ],
          },
          {
            text: 'What will you do about your uncle?',
            choices: [
              { label: '🛑 Warn him before he pays', set: { uncle: 'warned' }, remember: 'You decided to warn Uncle Bayo.', reply: 'Good. Family that warns family is worth more than any container.', warm: 4 },
              { label: '🤫 Let him find out himself', set: { uncle: 'silent' }, remember: 'You kept quiet to Uncle Bayo.', reply: 'Hm. Your choice. Lagos teaches every man once.' },
            ],
          },
        ],
        close: 'If you want a real business loan one day, a real one, come back and see me.',
        pay: 10_000, card: (f) => f.uncle === 'warned' ? 'You are going to warn Uncle Bayo.' : 'You said nothing to Uncle Bayo.',
      },
      {
        title: 'The Marina',
        call: (f) => f.uncle === 'warned'
          ? 'Omo mi. You were right. Ifeanyi has disappeared with ₦600,000 of other people\'s money, not mine, thanks to you. A friend wants to thank you. Come to the yacht club at the Marina.'
          : 'Omo mi… I paid Ifeanyi ₦800,000. He has disappeared. The police say there is nothing. A man at the yacht club says he knows where Ifeanyi is. Please, go and hear him.',
        place: 'lagoon-marina', who: 'Captain Ebi', role: 'Boat owner, Eko Marina', avatar: '👨🏿‍✈️',
        look: look('male', 'senator', 0xf8fafc, 'short_crop'),
        talk: [
          {
            text: (f) => f.uncle === 'warned'
              ? 'You are the one who saved half of Ladipo from Ifeanyi. People talk on this water. I run boats to Badagry. I need a partner with sense. Interested?'
              : 'Ifeanyi took a boat of mine to Cotonou two nights ago. I can get your uncle\'s money back, for a fee: thirty percent.',
            choices: [
              { label: '🤝🏾 Deal', set: { end: 'deal' }, remember: 'You shook hands with Captain Ebi.', reply: (f) => f.uncle === 'warned' ? 'A share of every trip. Welcome aboard, partner.' : 'Seventy percent of something is better than all of nothing. I will bring it.', warm: 3 },
              { label: '🚶🏾 No more deals for me', set: { end: 'walked' }, remember: 'You walked away from Captain Ebi\'s offer.', reply: 'Careful man. In Lagos, that is also a kind of wealth.' },
            ],
          },
        ],
        close: 'The water is calm today. Enjoy it. It is not always so.',
        pay: (f) => (f.uncle === 'warned' ? (f.end === 'deal' ? 300_000 : 120_000) : f.end === 'deal' ? 60_000 : 0),
        card: (f) => f.uncle === 'warned' ? 'You saved the family from a scam, and made a friend on the water.' : 'Uncle Bayo learned the hard way. Some of it may come back.',
      },
    ],
  },
  {
    id: 'story-fame', kind: 'Fame', title: 'On Air', icon: '🎙️',
    blurb: 'A clip of you went viral. Lagos radio wants you. How far will you go for the spotlight?',
    caller: { name: 'DJ Kemi Lights', role: 'Presenter, Naija Radio', avatar: '🎧' },
    episodes: [
      {
        title: 'The Viral Clip',
        call: 'Hello? Is this the person from the danfo video? Two million views! I am DJ Kemi Lights, Naija Radio. Come to the studio, we want you on the evening show. Today!',
        place: 'radio-house', who: 'DJ Kemi Lights', role: 'Presenter, Naija Radio', avatar: '🎧',
        look: look('female', 'casual_blouse', 0xdb2777, 'bob_wig'),
        talk: [
          {
            text: 'We are live in three, two… Lagos, the danfo star is here! Tell us: was that argument with the conductor real, or acting?',
            choices: [
              { label: '😂 100% real, he owed me ₦50', set: { clip: 'real' }, remember: 'You told Lagos on air that the danfo fight was real.', reply: 'Ha! Lagos, you heard it. Fifty naira! Respect your change, conductors!', warm: 3 },
              { label: '🎭 It was a skit. I am an actor', set: { clip: 'skit' }, remember: 'You told Lagos on air that it was all a skit.', reply: 'A skit! Nollywood, are you listening? This one can act.' },
            ],
          },
          {
            text: 'The lines are lit. A caller says you are "fake fame". Answer them.',
            choices: [
              { label: '🙏🏾 Love to everyone, even haters', set: { tone: 'kind' }, remember: 'You answered the haters with love.', reply: 'Mature! The streets like a humble star.' },
              { label: '🔥 Fake? Watch me blow', set: { tone: 'bold' }, remember: 'You told the haters to watch you blow.', reply: 'Ooooh! Lagos, we have a fighter!' },
            ],
          },
        ],
        close: 'That was fire. The station manager is smiling, and he never smiles. I will call you.',
        pay: 20_000, card: (f) => f.tone === 'kind' ? 'Humble on air. Lagos liked you.' : 'Bold on air. Lagos is watching you.',
      },
      {
        title: 'Thursday at the Shrine',
        call: (f) => `Kemi Lights! Your interview did numbers, ${f.tone === 'kind' ? 'everybody says you are humble' : 'everybody is arguing about you'}. There is a slot at the Shrine on Thursday jam night. The manager, Baba Femi, wants to see you first.`,
        place: 'afrika-shrine', who: 'Baba Femi', role: 'Stage manager, New Afrika Shrine', avatar: '🎷',
        look: look('male', 'agbada', 0xeab308, 'short_crop'),
        talk: [
          {
            text: 'So you are the radio sensation. This stage has held legends. What will you do on it?',
            choices: [
              { label: '🎤 Tell Lagos stories, my own', set: { act: 'stories' }, remember: 'You chose to tell your own Lagos stories on the Shrine stage.', reply: 'Your own. Good. The Shrine has no time for copies.', warm: 3 },
              { label: '💃🏾 Whatever is trending', set: { act: 'trend' }, remember: 'You chose to perform whatever was trending.', reply: 'Trending. Hm. Trends die by Monday.' },
            ],
          },
          {
            text: 'A promoter wants to pay you ₦300,000 to wear his betting-app jersey on stage. Yes or no?',
            choices: [
              { label: '✅ Money is money', set: { sponsor: 'yes' }, remember: 'You took the betting app\'s money.', reply: 'Okay. Your face, your choice.' },
              { label: '❌ Not that one', set: { sponsor: 'no' }, remember: 'You turned down the betting app.', reply: 'Some money costs more than it pays.' },
            ],
          },
        ],
        close: 'Thursday, 10 p.m. Do not be late. The saxophone waits for no one.',
        pay: (f) => (f.sponsor === 'yes' ? 300_000 : 40_000), card: (f) => f.sponsor === 'yes' ? 'Sponsored by a betting app. The bag is heavy.' : 'You kept your name clean of betting money.',
      },
      {
        title: 'Award Night',
        call: (f) => `It is Kemi! You are nominated for Breakout Star at the Naija Street Awards! ${f.sponsor === 'yes' ? 'Some bloggers are dragging you about that betting jersey, but who cares.' : 'Even the bloggers like you, and they like nobody.'} Tonight at the Eko Grand. Wear something loud!`,
        place: 'eko-grand-hotel', who: 'DJ Kemi Lights', role: 'Host, Naija Street Awards', avatar: '🎧',
        look: look('female', 'blue_dress', 0xeab308, 'gele'),
        talk: [
          {
            text: (f) => f.act === 'stories' && f.sponsor === 'no'
              ? 'And the Breakout Star of the year is… YOU! Come up! Say something to Lagos!'
              : f.sponsor === 'yes'
                ? 'The award went to someone else, sorry. But a brand wants you for a TV ad. Mic is yours for a minute: say something to Lagos.'
                : 'Runner-up! Not bad for a danfo star. Say something to Lagos!',
            choices: [
              { label: '🙏🏾 Thank the streets that raised me', set: { end: 'grateful' }, remember: 'You thanked the streets on the mic.', reply: 'The hall is standing up! Lagos, our own!', warm: 5 },
              { label: '👑 This is only the beginning', set: { end: 'bold' }, remember: 'You told Lagos it was only the beginning.', reply: 'Confidence! The cameras love it!' },
            ],
          },
        ],
        close: 'From a danfo argument to the Eko Grand. Only in Lagos.',
        pay: (f) => (f.act === 'stories' && f.sponsor === 'no' ? 500_000 : f.sponsor === 'yes' ? 200_000 : 150_000),
        card: (f) => f.act === 'stories' && f.sponsor === 'no' ? 'Breakout Star of the year. Lagos knows your name.' : f.sponsor === 'yes' ? 'No award, but a TV ad deal. The bag keeps coming.' : 'Runner-up at the Naija Street Awards. Next year.',
      },
    ],
  },
  {
    id: 'story-adventure', kind: 'Adventure', title: 'Grandma\'s Map', icon: '🗺️',
    blurb: 'A letter from your late grandmother speaks of family land in Lekki, and a map nobody has seen.',
    caller: { name: 'Mama Ronke', role: 'Your grandmother\'s old friend', avatar: '👵🏿' },
    episodes: [
      {
        title: 'The Letter',
        call: 'Is this Iya Agba\'s grandchild? I am Mama Ronke, her friend from her youth. Before she died she gave me a letter for you. She said there is land in Lekki, and a map in the old newspapers. Go to The Library, the librarian Mr Dare is expecting you.',
        place: 'the-library', who: 'Mr Dare', role: 'Librarian, The Library', avatar: '👨🏾‍🏫',
        look: look('male', 'lecturer_suit', 0x334155, 'short_crop'),
        talk: [
          {
            text: 'Iya Agba! She used to read here every Saturday. She left an envelope inside a 1979 Daily Times. Here. It is a hand-drawn map, with a mark near "the old ferry" and the words "under the iroko".',
            choices: [
              { label: '📸 Photograph it, keep the original safe', set: { map: 'safe' }, remember: 'You kept Grandma\'s map safe and took a photo.', reply: 'Wise. Paper this old does not forgive.', warm: 3 },
              { label: '📢 Post it online for help', set: { map: 'posted' }, remember: 'You posted Grandma\'s map online.', reply: 'Online? Hm. Lagos has many eyes, and some of them want land.' },
            ],
          },
          {
            text: 'The old ferry was near Lekki, before the expressway. A surveyor at Oshodi, Alhaji Musa, knows the old maps. He can match this.',
            choices: [
              { label: '🚶🏾 I will go to him', set: { next: 'surveyor' }, remember: 'You set off to find Alhaji Musa.', reply: 'Go well. Tell him Dare sent you. He owes me a book from 2004.' },
            ],
          },
        ],
        close: 'Your grandmother was a great woman. She did not draw maps for nothing.',
        pay: 0, card: (f) => f.map === 'safe' ? 'Grandma\'s map, safe in your hands.' : 'Grandma\'s map is on the internet now. So is everyone else.',
      },
      {
        title: 'The Surveyor at Oshodi',
        call: (f) => `Mama Ronke again. ${f.map === 'posted' ? 'Somebody called me asking about your map! Strangers! Be careful.' : 'Mr Dare told me you have the map. Good.'} Alhaji Musa the surveyor is at Oshodi, at the interchange. Go before he closes.`,
        place: 'oshodi-interchange', who: 'Alhaji Musa', role: 'Surveyor', avatar: '👳🏾‍♂️',
        look: look('male', 'senator', 0xf8fafc, 'fila'),
        talk: [
          {
            text: (f) => f.map === 'posted' ? 'Your map? I have seen it on WhatsApp already, three people sent it to me. Land grabbers too. We must move fast. The ferry was where the Lekki Conservation Centre is now.' : 'Let me see. Yes. The old ferry jetty was where the Lekki Conservation Centre is now. The iroko is still standing there, I am sure of it.',
            choices: [
              { label: '🧾 Pay you to survey it properly', set: { survey: 'paid' }, remember: 'You paid Alhaji Musa for a proper survey.', reply: 'Good. With a survey plan, nobody can take it from you.', warm: 3 },
              { label: '⏱️ No time, I will go and look', set: { survey: 'none' }, remember: 'You went to look without a survey.', reply: 'Look, but do not dig without papers. Omo onile are everywhere.' },
            ],
          },
        ],
        close: 'Go to the Conservation Centre. Find the oldest iroko by the boardwalk. Your grandmother chose well.',
        pay: 0, card: (f) => f.survey === 'paid' ? 'A real survey is on its way. The land will be on paper.' : 'Off to the iroko, papers or no papers.',
      },
      {
        title: 'Under the Iroko',
        call: 'My child, this is the day. Go to the Lekki Conservation Centre. A ranger, Ngozi, says there is a stone with your grandmother\'s name under the old iroko. I am too old to come, but my heart is with you.',
        place: 'lekki-conservation', who: 'Ranger Ngozi', role: 'Ranger, Lekki Conservation Centre', avatar: '👩🏾‍🌾',
        look: look('female', 'mechanic_overalls', 0x16a34a, 'ponytail'),
        talk: [
          {
            text: (f) => f.map === 'posted' && f.survey === 'none'
              ? 'Some men came here yesterday with your map on their phones, asking about the iroko. I sent them away. Under it there is a small stone box. Inside: a deed, 1968, in your family\'s name.'
              : 'Under the iroko there is a small stone box. Inside: a deed, 1968, in your family\'s name, and a note from your grandmother.',
            choices: [
              { label: '🌳 Leave the land wild, for the Centre', set: { end: 'gift' }, remember: 'You gave the land to the Conservation Centre in Grandma\'s name.', reply: 'In her name, a forest stays a forest. Lagos needs that more than another estate.', warm: 5 },
              { label: '🏡 Claim it for the family', set: { end: 'claim' }, remember: 'You claimed the land for your family.', reply: (f) => f.survey === 'paid' ? 'With Alhaji Musa\'s survey and this deed, it is yours. Truly.' : 'Get it surveyed before the omo onile hear of it.' },
            ],
          },
        ],
        close: 'The note says: "Whatever you do with it, do it with your whole chest." She sounds like she was a wonderful woman.',
        pay: (f) => (f.end === 'gift' ? 200_000 : f.survey === 'paid' ? 400_000 : 150_000),
        card: (f) => f.end === 'gift' ? 'A forest in Grandma\'s name. The Centre put up a plaque.' : f.survey === 'paid' ? 'Family land in Lekki, surveyed and yours.' : 'Family land in Lekki: claimed, but get those papers.',
      },
    ],
  },
];

interface LineSave {
  /** The episode now (equal to the number of episodes once the story is over) */
  ep: number;
  /** due: the call is to come; going: the call was taken and the person waits; */
  stage: 'due' | 'going';
  /** The game day the call can come from */
  due: string;
  flags: Flags;
  /** What the player did, by episode */
  memory: string[][];
}

interface Save { lines: Record<string, LineSave> }

export interface StoryHooks {
  pay(amount: number, why: string): void;
  tell(text: string): void;
  today(): string;
  /** Rings the phone: the caller, the episode; accept or decline */
  ring(line: Storyline, ep: Episode, n: number, accept: () => void, decline: () => void): void;
  /** A conversation window (the call, or a talk in a place) */
  ask(q: { who: string; role: string; avatar: string; text: string; scene?: boolean; choices: Array<{ label: string; note?: string; pick: () => void }> }): void;
  /** The end card of an episode */
  endCard(line: Storyline, ep: Episode, n: number, text: string, pay: number, next: string): void;
  /** How the player gets there: drive (false if they cannot), a cab, or the marker on foot */
  drive(place: string, name: string): boolean;
  cab(place: string): void;
  mark(place: string | null): void;
  /** Is the player free to take a call (no window open, not driving, not busy)? */
  free(): boolean;
  /** Closer to someone (Ties) */
  warm(id: string, name: string, by: number): void;
  /** The name of a place, by its key */
  placeName(key: string): string;
  /** Nine Keys, the big one: played from a mission on (false where it cannot be played now) */
  nineKeys?(from?: number): boolean;
}

/** Where the person waits in a room: a little way in from the door, on the right */
const waitSpot = (room: PlaceInterior) => {
  const r = (room.spec as { room?: { width: number; length: number } }).room ?? { width: 10, length: 10 };
  return { x: r.width / 2 - 2.6, z: r.length / 2 - 3.4 };
};

export class Stories {
  private static instance: Stories | null = null;
  public hooks: StoryHooks | null = null;
  /** Rings by themselves when an episode is due (off under the browser tests) */
  public autoRing = true;
  /** In a story talk: the room's view moves in close */
  public static talking = false;
  private save: Save;
  private readonly listeners: Array<() => void> = [];
  private placed: { key: string; group: THREE.Group; room: PlaceInterior; id: string } | null = null;
  private ringing = false;
  /** Declined calls ring again a while later (real seconds) */
  private quietUntil = 0;

  public static get(): Stories {
    if (!Stories.instance) Stories.instance = new Stories();
    return Stories.instance;
  }

  private constructor() {
    this.save = this.load();
    Activity.get().on((e) => this.hear(e));
    window.setInterval(() => this.tick(), 3000);
  }

  private key(): string {
    return `nl_stories_v1:${Activity.player()}`;
  }

  private load(): Save {
    try {
      const kept = JSON.parse(localStorage.getItem(this.key()) ?? '{}');
      return { lines: kept.lines ?? {} };
    } catch {
      return { lines: {} };
    }
  }

  private changed(): void {
    try { localStorage.setItem(this.key(), JSON.stringify(this.save)); } catch { /* blocked */ }
    for (const l of this.listeners) l();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => { const i = this.listeners.indexOf(listener); if (i >= 0) this.listeners.splice(i, 1); };
  }

  public state(id: string): LineSave | null {
    return this.save.lines[id] ?? null;
  }

  public line(id: string): Storyline | null {
    return STORYLINES.find((l) => l.id === id) ?? null;
  }

  public status(l: Storyline): 'new' | 'waiting' | 'due' | 'going' | 'done' {
    const s = this.save.lines[l.id];
    if (!s) return 'new';
    if (s.ep >= l.episodes.length) return 'done';
    if (s.stage === 'going') return 'going';
    return s.due <= (this.hooks?.today() ?? '') ? 'due' : 'waiting';
  }

  /** The story in progress whose person waits now, if any */
  public get going(): { line: Storyline; ep: Episode } | null {
    for (const l of STORYLINES) {
      const s = this.save.lines[l.id];
      if (s && s.stage === 'going' && s.ep < l.episodes.length) return { line: l, ep: l.episodes[s.ep] };
    }
    return null;
  }

  /** Starts a storyline: its first call comes at once */
  public start(id: string): boolean {
    const l = this.line(id);
    if (!l || this.save.lines[id]) return false;
    this.save.lines[id] = { ep: 0, stage: 'due', due: this.hooks?.today() ?? '', flags: {}, memory: [] };
    this.changed();
    this.call(id);
    return true;
  }

  /** The caller rings now (an episode that is due), or rings back */
  public call(id: string): boolean {
    const l = this.line(id);
    const s = this.save.lines[id];
    if (!l || !s || s.ep >= l.episodes.length || this.ringing) return false;
    if (s.stage === 'due' && s.due > (this.hooks?.today() ?? '')) return false;
    const ep = l.episodes[s.ep];
    this.ringing = true;
    this.hooks?.ring(l, ep, s.ep, () => { this.ringing = false; this.answer(l, ep, s); }, () => { this.ringing = false; this.quietUntil = performance.now() + 90_000; });
    return true;
  }

  private answer(l: Storyline, ep: Episode, s: LineSave): void {
    const last = s.memory[s.ep - 1];
    const recap = last?.length ? `Last time: ${last.join(' ')}\n\n` : '';
    const name = this.hooks?.placeName(ep.place) ?? ep.place;
    const go = (how: 'drive' | 'cab' | 'walk') => {
      s.stage = 'going';
      this.changed();
      this.hooks?.mark(ep.place);
      if (how === 'drive' && !this.hooks?.drive(ep.place, name)) this.hooks?.tell(`📍 ${ep.who} is waiting at ${name}. Follow the marker.`);
      else if (how === 'cab') this.hooks?.cab(ep.place);
      else if (how === 'walk') this.hooks?.tell(`📍 ${ep.who} is waiting at ${name}. Follow the marker.`);
      // Already in the place: the person comes over
      const here = InteriorManager.getInstance().currentInterior?.id;
      if (here) this.hear({ kind: 'visited', place: here, name: '' });
    };
    this.hooks?.ask({
      who: l.caller.name, role: `📞 ${l.title} · Episode ${s.ep + 1}`, avatar: l.caller.avatar,
      text: recap + told(ep.call, s.flags),
      choices: [
        { label: '🚗 I am coming (drive)', note: name, pick: () => go('drive') },
        { label: '🚕 Take a cab there', pick: () => go('cab') },
        { label: '🚶🏾 Show me the way', pick: () => go('walk') },
      ],
    });
  }

  private tick(): void {
    if (!this.autoRing || !this.hooks || this.ringing || performance.now() < this.quietUntil || !this.hooks.free()) return;
    // A storyline begun, its next episode due: the caller finds the player
    for (const l of STORYLINES) {
      if (this.status(l) === 'due' && (this.save.lines[l.id]?.ep ?? 0) > 0) {
        this.call(l.id);
        return;
      }
    }
  }

  private hear(e: ActivityEvent): void {
    if (e.kind !== 'visited') return;
    const g = this.going;
    if (!g || !e.place.endsWith(`_${g.ep.place}`)) return;
    const room = InteriorManager.getInstance().places.find((p) => p.spec.key === g.ep.place);
    if (room) this.putPerson(room, g.line, g.ep);
  }

  private putPerson(room: PlaceInterior, l: Storyline, ep: Episode): void {
    const s = this.save.lines[l.id];
    const key = `${l.id}:${s.ep}`;
    if (this.placed?.key === key) return;
    this.clearPerson();
    this.hooks?.mark(null);
    const spot = waitSpot(room);
    const rig = HumanMeshBuilder.createHuman(ep.look);
    rig.nameTag.visible = false;
    const group = new THREE.Group();
    group.add(rig.group);
    group.position.set(spot.x, 0, spot.z);
    // A star over their head: the one the story is about
    const tag = document.createElement('canvas');
    tag.width = 128;
    tag.height = 128;
    const g = tag.getContext('2d')!;
    g.font = '96px sans-serif';
    g.textAlign = 'center';
    g.fillText('⭐', 64, 100);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(tag), depthTest: false }));
    sprite.scale.set(0.8, 0.8, 0.8);
    sprite.position.y = 2.4;
    group.add(sprite);
    group.name = 'story person';
    room.group.add(group);
    const id = `story_person_${ep.place}`;
    const stand = room.at(spot.x, spot.z + 1.3);
    room.interactiveList.push({ mesh: group, id, name: ep.who, category: `${l.icon} ${l.title}`, description: `Episode ${s.ep + 1}: ${ep.title}`, interactionPoint: stand });
    PlaceActions.register(id, {
      label: () => `⭐ Talk to ${ep.who}`,
      run: (host: PlaceHost) => {
        host.director.perform({
          id: 'story talk', actor: host.actor, point: stand, target: room.at(spot.x, spot.z), animation: { arms: 'wave' }, seconds: 1.2, effectAt: 0.8, ifStuck: 'snap',
          effect: () => this.talk(l, ep, 0),
        });
      },
    });
    this.placed = { key, group, room, id };
    this.hooks?.tell(`⭐ ${ep.who} is here. Talk to them.`);
  }

  /** The talk, one question at a time; the answers are remembered */
  public talk(l: Storyline, ep: Episode, beat: number, lead = ''): void {
    const s = this.save.lines[l.id];
    if (!s || l.episodes[s.ep] !== ep) return;
    Stories.talking = true;
    if (beat === 0) s.memory[s.ep] = [];
    const b = ep.talk[beat];
    if (!b) {
      this.hooks?.ask({
        who: ep.who, role: ep.role, avatar: ep.avatar, scene: true, text: (lead ? lead + '\n\n' : '') + told(ep.close, s.flags),
        choices: [{ label: '▶ Continue', pick: () => this.finish(l, ep) }],
      });
      return;
    }
    this.hooks?.ask({
      who: ep.who, role: ep.role, avatar: ep.avatar, scene: true, text: (lead ? lead + '\n\n' : '') + told(b.text, s.flags),
      choices: b.choices.map((c) => ({
        label: c.label,
        pick: () => {
          Object.assign(s.flags, c.set ?? {});
          s.memory[s.ep].push(c.remember);
          if (c.warm) this.hooks?.warm(l.id, l.caller.name, c.warm);
          this.changed();
          this.talk(l, ep, beat + 1, told(c.reply, s.flags));
        },
      })),
    });
  }

  private finish(l: Storyline, ep: Episode): void {
    const s = this.save.lines[l.id];
    if (!s || l.episodes[s.ep] !== ep) return;
    Stories.talking = false;
    const pay = typeof ep.pay === 'function' ? ep.pay(s.flags) : ep.pay;
    if (pay > 0) this.hooks?.pay(pay, `${l.title}: ${ep.title}`);
    const n = s.ep;
    s.ep += 1;
    s.stage = 'due';
    s.due = nextDay(this.hooks?.today() ?? '');
    this.clearPerson();
    this.changed();
    const over = s.ep >= l.episodes.length;
    this.hooks?.endCard(l, ep, n, told(ep.card, s.flags), pay, over ? 'The end of this story.' : `Episode ${s.ep + 1} will find you tomorrow.`);
  }

  private clearPerson(): void {
    if (!this.placed) return;
    const { group, room, id } = this.placed;
    group.removeFromParent();
    const i = room.interactiveList.findIndex((o) => o.id === id);
    if (i >= 0) room.interactiveList.splice(i, 1);
    this.placed = null;
  }

  /** For the tests: the next episode due now */
  public dueNow(id: string): void {
    const s = this.save.lines[id];
    if (s) { s.due = this.hooks?.today() ?? ''; this.changed(); }
  }
}

/** The day after a game day ('YYYY-MM-DD' or a day number) */
function nextDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (!Number.isNaN(d.getTime())) {
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  const n = parseInt(day, 10);
  return Number.isNaN(n) ? day + '+' : String(n + 1).padStart(day.length, '0');
}
