import * as Linking from "expo-linking";

const PREFIX = Linking.createURL("/");

export const DEEP_LINK_CONFIG = {
  prefixes: [PREFIX, "ventureguide://", "https://ventureguide.com/app"],
  config: {
    screens: {
      Login: "login",
      MainTabs: {
        screens: {
          Home: "home",
          Formation: "formation",
          Resources: "resources",
          Funding: "funding",
          Settings: "settings",
        },
      },
      Chat: "chat",
      Checklist: "checklist",
      Compliance: "compliance",
      Documents: "documents",
      Partners: "partners",
      CompetitorDetail: "competitor/:competitorId",
      StepDetail: "step/:stepId",
    },
  },
};

export async function getInitialDeepLink(): Promise<string | null> {
  const url = await Linking.getInitialURL();
  return url;
}

export function subscribeToDeepLinks(
  callback: (url: string) => void,
): { remove: () => void } {
  const subscription = Linking.addEventListener("url", (event) => {
    callback(event.url);
  });
  return subscription;
}
