// Dialogue tables for the talk panel (E10.2). Short, homely, gnome voice. Gnomes say "shattered" and "put down"; no gore.
// Goblins are cast in concrete and blunt. Every line is under 90 characters.

export type TrustBand = 'low' | 'mid' | 'high';
export type ReplyEvent = 'cooperate' | 'betray' | 'gift' | 'offer-yes' | 'offer-no';
type Triple<T> = Record<TrustBand, T>;

/** Greetings by archetype index (scavenger, builder, guard, trader, raider, nomad), then trust band. */
export const GREETINGS: readonly Triple<readonly string[]>[] = [
  // scavenger
  {
    low: ['Oi. Keep your hands off my pile.', 'Found it first. Whatever it is, it is mine.', 'You have a hat and a face I do not know.'],
    mid: ['Slim pickings today, friend. You?', 'I found a good tin. Not sharing the tin, mind.', 'Hello there. Mind the broken glass.'],
    high: ['There you are! Saved you the good bits.', 'Friend! My pockets are your pockets.', 'I was hoping you would come by.'],
  },
  // builder
  {
    low: ['Mind the scaffolding. And your manners.', 'I am measuring. Do not breathe on it.', 'State your business, then step back.'],
    mid: ['Evening. The wall is coming along, mostly.', 'Hand me that plank? No? Fair enough.', 'Good to see a steady pair of boots.'],
    high: ['Look at this wall, friend. Straight as a fence post.', 'I saved you a bench. Sit, sit.', 'Honestly, I would build anything for you.'],
  },
  // guard
  {
    low: ['Halt. Name and hat colour.', 'Hands where I can see them.', 'I have my eye on you. Both eyes, actually.'],
    mid: ['All quiet on my watch. Mostly.', 'Stay close to the fence and you will be fine.', 'You look steady. That counts for something.'],
    high: ['I would stand in front of a Hatless for you.', 'Friend. I will take the night watch, you rest.', 'Safe as houses with you about.'],
  },
  // trader
  {
    low: ['Looking is free. Touching costs.', 'I do not know you. Cash is a good introduction.', 'Hm. Not a customer I trust yet.'],
    mid: ['Business is slow, but friendly faces help.', 'Got a deal for you, if you have the goods.', 'Ah, a fair face. What are you after?'],
    high: ['My favourite customer! Best prices, just for you.', 'For you, friend, I would haggle against myself.', 'Come in, come in. Tea is on.'],
  },
  // raider
  {
    low: ['Walk on. I am not in the mood.', 'You have a nice coat. I notice coats.', 'Do not follow me. I will know.'],
    mid: ['You have not run yet. That is something.', 'Keep your head down and we will get on.', 'I am watching, but I am not cross.'],
    high: ['You are all right, you are. Do not tell the others.', 'Say the word and I will walk with you.', 'Funny. I trust you, and I do not trust anyone.'],
  },
  // nomad
  {
    low: ['The road is long. I am wary of company.', 'Do not ask where I am from. I forgot.', 'I travel light. I will leave soon.'],
    mid: ['The road led me here. It is a decent spot.', 'Wind is turning. Sit a spell, if you like.', 'I have seen worse yards than this one.'],
    high: ['You feel like home, friend, and I have none.', 'I would unpack my bundle for you.', 'The road can wait. Tell me your news.'],
  },
];

/** Goblin greetings (blunt, wary), by trust band. Used whenever the folk is goblin. */
export const GOBLIN_GREETINGS: Triple<readonly string[]> = {
  low: ['Concrete does not forget. Say your piece.', 'Gnome. State what you want, then go.', 'We do not trust hats. Speak quickly.'],
  mid: ['You are not the worst hat we have met.', 'Talk. We are listening, for now.', 'Concrete is patient. So are we. Speak.'],
  high: ['You have earned a seat on our rubble.', 'A hat we can stand beside. Rare.', 'Speak, friend. Concrete remembers kindness too.'],
};

