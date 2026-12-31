import { Talk, goodDay } from '../../interactions/Talk';
import type { Folk, Mood, Speech } from './StreetFolk';

/**
 * What people in the street say. English for some and pidgin for others, with their own people's greeting now
 * and then. Everyone answers in their own way: some have time, some are rushing, some are shy or making a joke,
 * and some do not want to talk, which the player hears once and leaves at that.
 */
type Lines = Partial<Record<Speech, readonly string[]>>;
type ByMood = Partial<Record<Mood | 'elder', Lines>>;

/** The player says hello first */
const HELLO: ByMood = {
  elder: { en: ['{Day}, my {child}. How are you?', '{Day}. You greet well. Your parents tried.'], pg: ['{Day} o, my {child}. How body?'] },
  friendly: {
    en: ['{Day}! How are you doing?', 'Hello! It’s nice when people still greet in this Lagos.', 'Hi there! How is your day going?'],
    pg: ['Ah, how far? How body?', '{Day} o! You dey alright?', 'How you dey? E don tey wey person greet me for this road.'],
  },
  shy: { en: ['Oh... hello.', 'Hi. Were you talking to me?', '{Day}...'], pg: ['Na me you dey greet? {Day} o.', 'Ehn... how far.'] },
  busy: {
    en: ['{Day}. I’m on my way somewhere, so please be quick.', 'Hi! I’m a bit late. What is it?'],
    pg: ['How far. I dey rush o, talk quick.', 'Abeg, I dey hurry. Wetin happen?'],
  },
  funny: {
    en: ['{Day}! If it’s money, I don’t have. If it’s gist, I’m listening.', 'Hello! Do I owe you?', '{Day}! You look like someone with good gist.'],
    pg: ['How far! Salary never enter o, no ask me anything.', 'Who send you? Na my landlord?', 'Ah! You resemble person wey dey owe me.'],
  },
  proud: { en: ['Yes? {Day}.', 'Hello. Have we met before?'], pg: ['Yes, wetin happen?', 'How far. You sabi me before?'] },
  cool: {
    en: ['{Day}. I’m not really in the mood to talk, sorry.', 'Hi. I’m just passing, please.'],
    pg: ['{Day}. I just dey pass o, no vex.', 'Abeg, I no dey for talk today.'],
  },
};

/** The player stands in their way, and they speak first */
const BLOCKED: ByMood = {
  elder: { en: ['Ah, my {child}, let me pass. My legs are not young.', 'Excuse me, my {child}. Is everything all right?'], pg: ['My {child}, shift small make I pass. You dey okay?'] },
  friendly: {
    en: ['Oh, excuse me! Were you waiting for me?', 'Sorry, after you! Hello.', 'Ah, we’re both going the same way. Hi!'],
    pg: ['Ah ah, you block road o! How far?', 'Sorry o, pass. Abi na me you wan see?'],
  },
  shy: { en: ['Sorry... please, can I pass?', 'Oh! I didn’t see you there.'], pg: ['Sorry o... you wan pass?', 'Ah... no vex, I no see you.'] },
  busy: { en: ['Excuse me, please. I’m running late.', 'Sorry, I need to get past.'], pg: ['Abeg shift small, I dey rush.', 'Excuse me o, my bus dey go.'] },
  funny: {
    en: ['Is this a toll gate? How much do I pay?', 'Left, right, left... are we dancing?'],
    pg: ['Na toll gate be this? How much I go pay?', 'You wan dance with me? Because we don dey do am.'],
  },
  proud: { en: ['Is there a problem?', 'You’re standing in my way.'], pg: ['Wetin happen? You get something to talk?', 'You dey see road so?'] },
  cool: { en: ['Excuse me, please.', 'Please, let me pass.'], pg: ['Abeg, make I pass.', 'Excuse me.'] },
};

/** Met before */
const AGAIN: Lines = {
  en: ['Ah, it’s you again! How have you been?', 'Look who it is! {Day}.', 'You again! Lagos is small.'],
  pg: ['See who I dey see! How far?', 'Na you be this? How you dey?', 'Ah, my person! E don tey.'],
};
/** Only just said goodbye */
const AGAIN_SOON: Lines = { en: ['You again? Did I forget something?', 'Back so soon?', 'Yes? You’re back.'], pg: ['Na you again? Wetin remain?', 'Ah ah, you don come back?'] };
/** Met before, and they said no then: polite, and that is all */
const AGAIN_COOL: Lines = { en: ['Oh, hello again. I hope you’re well.'], pg: ['Ah, how far. Hope say you dey okay.'] };

