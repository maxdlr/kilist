import AnimationService from "@/services/animation";
import { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

const Motion = {
  show: FadeIn.duration(AnimationService.enter.duration).easing(AnimationService.easeOut),
  hide: FadeOut.duration(AnimationService.exit.duration).easing(AnimationService.easeOut),
  move: LinearTransition.duration(AnimationService.enter.duration).easing(AnimationService.easeOut),
};

export default Motion;
