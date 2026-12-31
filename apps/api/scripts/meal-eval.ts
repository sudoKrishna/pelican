import { evaluateFixtures, evaluatePhotoFolder } from "../src/meal-eval.js";

const dirFlag = process.argv.indexOf("--dir");
const dir = dirFlag >= 0 ? process.argv[dirFlag + 1] : null;
const provider = process.env.MEAL_VISION_PROVIDER ?? "deepseek";

const score = dir ? await evaluatePhotoFolder(dir) : evaluateFixtures();
console.log(
  JSON.stringify(
    {
      provider: dir ? provider : "fixtures",
      photos: score.photos,
      precision: Number(score.precision.toFixed(3)),
      recall: Number(score.recall.toFixed(3)),
      top3: Number(score.top3.toFixed(3)),
    },
    null,
    2,
  ),
);