const HOW: ByMood = {
  elder: { en: ['I thank God, my {child}. The knee is paining me, but we move.', 'God is faithful. How are your people at home?'], pg: ['We thank God. Small small.'] },
  friendly: {
    en: ['I’m fine, thank you! You look well yourself.', 'We thank God. It’s hot, but we’re managing.', 'Better now that somebody asked. Thank you!'],
    pg: ['I dey o. We dey manage, God dey.', 'Body dey inside cloth!', 'I dey kampe. No shaking.'],
  },
  shy: { en: ['I’m okay... thank you for asking.', 'Fine. A bit tired, that’s all.'], pg: ['I dey fine... thank you.', 'I just dey.'] },
  busy: { en: ['Busy, as you can see! But fine, thank you.'], pg: ['I dey run up and down, but I dey.'] },
  funny: {
    en: ['Fine, until I check my account balance.', 'I’m doing well. My bank says otherwise.'],
    pg: ['I dey fine, na only money dey sick.', 'I fine pass yesterday. Tomorrow go hear am.'],
  },
  proud: { en: ['Very well, as always.', 'I’m doing great, actually.'], pg: ['I dey carry go. Levels.', 'E dey sweet me die.'] },
  cool: { en: ['I’m fine, thanks.'], pg: ['I dey.'] },
};
const HOW_RAIN: Lines = { en: ['I’d be better if this rain would stop!', 'Wet! Look at my shoes.'], pg: ['This rain wan finish me o!', 'Rain don beat me tire.'] };
const HOW_NIGHT: Lines = { en: ['Tired! I’m just heading home.', 'Fine. The road is better at this hour.'], pg: ['I don tire, I dey go house.', 'I dey o. Night don reach.'] };

const NAME: ByMood = {
  elder: { en: ['They call me {Sir} {name} on this street.'], pg: ['Na {Sir} {name} dem dey call me.'] },
  friendly: { en: ['I’m {name}. It’s nice to meet you!', '{name}. And welcome, if you’re new around here.'], pg: ['Na {name} be my name. I happy to meet you!', '{name}. Hold am well o, no forget.'] },
  shy: { en: ['It’s... {name}.', '{name}. Just {name}.'], pg: ['Dem dey call me {name}.', 'Na {name}...'] },
  funny: { en: ['{name}. But my mother calls me Trouble.', 'It’s {name}, unless you’re from the bank.'], pg: ['{name}! If na police, I no know am.', 'Na {name}, but my mama dey call me wahala.'] },
  proud: { en: ['{name}. You’ll hear it again.', 'I’m {name}. Remember it.'], pg: ['{name}. Ask anybody for this area.', 'Na {name} o, correct person.'] },
  busy: { en: ['{name}. Nice to meet you, but I’m really late!'], pg: ['{name}! Next time we go talk well.'] },
  cool: { en: ['I’d rather not say, sorry.'], pg: ['No vex, I no dey tell person for road.'] },
};

