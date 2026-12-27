# VeriMed

**A phone app prototype for checking whether a medicine might be counterfeit.** Built over a weekend at Cal Hacks 12.0, October 2025.

> **This is a prototype, not a medical tool.** It has no trained detection model, so its scan results say nothing about a real medicine. If you suspect a medicine is fake, don't take it, and ask a pharmacist or your local health authority.

## Why we built it

The World Health Organization [estimated in 2017](https://www.who.int/news-room/fact-sheets/detail/substandard-and-falsified-medical-products) that about 1 in 10 medical products sampled in low- and middle-income countries were substandard or falsified. A fake can be hard to spot by eye, and many people buy medicine far from a lab that could test it. Most of them have a phone.

VeriMed explores what a check could look like: photograph the pill, the packaging or the batch code, and get a clear answer about what to do next.

## What works and what doesn't

| Part | Status | Details |
|---|---|---|
| Screens and navigation | Built | Home, scan, results, reports, profile, data collection, training and testing |
| Camera and gallery | Built | Choose packaging, pill or batch code, then take a photo or pick one |
| Sharing a result | Built | Uses the phone's share menu |
| Model designs | Written, untrained | Three image models and one that combines their scores, in TensorFlow.js |
| Detection | **Not working yet** | Answers "I can't tell" until a model is trained; see the next section |
| Sign-in and accounts | Placeholder | Any details are accepted; Firebase isn't connected |
| Counterfeit reports | Placeholder | Shows sample reports; new ones aren't sent anywhere |
| Data collection and training | Incomplete | The code is there, but image pixels aren't read yet, so a model couldn't learn from them |
| Offline use, text recognition | Not built | Planned |

## What a scan returns today

**"I can't tell."** Every photo, from the camera or the gallery, gets that answer, because there is no trained model to check it.

That is on purpose. An early version filled the gap with random or default scores, so it could call a real medicine fake or a fake one real. A confident wrong answer about medicine can hurt someone, so the app now only gives a verdict when a model has checked the photo and the score is clear:

| Score (0% to 100% likely authentic) | Answer |
|---|---|
| 70% or more | Looks authentic |
| 30% or less | May be counterfeit |
| In between, or nothing checked | I can't tell |

The rule is in [`src/utils/verdict.ts`](src/utils/verdict.ts), and `npm test` checks it (Node.js 22.18 or newer). The 70% and 30% limits are starting points, not measured ones.

There are no accuracy figures here because nothing has been trained or measured. Any scores on the model testing screen are not real results.

## Run it

You need Node.js and a phone or simulator with Expo.

```bash
git clone https://github.com/Kaderyetto55/Veri-Med-Cal-Hacks-12.0.git
cd Veri-Med-Cal-Hacks-12.0
npm install --legacy-peer-deps
npx expo start
```

The iOS bundle builds, but `npx tsc --noEmit` still reports type errors. Several come from an Expo file storage API that changed, which also stops saved training photos from working.

## How it's organized

```
src/
  navigation/   moving between screens
  screens/      everything the user sees
  services/     model designs, training, scanning and data collection
  utils/        image preparation and sample data
  types/        shared TypeScript types
```

**Made with** React Native, Expo, TypeScript and TensorFlow.js.

## What comes next

1. Read real pixels from photos, and fix file storage.
2. Start small: collect verified photos of one medicine's packaging, real and fake, with help from a pharmacist.
3. Train one model and publish how often it is wrong, especially how often it calls a fake medicine real.
4. Connect accounts and reports, with a person reviewing each report.

## Credits

Built by Abdoul Kader Camara and a teammate at Cal Hacks 12.0.