/** Replies by event and trust band (gnomes), generic across archetypes. */
export const REPLIES: Record<ReplyEvent, Triple<readonly string[]>> = {
  cooperate: {
    low: ['Hm. Fair enough. I will take that.', 'Well. That was not a trick. Surprising.', 'A shared bite. I will remember it.'],
    mid: ['Nicely done. We understand each other.', 'Good company makes the bite taste better.', 'There. That is how it is done.'],
    high: ['Always a pleasure sharing with you.', 'Nobody shares like you do, friend.', 'That is the way. Always the way with us.'],
  },
  betray: {
    low: ['You rotten little hat! I will not forget this.', 'Thief! Mind your back from now on.', 'Well. Now I know what you are.'],
    mid: ['I thought better of you. I truly did.', 'That stings worse than a crack in the glaze.', 'You had my trust. Now you have my back turned.'],
    high: ['After everything? I cannot believe you.', 'My heart is cracked, friend. Truly cracked.', 'I would have given you anything. You only had to ask.'],
  },
  gift: {
    low: ['Hm. What is this for? I accept, I suppose.', 'A gift? Nobody gives for free. Still, thanks.', 'Well, that is decent of you.'],
    mid: ['That is kind. Truly kind. Thank you.', 'Just what I needed. How did you know?', 'Warm thanks to you. I will not forget.'],
    high: ['You spoil me, friend! Thank you.', 'Bless your hat. You are too good to me.', 'I do not deserve a friend like you.'],
  },
  'offer-yes': {
    low: ['Well, why not. I will follow, for now.', 'Fine. I will join. Do not make me regret it.', 'You make a fair offer. I accept.'],
    mid: ['Gladly. Lead on, I am with you.', 'A good offer. I am yours.', 'Count me in. We will get on fine.'],
    high: ['I thought you would never ask! Lead on!', 'Gladly, friend. To the end of the yard.', 'I would follow you anywhere.'],
  },
  'offer-no': {
    low: ['No. I do not know you well enough.', 'Not for that. Not from you. Not yet.', 'I am not ready to follow a stranger.'],
    mid: ['Not yet. Earn a little more of my trust.', 'Almost, friend. Not quite enough.', 'That is not what I need. Think again.'],
    high: ['Not that one. Ask me something I can use.', 'Friend, that is not what I am after.', 'Almost. Try offering what I truly need.'],
  },
};

/** Goblin replies (blunt). */
export const GOBLIN_REPLIES: Record<ReplyEvent, Triple<readonly string[]>> = {
  cooperate: {
    low: ['A shared bite. Concrete takes note.', 'Fair. We will not forget it.', 'So you can share. Unexpected.'],
    mid: ['Good. Share, and we stay civil.', 'Fair dealing. We value that.', 'Fair. Concrete keeps count of fairness.'],
    high: ['You share like one of us. High praise.', 'Rubble and hat, side by side. Good.', 'We remember this. Gladly.'],
  },
  betray: {
    low: ['Concrete does not forget this. Ever.', 'Thief. We will remember your hat.', 'Cheat. Do not come back.'],
    mid: ['You broke the peace. Concrete sets hard.', 'We had a deal. Now we have a grudge.', 'Gnome tricks. As expected.'],
    high: ['We trusted a hat. Our mistake, and yours.', 'Cracked, all of it. Gone, for good.', 'Betrayed by a friend. Concrete sets hard.'],
  },
  gift: {
    low: ['A gift. Hm. We keep it. Do not expect more.', 'Taken. Do not think it buys us.', 'Noted. Not forgotten.'],
    mid: ['Useful. We owe you a little.', 'Good gift. Concrete pays its debts.', 'Accepted. You are growing on us.'],
    high: ['Generous hat. We owe you.', 'Kind. Rare. Remembered.', 'We did not expect this. Thank you.'],
  },
  'offer-yes': {
    low: ['We will walk with you. For now.', 'Agreed. Do not make us regret it.', 'Fine. We follow. Briefly.'],
    mid: ['Agreed. Concrete walks with you.', 'A fair offer. Taken.', 'We join. Keep your word.'],
    high: ['We follow you gladly. That is rare.', 'Concrete stands with you.', 'Agreed, friend. Truly.'],
  },
  'offer-no': {
    low: ['No. We do not follow hats.', 'Never. Not for that. Not now.', 'You offer too little, and too soon.'],
    mid: ['No. Offer something we value.', 'Not enough. Not yet.', 'Try again. With sense.'],
    high: ['No. Offer what we truly need.', 'Not that. You know us better than this.', 'Close. Not that.'],
  },
};

export const ARCHETYPE_WORDS = ['scavenger', 'builder', 'guard', 'trader', 'raider', 'nomad'] as const;