const WORK: Record<string, Lines> = {
  office: { en: ['I work in an office on the Island. Emails from morning till night.', 'I’m in a bank. Month end is finishing us.', 'Insurance. Please don’t run away!'], pg: ['Na office work I dey do for Island. Meeting upon meeting.'] },
  student: { en: ['I’m at UNILAG. Exams are close, so pray for me.', 'Still in school. Engineering, final year.'], pg: ['I dey school, UNILAG. Exam wan finish me.'] },
  mechanic: { en: ['I’m a mechanic. If your car is coughing, bring it.'], pg: ['I be mechanic. If your motor dey cough, bring am come.', 'I dey repair motor. Toyota na my friend.'] },
  construction: { en: ['I’m a builder. Half of this street passed through my hands.'], pg: ['I dey work for site. Block, sand, cement, every day.', 'Na we dey build all these big big houses. One day e go be my own.'] },
  security: { en: ['Security. I see everything that happens around here.'], pg: ['I be security. Nothing dey pass me for this area.', 'I dey man gate. Night duty no be beans.'] },
  market_trader: { en: ['I sell in the market. Come by, I’ll give you a good price.'], pg: ['I dey sell for market. Come, I go give you customer price.', 'Na market I dey. Tomato don cost, but we dey try.'] },
  driver: { en: ['I drive. Third Mainland Bridge knows me by name.', 'I’m a driver. Patience is the real licence.'], pg: ['I be driver. Third Mainland sabi my name.', 'I dey drive. If you see hold-up, just know say I dey inside.', 'I dey carry people from Obalende go Ajah. My horn don tire.'] },
  shopkeeper: { en: ['I have a small shop. Business is picking up, thank God.', 'I run a shop nearby. Customers are the ones training me in patience.'], pg: ['I get small shop. God dey bless am small small.'] },
  fitness: { en: ['I train people. Join us, six in the morning!', 'I teach at a gym. No excuses.'], pg: ['I be gym instructor. You for join us, 6 a.m. sharp!'] },
  hawker: { en: ['I sell on the road. Rain or sun, I’m here.'], pg: ['I dey hustle for road. Rain or sun, we dey move.', 'I dey sell for traffic. Go-slow na my office.', 'Na sales I dey do. Anything wey you want, I fit find am.', 'I dey sell cold drink. When sun hot, my market dey sweet.', 'I dey sell phone charger and earpiece for hold-up.', 'Plantain chips na my business. My leg don strong pass footballer own.', 'I dey hustle dey save. Next year I go open my own shop.'] },
  elder: { en: ['I’m retired. Thirty-five years in the civil service.', 'I was a teacher. Half of Lagos sat in my class.'], pg: ['I don retire. I work for railway before.'] },
  nightlife: { en: ['I’m a DJ. My day starts when yours ends.', 'I run events. If there’s a party tonight, I know about it.'], pg: ['I be DJ. When you dey sleep, I dey work.'] },
  casual: {
    en: ['I sew. What I’m wearing, I made it myself.', 'I do hair and make-up, mostly weddings.', 'I build websites. My laptop is my shop.', 'I cook for events. Yes, the jollof is good.', 'I’m between jobs, but something will come.', 'I take pictures. Lagos is never boring to photograph.'],
    pg: ['I be tailor. This cloth wey I wear, na me sew am.', 'I dey do hair. Saturday na my busy day.', 'I dey find work, but e go come, by God’s grace.', 'I dey repair phone. If your screen break, holla me.', 'I dey do catering. My jollof no get rival.'],
  },
};

const GIST: Lines = {
  en: [
    'They brought light this morning and took it before I finished ironing.', 'Have you seen the price of tomatoes? Stew is now for the rich.', 'There’s an owambe on Saturday. I’ve already paid for the aso ebi.',
    'Third Mainland is blocked again. When is it ever not?', 'My neighbour bought a new generator. Now the whole street can’t sleep.', 'A goat entered a danfo yesterday. I heard it paid full fare.',
    'Did you watch the match? I have no voice left.', 'They say new flats are coming up near the water. I’m only looking, with my eyes.',
  ],
  pg: [
    'Dem bring light this morning, before I iron finish, dem don carry am go.', 'Tomato don turn gold. Stew na for big men now.', 'Owambe dey Saturday o! Jollof go flow.',
    'Third Mainland don block again. No go that side.', 'My neighbour buy new gen. Now nobody dey sleep for our street.', 'Goat enter danfo yesterday. Conductor still collect money for am.',
    'You watch the match? See as I no get voice again.', 'Agbero and conductor fight for park this morning. Na film.',
  ],
};
const GIST_RAIN: Lines = { en: ['Once this rain falls for one hour, half of Lagos turns to a swimming pool.'], pg: ['If this rain no stop, na canoe we go take go house.'] };
const GIST_DECEMBER: Lines = { en: ['It’s December! Everybody’s cousin is back from London, and there’s a concert every night.'], pg: ['Detty December! Every night na show. My pocket don tire.'] };
const GIST_ELDER: Lines = {
  en: ['In my time, this road had more trees than cars.', 'You young people walk with your phones. Look up! Lagos is up there.', 'I remember when you could swim in this lagoon and drink tea after.'],
  pg: ['Before before, one naira fit feed whole house.'],
};

