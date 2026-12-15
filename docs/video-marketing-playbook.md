# Duka short-form video playbook (Reels, TikTok, Shorts, WhatsApp Status)

## Recommendation

Make **vendor-pain stories** the lead format. Give them one job: getting Nigerian small sellers who sell in DMs today to open a free store.

Back them with **product demos** that show the phone actually doing the thing, and **get-started** videos that remove the "how do I even start?" doubt.

Every video:
- ends on one ask: *open your free store at dukanigeria.com*;
- is read by one voice, Liam;
- is 18–30 seconds long;
- can be followed with the sound off, from the captions.

Post the same cut to Reels, TikTok and Shorts, and repost it to WhatsApp Status, where most of these vendors already sell.

## Objective

- **Primary:** free-store sign-ups from small business owners and online sellers in Nigeria (*Assumed*: no time frame was given; review after 6 weeks).
- **Leading signals:** watch time to 3 s and 50%, saves and shares, link clicks, sign-ups that start within a day of posting.

## Evidence and assumptions

- **Provided:** all product claims come from `DUKA_FACTS` (`src/lib/studio/copy.ts`). Nothing else is claimed.
- **Assumed:**
  - Buyers find vendors through Instagram, TikTok and WhatsApp.
  - The vendor's daily pain is repeating prices in DMs and checking transfers.
  - Data costs reward short, light videos.
- **Not claimed anywhere:** customer counts, results, testimonials, discounts, "% off", rankings, real store names.
- **Story characters:** Ada, Tunde and Chioma are made-up examples, introduced with "Imagine…". Never caption them as real customers.

## Audience insight

The seller is already busy and already sells, so the question isn't "should I sell online?" It's "can this save me the DM grind, and is it legit?"

What drives sign-ups:
- the shock of recognition ("How much?", "Send proof of payment", "I'll get back to you");
- seeing the phone do the work;
- "free, no card needed".

Objections to answer:
- "Is the payment safe?" → Duka Pay is secured by Paystack, with next-working-day payouts.
- "Do customers have to leave WhatsApp?" → no: the WhatsApp shop bot and picture-card links.
- "I'm not techy" → the get-started steps.

## Brand voice: Liam (ElevenLabs)

- **One voice, everywhere.** Liam, using `eleven_multilingual_v2`, with stability 0.6, similarity 0.8, style 0.15, speed 0.97 and a fixed seed (`src/lib/studio/brand-voice.ts`). Don't change these per video: saved clips depend on them, and consistency is the brand.
- **Persona:** a smart friend who knows the hustle. Warm, direct and quick; never salesy or loud.
- **Words:** plain, short sentences, and one idea per scene. Read amounts as naira ("₦18,500" → "18,500 naira"), the address as "duka nigeria dot com", and "USSD" letter by letter. The Studio handles this automatically.
- **Nigerian feel without a Nigerian accent.** Liam is American-accented, so the local flavour comes from the situations (Ikeja gadgets, Ankara dresses, "I don pay"), Nigerian names and naira amounts.
  - Pidgin goes **on screen**, in the hooks, where it reads naturally.
  - The voice-over stays in clear English. Pidgin in an American accent sounds off.
  - If you later want a Nigerian-accented voice, change it in `brand-voice.ts` once and every new line follows.
- **Reuse:** every line and sound is saved in the sound library (the `studio_audio` table). The same line in another video plays free and sounds identical.

## Content pillars and the scripts

All scripts live in `src/lib/studio/video/stories.ts` and appear in the Video tab as three video types. Each has two hook options; the Studio picks one and adds the end card.

### 1. Vendor stories (about 40% of posts)

| Script | Hook (on screen) | The turn |
|---|---|---|
| how-much | Customer don ask *"how much?"* again | One link with every price, then customers pay themselves |
| proof | "I don pay. *Check your account.*" | Duka Pay confirms automatically; payouts next working day |
| midnight | Your customers shop at *midnight* | The store takes orders 24/7; WhatsApp shop bot |
| catalogue | Sending your catalogue *photo by photo*? | Products added once; stock updates itself; low-stock alerts |
| came-back | "I go get back to you" *…and gone* | Pro's abandoned-cart reminders |
| side-hustle | 9 to 5 + *side hustle*? | The store sells while she works; orders in the Vendors app |

### 2. Product demos (about 35%)

Duka Pay, the WhatsApp shop bot and picture-card links, the dashboard and alerts, adding products (AI categories, Google, Duka Discover), and looking legit (themes, the verified badge, your own .com on Pro).

### 3. Get started (about 25%)

- Open your store in 4 steps
- How Duka Pay pays you
- Your first order, step by step
- Free vs Pro vs Business

### Also in the generator

The poster-based formats (tips, problem → Duka, countdowns, promos, app walkthroughs) fill the gaps between these.

## Hook rules

- State the tension in the first 3 seconds, as words on screen and in the voice-over at the same time.
- Pay off the hook within the next scene.
- No invented urgency, numbers or results ("for the 10th time" was cut for that reason).

## Distribution notes for Nigeria

- **WhatsApp Status:** repost every video. Vendors watch and forward there.
- **TikTok and Reels captions:** use the Studio's caption box, which ends with dukanigeria.com. Pin a comment with the link where links aren't clickable.
- **Size and length:** keep videos under 30 s, and export at 1080 × 1920 (the default).
- **Sound:** captions are burnt in for sound-off viewers. Music and sound effects are original, so platforms won't mute them.

## Measurement (weekly)

| Metric | Why | Decision it drives |
|---|---|---|
| 3-second hold rate per hook | Is the hook working? | Keep the winning hook; rewrite losers |
| Completion rate by video type | Story vs demo vs get-started | Shift the 40/35/25 mix |
| Link clicks and sign-ups by day | The real objective | Scale the type that converts, not the one with the most views |
| Shares and saves | Vendors recommending to vendors | More of the shared stories |

## Risks

- **Advertising claims:** stick to the stated features. "Secured by Paystack" and "next working day" must stay true; recheck if payout terms change.
- **Stories:** keep the "Imagine…" framing so a scenario isn't read as a testimonial.
- **Voice credits:** only new lines cost credits; the library keeps repeats free.

## First three actions

1. Add `ELEVENLABS_API_KEY` to the server's `.env.local`.
2. In Studio → Video, make the brand sound pack once.
3. Make 6 vendor-story videos and 4 demo videos, then post one a day for two weeks while tracking hook hold rates.
