import { Redirect } from "expo-router";

export default function ChallengeRedirect() {
  return <Redirect href={{ pathname: "/(tabs)/train", params: { mode: "challenge" } }} />;
}