const NICE: ByMood = {
  friendly: { en: ['Aww, thank you! You just made my day.', 'Thank you! That’s so kind.', 'Thank you! It took me an hour, so I’m glad somebody noticed.'], pg: ['Ah, thank you o! God bless you.', 'See as you make me smile! Thank you.'] },
  shy: { en: ['Oh... thank you. That’s kind.', 'Really? Thank you...'], pg: ['Hmm, thank you. You dey make me shy o.', 'Ehn? Thank you o...'] },
  busy: { en: ['Thank you, that’s sweet! I really have to run, though.'], pg: ['Thank you jare! I gats run.'] },
  funny: { en: ['I know! Even my mirror told me this morning.', 'Thank you! Tell my boss, maybe he’ll add to my salary.'], pg: ['Na now you see am? Since morning I don dey shine!', 'Thank you! But I still no get money to dash you o.'] },
  proud: { en: ['Thank you. I try.', 'I know. But thank you.'], pg: ['Na so. Thank you sha.', 'I dey try. Thank you.'] },
  cool: { en: ['Thank you. I’d like to be on my way now, please.'], pg: ['Thank you. Abeg, make I dey go.'] },
};

const KEEP_YES: Lines = {
  en: ['Okay, why not? You’re nice to talk to. Let me type it in for you.', 'Sure! But call at a decent hour, please.', 'All right. Here, save my number.'],
  pg: ['Oya, bring your phone, make I put my number.', 'No wahala. But no dey flash me o, call!'],
};
const KEEP_NO: Lines = {
  en: ['That’s kind of you, but no. I don’t give out my number on the street.', 'I’m seeing someone, so no. But it was nice talking to you.', 'No, thank you. Let’s leave it at hello.'],
  pg: ['No vex, I no dey give number for road.', 'I get person already o. But thank you.', 'No, abeg. Make we just dey greet.'],
};
const FINE: Lines = { en: ['Thank you for understanding. Have a good day!', 'I appreciate that. Take care.'], pg: ['Thank you. You try. Waka well!', 'Correct person. Later!'] };

/** The player steps out of their way */
const SORRY: Lines = { en: ['Thank you! Have a good day.', 'No problem at all. Bye!', 'It’s all right. Thank you.'], pg: ['No wahala. Thank you!', 'Correct! Later.', 'E no matter. Bye bye!'] };

const PET_DOG: Lines = {
  en: ['This is {pet}. He thinks he owns the street.', '{pet}! He eats better than me, honestly.', 'That’s {pet}. He barks at every danfo, but he’s harmless.'],
  pg: ['Na {pet} be this. He sabi this area pass me.', '{pet}! Big mouth, small liver.', 'Him name na {pet}. Thief no dey try our house.'],
};
const PET_CAT: Lines = {
  en: ['This is {pet}. I work for her, not the other way round.', '{pet}. No rat has entered our compound since she came.', 'Her name is {pet}. She only comes out when she feels like it.'],
  pg: ['Na {pet} be this. Rat dey fear am well well.', '{pet}! She no send anybody.', 'Her name na {pet}. Na she be landlady for our house.'],
};
const PAT_YES: Lines = { en: ['Go on, {pet} likes people.', 'Of course! See, {pet} likes you already.'], pg: ['Touch am, {pet} no dey bite.', 'Oya, greet {pet}. See as e dey look you!'] };
const PAT_NO: Lines = { en: ['Better not. {pet} doesn’t like strangers.', 'Hmm, let {pet} get used to you first.'], pg: ['No try am o! {pet} no like stranger.', 'Leave am first. Next time.'] };

const THERE: Lines = { en: ['The {place}? {where}.', '{place}... yes. {where}.'], pg: ['{place}? {where}.', 'Ehen, {place}. {where}.'] };
const LOST: Lines = { en: ['Sorry, I don’t know this side well.'], pg: ['Ah, I no sabi this side o.'] };

const BYE: Lines = { en: ['Bye! Take care of yourself.', 'Have a good day!', 'See you around!'], pg: ['Later! Waka well.', 'Oya, bye bye!', 'We go see!'] };
const BYE_ELDER: Lines = { en: ['Go well, my {child}. God be with you.', 'You will see good things, my {child}.'], pg: ['God go bless you, my {child}. Waka well.'] };
const OWN_BYE: Record<Folk['people'], string> = { yoruba: 'O dabo!', igbo: 'Ka o di!', hausa: 'Sai an jima!', south: 'Bye bye!' };
const LEAVE: Lines = { en: ['I have to go now. It was nice talking to you!', 'Ah, look at the time. Let me run!'], pg: ['I gats go now. We go see!', 'Make I dey go, abeg. E sweet me to talk with you.'] };
const LEAVE_COOL: Lines = { en: ['Have a good day.', 'Take care.'], pg: ['Bye.', 'Later.'] };
const SILENT: Lines = { en: ['Okay... have a nice day, then.', 'No? All right. Bye.'], pg: ['You no dey talk? Okay o.', 'Oya, make I dey go.'] };
const LEFT: Lines = { en: ['Oh. Bye, then!', 'Leaving already? Okay!'], pg: ['Ah ah, you don dey go? Bye o!', 'Okay o!'] };
const PASSING: Lines = { en: ['Sorry, I can’t stop!', 'Not now, please. Sorry!'], pg: ['Abeg, I dey rush!', 'No vex, I no fit stop!'] };

/** Hello in their own people's language, by the hour: as someone older says it to a youth, or as one says it to a stranger */
function ownHello(folk: Folk): string {
  const h = Talk.hour(), part = h < 5 ? 3 : h < 12 ? 0 : h < 16 ? 1 : h < 19 ? 2 : 3;
  switch (folk.people) {
    case 'yoruba': return folk.elder ? ['Kaaro o, omo mi.', 'Kaasan o, omo mi.', 'Ku irole o, omo mi.', 'Kaale o, omo mi.'][part] : ['E kaaro o!', 'E kaasan o!', 'E ku irole o!', 'E kaale o!'][part];
    case 'igbo': return folk.elder ? 'Nno, nwa m.' : part === 0 ? 'Ututu oma!' : 'Ndewo!';
    case 'hausa': return ['Barka da safiya!', 'Barka da rana!', 'Barka da yamma!', 'Barka da dare!'][part];
    default: return '';
  }
}
/** What follows a hello in their own language */
const AFTER: ByMood = {
  elder: { en: ['How are you today?', 'You greet well. Your parents tried.'], pg: ['How body?', 'You try, to dey greet people.'] },
  friendly: { en: ['How are you doing?', 'It’s nice when people still greet in this Lagos.'], pg: ['How body?', 'E good to see person wey dey greet.'] },
  shy: { en: ['You surprised me.'], pg: ['You catch me off guard o.'] },
  funny: { en: ['Before you ask, I have no money.', 'You look like someone with good gist.'], pg: ['Salary never enter o!', 'You get gist for me?'] },
  proud: { en: ['Have we met before?'], pg: ['You sabi me before?'] },
};

export type Topic = 'how' | 'name' | 'work' | 'gist' | 'way' | 'nice' | 'keep' | 'pet' | 'pat' | 'fine' | 'sorry' | 'bye';
export interface Setting { rain: boolean; place?: string; where?: string; cat: boolean; asked: boolean }

/** The last things anybody said */
const heard: string[] = [];

export class Voice {
  private readonly folk: Folk;
  private readonly said = new Map<readonly string[], number>();

  constructor(folk: Folk) {
    this.folk = folk;
  }

  /** One of these, in the way they speak, never the same one twice running */
  private one(lines: Lines | undefined): string {
    const list = lines?.[this.folk.speech] ?? lines?.en ?? lines?.pg ?? ['Hmm.'];
    const last = this.said.get(list);
    let k = Math.floor(Math.random() * list.length);
    // Not what the last few people said either, if there is something else to say
    for (let i = 0; i < list.length && (k === last || heard.includes(list[k])); i++) k = (k + 1) % list.length;
    if (k === last) k = (k + 1) % list.length;
    this.said.set(list, k);
    heard.push(list[k]);
    if (heard.length > 24) heard.shift();
    return list[k];
  }

  private mood(lines: ByMood): string {
    return this.one((this.folk.elder ? lines.elder : undefined) ?? lines[this.folk.mood] ?? lines.friendly);
  }

  private fill(text: string, set?: Setting): string {
    const child = Talk.woman() ? 'daughter' : 'son';
    const out = text
      .replaceAll('{Day}', goodDay()).replaceAll('{child}', child).replaceAll('{name}', this.folk.name).replaceAll('{pet}', this.folk.pet)
      .replaceAll('{Sir}', this.folk.woman ? 'Mama' : 'Baba').replaceAll('{place}', set?.place ?? '').replaceAll('{where}', set?.where ?? '');
    return out.charAt(0).toUpperCase() + out.slice(1).replace(/([?!.] )([a-z])/g, (_, end: string, c: string) => end + c.toUpperCase());
  }

  public hello(stopped: 'greeted' | 'blocked', again: 'no' | 'soon' | 'yes' | 'cool'): string {
    const f = this.folk;
    if (again === 'cool' || (again !== 'no' && f.mood === 'cool')) return this.fill(this.one(AGAIN_COOL));
    if (again === 'soon') return this.fill(this.one(AGAIN_SOON));
    if (again === 'yes') return this.fill(this.one(AGAIN));
    if (stopped === 'blocked') return this.fill(this.mood(BLOCKED));
    // Older people, and some of the others, in their own language first
    const own = f.elder || AFTER[f.mood] ? ownHello(f) : '';
    if (own && Math.random() < (f.elder ? 0.65 : 0.24)) return `${own} ${this.fill(this.mood(AFTER))}`;
    return this.fill(this.mood(HELLO));
  }

  public answer(topic: Topic, set: Setting): string {
    const f = this.folk, night = Talk.hour() >= 20 || Talk.hour() < 5;
    switch (topic) {
      case 'how': return this.fill(set.rain && Math.random() < 0.6 ? this.one(HOW_RAIN) : night && !f.elder && Math.random() < 0.5 ? this.one(HOW_NIGHT) : this.mood(HOW));
      case 'name': return this.fill(this.mood(NAME));
      case 'work': {
        // The one trade, whenever they are asked
        const lines = WORK[f.occupation] ?? WORK.casual, list = lines[f.speech] ?? lines.en ?? lines.pg!;
        return this.fill(list[f.id % list.length]);
      }
      case 'gist': {
        if (set.rain && Math.random() < 0.6) return this.fill(this.one(GIST_RAIN));
        if (f.elder && Math.random() < 0.7) return this.fill(this.one(GIST_ELDER));
        if (new Date().getMonth() === 11 && Math.random() < 0.25) return this.fill(this.one(GIST_DECEMBER));
        return this.fill(this.one(GIST));
      }
      case 'way': return this.fill(this.one(set.place ? THERE : LOST), set);
      case 'nice': return this.fill(this.mood(NICE));
      case 'keep': return this.fill(this.one(f.open ? KEEP_YES : KEEP_NO));
      case 'pet': return this.fill(this.one(set.cat ? PET_CAT : PET_DOG));
      case 'pat': return this.fill(this.one(f.id % 5 ? PAT_YES : PAT_NO));
      case 'fine': return this.fill(this.one(FINE));
      case 'sorry': return this.fill(this.one(SORRY));
      case 'bye': {
        if (f.elder) return this.fill(this.one(BYE_ELDER));
        if (f.mood === 'cool') return this.fill(this.one(LEAVE_COOL));
        const line = this.fill(this.one(BYE));
        return Math.random() < 0.25 ? `${OWN_BYE[f.people]} ${line}` : line;
      }
    }
  }

  public leaving(why: 'time' | 'silent' | 'left' | 'passing'): string {
    const f = this.folk;
    if (why === 'passing') return this.fill(this.one(PASSING));
    if (why === 'left') return this.fill(f.elder ? this.one(BYE_ELDER) : this.one(LEFT));
    if (why === 'silent') return this.fill(this.one(SILENT));
    return this.fill(f.elder ? this.one(BYE_ELDER) : f.mood === 'cool' ? this.one(LEAVE_COOL) : this.one(LEAVE));
  }
}

/** What the player can say: short, on a small button */
export function sayable(topic: Topic, folk: Folk, set: Setting): string {
  switch (topic) {
    case 'how': return set.asked ? (folk.speech === 'pg' ? 'I dey fine. You nko?' : 'I’m fine. And you?') : folk.speech === 'pg' ? 'How body?' : 'How are you?';
    case 'sorry': return 'Sorry, go ahead';
    case 'name': return 'What’s your name?';
    case 'work': return 'What do you do?';
    case 'gist': return 'Any gist?';
    case 'way': return `Where’s the ${set.place ?? 'bank'}?`;
    case 'nice': return 'You look good today';
    case 'keep': return 'Can we keep in touch?';
    case 'pet': return `Who’s this ${set.cat ? 'cat' : 'dog'}?`;
    case 'pat': return `Can I pat ${folk.pet}?`;
    case 'fine': return 'No wahala, I understand';
    case 'bye': return 'Take care, bye';
  }
}
